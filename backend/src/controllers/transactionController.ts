import type { Response, NextFunction } from 'express';
import type { RowDataPacket, ResultSetHeader } from 'mysql2/promise';
import { queryRows, withTransaction } from '../config/database.ts';
import { AppError } from '../utils/errors.ts';
import { generateTransactionCode } from '../utils/idGenerator.ts';
import { issueBookSchema, returnBookSchema } from '../validators/schemas.ts';
import type { AuthenticatedRequest } from '../middleware/authMiddleware.ts';
import { createNotification, logActivity, syncAutomatedAlerts } from '../services/auditService.ts';
import { getAllSettings } from '../services/settingsService.ts';

function diffDays(laterIso: string, earlierIso: string): number {
  const a = new Date(`${laterIso}T00:00:00Z`).getTime();
  const b = new Date(`${earlierIso}T00:00:00Z`).getTime();
  return Math.floor((a - b) / (1000 * 60 * 60 * 24));
}

export async function listTransactions(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
) {
  try {
    await syncAutomatedAlerts();

    const search = String(req.query.search || '').trim();
    const status = String(req.query.status || '').trim();
    const category = String(req.query.category || '').trim();
    const memberId = String(req.query.memberId || '').trim();
    const fromDate = String(req.query.fromDate || '').trim();
    const toDate = String(req.query.toDate || '').trim();
    const page = Math.max(1, Number(req.query.page || 1));
    const limit = Math.min(100, Math.max(1, Number(req.query.limit || 15)));
    const offset = (page - 1) * limit;

    const conditions: string[] = ['1=1'];
    const params: unknown[] = [];

    if (search) {
      conditions.push(
        '(t.transaction_id LIKE ? OR m.full_name LIKE ? OR m.member_id LIKE ? OR b.title LIKE ? OR b.book_id LIKE ?)'
      );
      const like = `%${search}%`;
      params.push(like, like, like, like, like);
    }
    if (status === 'Active') {
      conditions.push("t.status IN ('Borrowed', 'Overdue')");
    } else if (status) {
      conditions.push('t.status = ?');
      params.push(status);
    }
    if (category) {
      conditions.push('b.category = ?');
      params.push(category);
    }
    if (memberId && /^\d+$/.test(memberId)) {
      conditions.push('t.member_id = ?');
      params.push(Number(memberId));
    }
    if (fromDate && /^\d{4}-\d{2}-\d{2}$/.test(fromDate)) {
      conditions.push('t.issue_date >= ?');
      params.push(fromDate);
    }
    if (toDate && /^\d{4}-\d{2}-\d{2}$/.test(toDate)) {
      conditions.push('t.issue_date <= ?');
      params.push(toDate);
    }

    const whereSql = conditions.join(' AND ');

    const countRows = await queryRows<RowDataPacket[]>(
      `SELECT COUNT(*) AS total
       FROM borrow_transactions t
       JOIN members m ON m.id = t.member_id
       JOIN books b ON b.id = t.book_id
       WHERE ${whereSql}`,
      params
    );
    const total = Number(countRows[0]?.total ?? 0);

    const rows = await queryRows<RowDataPacket[]>(
      `SELECT t.*,
        m.member_id AS member_code, m.full_name AS member_name, m.email AS member_email, m.phone AS member_phone,
        b.book_id AS book_code, b.title AS book_title, b.author AS book_author, b.category AS book_category, b.isbn,
        COALESCE((SELECT SUM(f.fine_amount) FROM fines f WHERE f.transaction_id = t.id), 0) AS fine_amount,
        COALESCE((SELECT SUM(f.paid_amount) FROM fines f WHERE f.transaction_id = t.id), 0) AS paid_amount
       FROM borrow_transactions t
       JOIN members m ON m.id = t.member_id
       JOIN books b ON b.id = t.book_id
       WHERE ${whereSql}
       ORDER BY t.created_at DESC
       LIMIT ${limit} OFFSET ${offset}`,
      params
    );

    res.json({
      success: true,
      data: rows,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.max(1, Math.ceil(total / limit)),
      },
    });
  } catch (err) {
    next(err);
  }
}

export async function getTransactionById(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
) {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      throw new AppError('Invalid transaction ID.', 400, 'INVALID_ID');
    }

    const rows = await queryRows<RowDataPacket[]>(
      `SELECT t.*,
        m.member_id AS member_code, m.full_name AS member_name, m.email AS member_email, m.phone AS member_phone, m.member_type,
        b.book_id AS book_code, b.title AS book_title, b.author AS book_author, b.isbn, b.category AS book_category, b.shelf_number
       FROM borrow_transactions t
       JOIN members m ON m.id = t.member_id
       JOIN books b ON b.id = t.book_id
       WHERE t.id = ?
       LIMIT 1`,
      [id]
    );

    if (rows.length === 0) {
      throw new AppError('Transaction not found.', 404, 'NOT_FOUND');
    }

    const fines = await queryRows<RowDataPacket[]>(
      'SELECT * FROM fines WHERE transaction_id = ? ORDER BY created_at DESC',
      [id]
    );

    res.json({
      success: true,
      data: {
        ...rows[0],
        fines,
      },
    });
  } catch (err) {
    next(err);
  }
}

