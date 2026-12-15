import type { Response, NextFunction } from 'express';
import type { RowDataPacket } from 'mysql2/promise';
import { queryRows } from '../config/database.ts';
import type { AuthenticatedRequest } from '../middleware/authMiddleware.ts';
import { syncAutomatedAlerts } from '../services/auditService.ts';

export async function getDashboardStats(
  _req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
) {
  try {
    await syncAutomatedAlerts();

    const [bookStats] = await queryRows<RowDataPacket[]>(
      `SELECT
        COUNT(*) AS total_books,
        COALESCE(SUM(total_copies), 0) AS total_copies,
        COALESCE(SUM(available_copies), 0) AS available_copies,
        COALESCE(SUM(total_copies - available_copies), 0) AS borrowed_copies
       FROM books WHERE deleted_at IS NULL`
    );

    const [memberStats] = await queryRows<RowDataPacket[]>(
      `SELECT
        COUNT(*) AS total_members,
        COALESCE(SUM(CASE WHEN membership_status = 'Active' THEN 1 ELSE 0 END), 0) AS active_members
       FROM members WHERE deleted_at IS NULL`
    );

    const [txnStats] = await queryRows<RowDataPacket[]>(
      `SELECT
        COALESCE(SUM(CASE WHEN status IN ('Borrowed', 'Overdue') THEN 1 ELSE 0 END), 0) AS active_borrowings,
        COALESCE(SUM(CASE WHEN status = 'Overdue' THEN 1 ELSE 0 END), 0) AS overdue_books
       FROM borrow_transactions`
    );

    const [fineStats] = await queryRows<RowDataPacket[]>(
      `SELECT
        COALESCE(SUM(CASE WHEN payment_status IN ('Unpaid', 'Partially Paid') THEN fine_amount - paid_amount ELSE 0 END), 0) AS outstanding_fines
       FROM fines`
    );

    res.json({
      success: true,
      data: {
        totalBooks: Number(bookStats?.total_books ?? 0),
        totalCopies: Number(bookStats?.total_copies ?? 0),
        availableCopies: Number(bookStats?.available_copies ?? 0),
        borrowedBooks: Number(txnStats?.active_borrowings ?? 0),
        registeredMembers: Number(memberStats?.total_members ?? 0),
        activeMembers: Number(memberStats?.active_members ?? 0),
        overdueBooks: Number(txnStats?.overdue_books ?? 0),
        outstandingFines: Number(Number(fineStats?.outstanding_fines ?? 0).toFixed(2)),
      },
    });
  } catch (err) {
    next(err);
  }
}

export async function getDashboardCharts(
  _req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
) {
  try {
    const monthlyBorrowing = await queryRows<RowDataPacket[]>(
      `SELECT
        DATE_FORMAT(issue_date, '%Y-%m') AS month,
        COUNT(*) AS issued_count
       FROM borrow_transactions
       WHERE issue_date >= DATE_SUB(CURDATE(), INTERVAL 11 MONTH)
       GROUP BY DATE_FORMAT(issue_date, '%Y-%m')
       ORDER BY month ASC`
    );

    const monthlyReturns = await queryRows<RowDataPacket[]>(
      `SELECT
        DATE_FORMAT(return_date, '%Y-%m') AS month,
        COUNT(*) AS returned_count
       FROM borrow_transactions
       WHERE return_date IS NOT NULL
         AND return_date >= DATE_SUB(CURDATE(), INTERVAL 11 MONTH)
       GROUP BY DATE_FORMAT(return_date, '%Y-%m')
       ORDER BY month ASC`
    );

    // Merge monthly borrow & return series
    const monthMap = new Map<string, { month: string; issued: number; returned: number }>();
    for (const r of monthlyBorrowing) {
      const m = String(r.month);
      monthMap.set(m, { month: m, issued: Number(r.issued_count), returned: 0 });
    }
    for (const r of monthlyReturns) {
      const m = String(r.month);
      const existing = monthMap.get(m) || { month: m, issued: 0, returned: 0 };
      existing.returned = Number(r.returned_count);
      monthMap.set(m, existing);
    }
    const monthlyCirculation = Array.from(monthMap.values()).sort((a, b) =>
      a.month.localeCompare(b.month)
    );

    const popularCategories = await queryRows<RowDataPacket[]>(
      `SELECT b.category, COUNT(t.id) AS borrow_count, COUNT(DISTINCT b.id) AS book_count
       FROM books b
       LEFT JOIN borrow_transactions t ON t.book_id = b.id
       WHERE b.deleted_at IS NULL
       GROUP BY b.category
       ORDER BY borrow_count DESC, book_count DESC
       LIMIT 8`
    );

    const mostBorrowedBooks = await queryRows<RowDataPacket[]>(
      `SELECT b.id, b.book_id AS book_code, b.title, b.author, b.category, COUNT(t.id) AS borrow_count
       FROM books b
       JOIN borrow_transactions t ON t.book_id = b.id
       GROUP BY b.id, b.book_id, b.title, b.author, b.category
       ORDER BY borrow_count DESC
       LIMIT 6`
    );

    const memberRegistrations = await queryRows<RowDataPacket[]>(
      `SELECT DATE_FORMAT(registration_date, '%Y-%m') AS month, COUNT(*) AS count
       FROM members
       WHERE deleted_at IS NULL
         AND registration_date >= DATE_SUB(CURDATE(), INTERVAL 11 MONTH)
       GROUP BY DATE_FORMAT(registration_date, '%Y-%m')
       ORDER BY month ASC`
    );

    res.json({
      success: true,
      data: {
        monthlyCirculation,
        popularCategories,
        mostBorrowedBooks,
        memberRegistrations,
      },
    });
  } catch (err) {
    next(err);
  }
}

