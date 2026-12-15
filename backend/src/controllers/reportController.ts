import type { Response, NextFunction } from 'express';
import type { RowDataPacket } from 'mysql2/promise';
import { queryRows } from '../config/database.ts';
import type { AuthenticatedRequest } from '../middleware/authMiddleware.ts';
import { syncAutomatedAlerts } from '../services/auditService.ts';

function dateClause(col: string, fromDate: string, toDate: string, params: unknown[]): string {
  const parts: string[] = [];
  if (fromDate && /^\d{4}-\d{2}-\d{2}$/.test(fromDate)) {
    parts.push(`${col} >= ?`);
    params.push(fromDate);
  }
  if (toDate && /^\d{4}-\d{2}-\d{2}$/.test(toDate)) {
    parts.push(`${col} <= ?`);
    params.push(toDate);
  }
  return parts.length ? ` AND ${parts.join(' AND ')}` : '';
}

export async function getBooksReport(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
) {
  try {
    const availability = String(req.query.availability || '').trim();
    const category = String(req.query.category || '').trim();
    const search = String(req.query.search || '').trim();

    const conditions = ['deleted_at IS NULL'];
    const params: unknown[] = [];

    if (availability === 'available') conditions.push('available_copies > 0');
    if (category) {
      conditions.push('category = ?');
      params.push(category);
    }
    if (search) {
      conditions.push('(title LIKE ? OR author LIKE ? OR isbn LIKE ? OR book_id LIKE ?)');
      const like = `%${search}%`;
      params.push(like, like, like, like);
    }

    const books = await queryRows<RowDataPacket[]>(
      `SELECT id, book_id, title, author, isbn, publisher, edition, category, publication_year,
              language, total_copies, available_copies, shelf_number, DATE(created_at) AS date_added
       FROM books
       WHERE ${conditions.join(' AND ')}
       ORDER BY created_at DESC`,
      params
    );

    const categoryInventory = await queryRows<RowDataPacket[]>(
      `SELECT category, COUNT(*) AS titles, SUM(total_copies) AS total_copies, SUM(available_copies) AS available_copies
       FROM books WHERE deleted_at IS NULL GROUP BY category ORDER BY total_copies DESC`
    );

    const mostBorrowed = await queryRows<RowDataPacket[]>(
      `SELECT b.book_id, b.title, b.author, b.category, COUNT(t.id) AS borrow_count
       FROM books b
       LEFT JOIN borrow_transactions t ON t.book_id = b.id
       WHERE b.deleted_at IS NULL
       GROUP BY b.id, b.book_id, b.title, b.author, b.category
       ORDER BY borrow_count DESC LIMIT 20`
    );

    res.json({
      success: true,
      data: {
        books,
        categoryInventory,
        mostBorrowed,
      },
    });
  } catch (err) {
    next(err);
  }
}

export async function getBorrowedReport(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
) {
  try {
    await syncAutomatedAlerts();
    const fromDate = String(req.query.fromDate || '').trim();
    const toDate = String(req.query.toDate || '').trim();
    const status = String(req.query.status || '').trim();
    const params: unknown[] = [];

    let statusSql = '';
    if (status === 'Active') statusSql = " AND t.status IN ('Borrowed', 'Overdue')";
    else if (status) {
      statusSql = ' AND t.status = ?';
      params.push(status);
    }

    const dSql = dateClause('t.issue_date', fromDate, toDate, params);

    const rows = await queryRows<RowDataPacket[]>(
      `SELECT t.transaction_id, m.member_id AS member_code, m.full_name AS member_name,
              b.book_id AS book_code, b.title AS book_title, b.category,
              t.issue_date, t.due_date, t.return_date, t.status
       FROM borrow_transactions t
       JOIN members m ON m.id = t.member_id
       JOIN books b ON b.id = t.book_id
       WHERE 1=1 ${statusSql} ${dSql}
       ORDER BY t.issue_date DESC`,
      params
    );

    const monthlyStats = await queryRows<RowDataPacket[]>(
      `SELECT DATE_FORMAT(issue_date, '%Y-%m') AS month,
              COUNT(*) AS borrowed_count,
              SUM(CASE WHEN return_date IS NOT NULL THEN 1 ELSE 0 END) AS returned_count
       FROM borrow_transactions
       GROUP BY DATE_FORMAT(issue_date, '%Y-%m')
       ORDER BY month DESC LIMIT 12`
    );

    res.json({ success: true, data: { transactions: rows, monthlyStats } });
  } catch (err) {
    next(err);
  }
}