export async function getTransactionsByMember(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
) {
  try {
    const memberId = Number(req.params.memberId);
    if (!Number.isInteger(memberId) || memberId <= 0) {
      throw new AppError('Invalid member ID.', 400, 'INVALID_ID');
    }

    const rows = await queryRows<RowDataPacket[]>(
      `SELECT t.*, b.book_id AS book_code, b.title AS book_title, b.author AS book_author
       FROM borrow_transactions t
       JOIN books b ON b.id = t.book_id
       WHERE t.member_id = ?
       ORDER BY t.created_at DESC`,
      [memberId]
    );

    res.json({ success: true, data: rows });
  } catch (err) {
    next(err);
  }
}

export async function issueBook(req: AuthenticatedRequest, res: Response, next: NextFunction) {
  try {
    const parsed = issueBookSchema.parse(req.body);
    if (parsed.dueDate < parsed.issueDate) {
      throw new AppError(
        'Expected return date must be on or after the issue date.',
        400,
        'INVALID_DATES'
      );
    }

    const settings = await getAllSettings();
    const txnCode = generateTransactionCode();

    const issued = await withTransaction(async (conn) => {
      const [memberRows] = await conn.execute<RowDataPacket[]>(
        'SELECT * FROM members WHERE id = ? AND deleted_at IS NULL FOR UPDATE',
        [parsed.memberId]
      );
      if (memberRows.length === 0) {
        throw new AppError('Member not found.', 404, 'MEMBER_NOT_FOUND');
      }
      const member = memberRows[0];

      if (member.membership_status !== 'Active') {
        throw new AppError(
          `Cannot issue book: member status is ${member.membership_status}. Only Active members can borrow.`,
          400,
          'MEMBER_INACTIVE'
        );
      }

      if (String(member.membership_expiry) < parsed.issueDate) {
        throw new AppError(
          `Member's membership expired on ${member.membership_expiry}. Renew membership before issuing.`,
          400,
          'MEMBERSHIP_EXPIRED'
        );
      }

      const [activeBorrowRows] = await conn.execute<RowDataPacket[]>(
        `SELECT COUNT(*) AS cnt FROM borrow_transactions
         WHERE member_id = ? AND status IN ('Borrowed', 'Overdue') FOR UPDATE`,
        [parsed.memberId]
      );
      const currentActiveCount = Number(activeBorrowRows[0]?.cnt ?? 0);
      if (currentActiveCount >= settings.max_borrow_limit) {
        throw new AppError(
          `Borrowing limit reached (${currentActiveCount}/${settings.max_borrow_limit} active books).`,
          400,
          'BORROW_LIMIT_EXCEEDED'
        );
      }

      const [dupRows] = await conn.execute<RowDataPacket[]>(
        `SELECT id FROM borrow_transactions
         WHERE member_id = ? AND book_id = ? AND status IN ('Borrowed', 'Overdue') LIMIT 1`,
        [parsed.memberId, parsed.bookId]
      );
      if (dupRows.length > 0) {
        throw new AppError(
          'This member already has an active copy of this book checked out.',
          409,
          'DUPLICATE_BORROW'
        );
      }

      const [bookRows] = await conn.execute<RowDataPacket[]>(
        'SELECT * FROM books WHERE id = ? AND deleted_at IS NULL FOR UPDATE',
        [parsed.bookId]
      );
      if (bookRows.length === 0) {
        throw new AppError('Book not found.', 404, 'BOOK_NOT_FOUND');
      }
      const book = bookRows[0];

      if (Number(book.available_copies) <= 0) {
        throw new AppError(
          `No available copies for "${book.title}".`,
          400,
          'BOOK_UNAVAILABLE'
        );
      }

      const [updateBookRes] = await conn.execute<ResultSetHeader>(
        `UPDATE books
         SET available_copies = available_copies - 1
         WHERE id = ? AND available_copies > 0`,
        [parsed.bookId]
      );
      if (updateBookRes.affectedRows === 0) {
        throw new AppError('Book copy became unavailable. Please retry.', 409, 'BOOK_UNAVAILABLE');
      }

      const todayIso = new Date().toISOString().slice(0, 10);
      const initialStatus = parsed.dueDate < todayIso ? 'Overdue' : 'Borrowed';

      const [insertRes] = await conn.execute<ResultSetHeader>(
        `INSERT INTO borrow_transactions
         (transaction_id, member_id, book_id, issue_date, due_date, status, notes)
         VALUES (?, ?, ?, ?, ?, ?, ?)`,
        [
          txnCode,
          parsed.memberId,
          parsed.bookId,
          parsed.issueDate,
          parsed.dueDate,
          initialStatus,
          parsed.notes || null,
        ]
      );

      return {
        id: insertRes.insertId,
        transaction_id: txnCode,
        member_name: String(member.full_name),
        member_code: String(member.member_id),
        book_title: String(book.title),
        book_code: String(book.book_id),
        status: initialStatus,
      };
    });

    await logActivity(
      req.user?.id ?? null,
      'BOOK_ISSUED',
      `Issued "${issued.book_title}" (${issued.book_code}) to ${issued.member_name} (${issued.member_code}) — ${issued.transaction_id}.`
    );

    await createNotification(
      'Book Issued',
      `"${issued.book_title}" issued to ${issued.member_name} (${issued.transaction_id}).`,
      'book_issued',
      `issued-${issued.id}`
    );

    res.status(201).json({ success: true, data: issued });
  } catch (err) {
    next(err);
  }
}