export async function getRecentActivities(
  _req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
) {
  try {
    const recentBooks = await queryRows<RowDataPacket[]>(
      `SELECT id, book_id, title, author, category, total_copies, available_copies, created_at
       FROM books WHERE deleted_at IS NULL ORDER BY created_at DESC LIMIT 5`
    );

    const recentMembers = await queryRows<RowDataPacket[]>(
      `SELECT id, member_id, full_name, member_type, membership_status, registration_date, created_at
       FROM members WHERE deleted_at IS NULL ORDER BY created_at DESC LIMIT 5`
    );

    const recentTransactions = await queryRows<RowDataPacket[]>(
      `SELECT t.id, t.transaction_id, t.issue_date, t.due_date, t.return_date, t.status,
              m.full_name AS member_name, m.member_id AS member_code,
              b.title AS book_title, b.book_id AS book_code
       FROM borrow_transactions t
       JOIN members m ON m.id = t.member_id
       JOIN books b ON b.id = t.book_id
       ORDER BY t.created_at DESC LIMIT 6`
    );

    const recentReturns = await queryRows<RowDataPacket[]>(
      `SELECT t.id, t.transaction_id, t.due_date, t.return_date,
              m.full_name AS member_name, b.title AS book_title
       FROM borrow_transactions t
       JOIN members m ON m.id = t.member_id
       JOIN books b ON b.id = t.book_id
       WHERE t.status = 'Returned'
       ORDER BY t.return_date DESC, t.updated_at DESC LIMIT 5`
    );

    const overdueAlerts = await queryRows<RowDataPacket[]>(
      `SELECT t.id, t.transaction_id, t.due_date, DATEDIFF(CURDATE(), t.due_date) AS overdue_days,
              m.id AS member_pk, m.full_name AS member_name, m.member_id AS member_code, m.phone,
              b.title AS book_title, b.book_id AS book_code
       FROM borrow_transactions t
       JOIN members m ON m.id = t.member_id
       JOIN books b ON b.id = t.book_id
       WHERE t.status = 'Overdue'
       ORDER BY t.due_date ASC LIMIT 8`
    );

    const upcomingReturns = await queryRows<RowDataPacket[]>(
      `SELECT t.id, t.transaction_id, t.due_date, DATEDIFF(t.due_date, CURDATE()) AS days_left,
              m.full_name AS member_name, m.member_id AS member_code,
              b.title AS book_title
       FROM borrow_transactions t
       JOIN members m ON m.id = t.member_id
       JOIN books b ON b.id = t.book_id
       WHERE t.status = 'Borrowed'
         AND t.due_date >= CURDATE()
         AND t.due_date <= DATE_ADD(CURDATE(), INTERVAL 5 DAY)
       ORDER BY t.due_date ASC LIMIT 8`
    );

    const adminLogs = await queryRows<RowDataPacket[]>(
      `SELECT l.id, l.action, l.description, l.created_at, a.username, a.role
       FROM activity_logs l
       LEFT JOIN admins a ON a.id = l.admin_id
       ORDER BY l.created_at DESC LIMIT 10`
    );

    res.json({
      success: true,
      data: {
        recentBooks,
        recentMembers,
        recentTransactions,
        recentReturns,
        overdueAlerts,
        upcomingReturns,
        adminLogs,
      },
    });
  } catch (err) {
    next(err);
  }
}