export async function getOverdueReport(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
) {
  try {
    await syncAutomatedAlerts();
    const search = String(req.query.search || '').trim();
    const params: unknown[] = [];
    let searchSql = '';
    if (search) {
      searchSql = ' AND (m.full_name LIKE ? OR b.title LIKE ? OR t.transaction_id LIKE ?)';
      const like = `%${search}%`;
      params.push(like, like, like);
    }

    const rows = await queryRows<RowDataPacket[]>(
      `SELECT t.transaction_id, m.member_id AS member_code, m.full_name AS member_name, m.phone, m.email,
              b.book_id AS book_code, b.title AS book_title,
              t.issue_date, t.due_date, DATEDIFF(CURDATE(), t.due_date) AS overdue_days
       FROM borrow_transactions t
       JOIN members m ON m.id = t.member_id
       JOIN books b ON b.id = t.book_id
       WHERE t.status = 'Overdue' ${searchSql}
       ORDER BY t.due_date ASC`,
      params
    );

    res.json({ success: true, data: rows });
  } catch (err) {
    next(err);
  }
}

export async function getMembersReport(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
) {
  try {
    const fromDate = String(req.query.fromDate || '').trim();
    const toDate = String(req.query.toDate || '').trim();
    const params: unknown[] = [];
    const dSql = dateClause('m.registration_date', fromDate, toDate, params);

    const rows = await queryRows<RowDataPacket[]>(
      `SELECT m.member_id, m.full_name, m.email, m.phone, m.member_type,
              m.registration_date, m.membership_expiry, m.membership_status,
              COUNT(t.id) AS total_borrowed,
              SUM(CASE WHEN t.status IN ('Borrowed', 'Overdue') THEN 1 ELSE 0 END) AS active_borrowed,
              SUM(CASE WHEN t.status = 'Overdue' THEN 1 ELSE 0 END) AS overdue_borrowed
       FROM members m
       LEFT JOIN borrow_transactions t ON t.member_id = m.id
       WHERE m.deleted_at IS NULL ${dSql}
       GROUP BY m.id
       ORDER BY total_borrowed DESC, m.registration_date DESC`,
      params
    );

    res.json({ success: true, data: rows });
  } catch (err) {
    next(err);
  }
}

export async function getFinesReport(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
) {
  try {
    const status = String(req.query.status || '').trim();
    const fromDate = String(req.query.fromDate || '').trim();
    const toDate = String(req.query.toDate || '').trim();
    const params: unknown[] = [];
    let statusSql = '';
    if (status) {
      statusSql = ' AND f.payment_status = ?';
      params.push(status);
    }
    const dSql = dateClause('DATE(f.created_at)', fromDate, toDate, params);

    const rows = await queryRows<RowDataPacket[]>(
      `SELECT f.id, t.transaction_id AS txn_code, m.member_id AS member_code, m.full_name AS member_name,
              b.title AS book_title, f.fine_amount, f.paid_amount,
              (f.fine_amount - f.paid_amount) AS remaining_amount,
              f.payment_status, f.payment_date, f.remarks, DATE(f.created_at) AS assessed_date
       FROM fines f
       JOIN borrow_transactions t ON t.id = f.transaction_id
       JOIN members m ON m.id = f.member_id
       JOIN books b ON b.id = t.book_id
       WHERE 1=1 ${statusSql} ${dSql}
       ORDER BY f.created_at DESC`,
      params
    );

    res.json({ success: true, data: rows });
  } catch (err) {
    next(err);
  }
}