export async function returnBook(req: AuthenticatedRequest, res: Response, next: NextFunction) {
  try {
    const parsed = returnBookSchema.parse(req.body);
    const settings = await getAllSettings();

    const returned = await withTransaction(async (conn) => {
      const [txnRows] = await conn.execute<RowDataPacket[]>(
        `SELECT t.*, b.title AS book_title, b.book_id AS book_code, b.total_copies,
                m.full_name AS member_name, m.member_id AS member_code
         FROM borrow_transactions t
         JOIN books b ON b.id = t.book_id
         JOIN members m ON m.id = t.member_id
         WHERE t.id = ?
         FOR UPDATE`,
        [parsed.transactionId]
      );

      if (txnRows.length === 0) {
        throw new AppError('Borrowing transaction not found.', 404, 'NOT_FOUND');
      }

      const txn = txnRows[0];
      if (txn.status === 'Returned') {
        throw new AppError(
          `Transaction ${txn.transaction_id} has already been returned.`,
          409,
          'ALREADY_RETURNED'
        );
      }

      if (parsed.returnDate < String(txn.issue_date)) {
        throw new AppError(
          'Return date cannot be earlier than the issue date.',
          400,
          'INVALID_DATES'
        );
      }

      await conn.execute(
        `UPDATE borrow_transactions
         SET return_date = ?, status = 'Returned', notes = COALESCE(NULLIF(?, ''), notes)
         WHERE id = ? AND status != 'Returned'`,
        [parsed.returnDate, parsed.notes || '', parsed.transactionId]
      );

      await conn.execute(
        `UPDATE books
         SET available_copies = LEAST(total_copies, available_copies + 1)
         WHERE id = ?`,
        [txn.book_id]
      );

      const overdueDays = Math.max(0, diffDays(parsed.returnDate, String(txn.due_date)));
      let generatedFine = 0;

      if (overdueDays > 0 && settings.fine_per_day > 0) {
        generatedFine = Number((overdueDays * settings.fine_per_day).toFixed(2));
        await conn.execute(
          `INSERT INTO fines (transaction_id, member_id, fine_amount, paid_amount, payment_status, remarks)
           VALUES (?, ?, ?, 0.00, 'Unpaid', ?)`,
          [
            txn.id,
            txn.member_id,
            generatedFine,
            `Automatic overdue fine: ${overdueDays} day(s) late @ ₹${settings.fine_per_day.toFixed(2)}/day.`,
          ]
        );
      }

      return {
        id: Number(txn.id),
        transaction_id: String(txn.transaction_id),
        book_title: String(txn.book_title),
        member_name: String(txn.member_name),
        return_date: parsed.returnDate,
        due_date: String(txn.due_date),
        overdueDays,
        onTime: overdueDays === 0,
        generatedFine,
      };
    });

    await logActivity(
      req.user?.id ?? null,
      'BOOK_RETURNED',
      `Processed return for "${returned.book_title}" from ${returned.member_name} (${returned.transaction_id})${returned.overdueDays > 0 ? ` — ${returned.overdueDays} day(s) overdue, fine ₹${returned.generatedFine.toFixed(2)}` : ' — on time'}.`
    );

    await createNotification(
      'Book Returned',
      `"${returned.book_title}" returned by ${returned.member_name} (${returned.transaction_id}).`,
      'book_returned',
      `returned-${returned.id}`
    );

    if (returned.generatedFine > 0) {
      await createNotification(
        'Overdue Fine Assessed',
        `Fine of ₹${returned.generatedFine.toFixed(2)} assessed to ${returned.member_name} for ${returned.transaction_id}.`,
        'fine_created',
        `fine-${returned.id}`
      );
    }

    res.json({ success: true, data: returned });
  } catch (err) {
    next(err);
  }
}
