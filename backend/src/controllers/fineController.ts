import type { Response, NextFunction } from 'express';
import type { RowDataPacket, ResultSetHeader } from 'mysql2/promise';
import { executeSql, queryRows, withTransaction } from '../config/database.ts';
import { AppError } from '../utils/errors.ts';
import { createFineSchema, updateFineSchema } from '../validators/schemas.ts';
import type { AuthenticatedRequest } from '../middleware/authMiddleware.ts';
import { logActivity } from '../services/auditService.ts';

export async function listFines(req: AuthenticatedRequest, res: Response, next: NextFunction) {
  try {
    const status = String(req.query.status || '').trim();
    const search = String(req.query.search || '').trim();

    const conditions: string[] = ['1=1'];
    const params: unknown[] = [];

    if (status) {
      conditions.push('f.payment_status = ?');
      params.push(status);
    }
    if (search) {
      conditions.push('(m.full_name LIKE ? OR m.member_id LIKE ? OR t.transaction_id LIKE ? OR b.title LIKE ?)');
      const like = `%${search}%`;
      params.push(like, like, like, like);
    }

    const rows = await queryRows<RowDataPacket[]>(
      `SELECT f.*,
        (f.fine_amount - f.paid_amount) AS remaining_amount,
        t.transaction_id AS txn_code, t.issue_date, t.due_date, t.return_date,
        m.member_id AS member_code, m.full_name AS member_name, m.email AS member_email,
        b.title AS book_title, b.book_id AS book_code
       FROM fines f
       JOIN borrow_transactions t ON t.id = f.transaction_id
       JOIN members m ON m.id = f.member_id
       JOIN books b ON b.id = t.book_id
       WHERE ${conditions.join(' AND ')}
       ORDER BY f.created_at DESC`,
      params
    );

    const summaryRows = await queryRows<RowDataPacket[]>(
      `SELECT
        COALESCE(SUM(fine_amount), 0) AS total_fines,
        COALESCE(SUM(paid_amount), 0) AS total_collected,
        COALESCE(SUM(CASE WHEN payment_status IN ('Unpaid', 'Partially Paid') THEN fine_amount - paid_amount ELSE 0 END), 0) AS total_outstanding,
        COALESCE(SUM(CASE WHEN payment_status = 'Waived' THEN fine_amount - paid_amount ELSE 0 END), 0) AS total_waived
       FROM fines`
    );

    res.json({
      success: true,
      data: rows,
      summary: summaryRows[0],
    });
  } catch (err) {
    next(err);
  }
}

export async function getFineById(req: AuthenticatedRequest, res: Response, next: NextFunction) {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      throw new AppError('Invalid fine ID.', 400, 'INVALID_ID');
    }

    const rows = await queryRows<RowDataPacket[]>(
      `SELECT f.*, (f.fine_amount - f.paid_amount) AS remaining_amount,
        t.transaction_id AS txn_code, m.member_id AS member_code, m.full_name AS member_name, b.title AS book_title
       FROM fines f
       JOIN borrow_transactions t ON t.id = f.transaction_id
       JOIN members m ON m.id = f.member_id
       JOIN books b ON b.id = t.book_id
       WHERE f.id = ? LIMIT 1`,
      [id]
    );
    if (rows.length === 0) {
      throw new AppError('Fine record not found.', 404, 'NOT_FOUND');
    }

    res.json({ success: true, data: rows[0] });
  } catch (err) {
    next(err);
  }
}

export async function createFine(req: AuthenticatedRequest, res: Response, next: NextFunction) {
  try {
    const parsed = createFineSchema.parse(req.body);
    const result = await executeSql(
      `INSERT INTO fines (transaction_id, member_id, fine_amount, paid_amount, payment_status, remarks)
       VALUES (?, ?, ?, 0.00, 'Unpaid', ?)`,
      [parsed.transactionId, parsed.memberId, parsed.fineAmount.toFixed(2), parsed.remarks]
    );

    await logActivity(
      req.user?.id ?? null,
      'FINE_CREATED',
      `Created manual fine #${result.insertId} (₹${parsed.fineAmount.toFixed(2)}).`
    );

    const created = await queryRows<RowDataPacket[]>('SELECT * FROM fines WHERE id = ?', [
      result.insertId,
    ]);
    res.status(201).json({ success: true, data: created[0] });
  } catch (err) {
    next(err);
  }
}

export async function updateFine(req: AuthenticatedRequest, res: Response, next: NextFunction) {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      throw new AppError('Invalid fine ID.', 400, 'INVALID_ID');
    }

    const parsed = updateFineSchema.parse(req.body);

    const updated = await withTransaction(async (conn) => {
      const [rows] = await conn.execute<RowDataPacket[]>(
        'SELECT * FROM fines WHERE id = ? FOR UPDATE',
        [id]
      );
      if (rows.length === 0) {
        throw new AppError('Fine record not found.', 404, 'NOT_FOUND');
      }

      const fine = rows[0];
      if (fine.payment_status === 'Paid' || fine.payment_status === 'Waived') {
        throw new AppError(
          `Fine is already ${fine.payment_status} and cannot be modified.`,
          400,
          'FINE_SETTLED'
        );
      }

      const totalAmount = Number(fine.fine_amount);
      const currentPaid = Number(fine.paid_amount);
      const remaining = Number((totalAmount - currentPaid).toFixed(2));

      if (parsed.action === 'waive') {
        const timestamp = new Date().toISOString().slice(0, 19).replace('T', ' ');
        const combinedRemarks = fine.remarks
          ? `${fine.remarks} | Waived (${timestamp}): ${parsed.remarks}`
          : `Waived (${timestamp}): ${parsed.remarks}`;

        await conn.execute<ResultSetHeader>(
          `UPDATE fines
           SET payment_status = 'Waived', payment_date = NOW(), remarks = ?
           WHERE id = ?`,
          [combinedRemarks, id]
        );
        return { action: 'Waived', paidNow: 0 };
      }

      const payAmount = parsed.amount ?? remaining;
      if (payAmount > remaining + 0.001) {
        throw new AppError(
          `Payment (₹${payAmount.toFixed(2)}) exceeds remaining fine balance (₹${remaining.toFixed(2)}).`,
          400,
          'OVERPAYMENT'
        );
      }

      const newPaid = Number((currentPaid + payAmount).toFixed(2));
      const newStatus = newPaid >= totalAmount - 0.001 ? 'Paid' : 'Partially Paid';
      const finalPaid = newStatus === 'Paid' ? totalAmount : newPaid;
      const timestamp = new Date().toISOString().slice(0, 19).replace('T', ' ');
      const combinedRemarks = fine.remarks
        ? `${fine.remarks} | Payment ₹${payAmount.toFixed(2)} (${timestamp}): ${parsed.remarks}`
        : `Payment ₹${payAmount.toFixed(2)} (${timestamp}): ${parsed.remarks}`;

      await conn.execute<ResultSetHeader>(
        `UPDATE fines
         SET paid_amount = ?, payment_status = ?, payment_date = NOW(), remarks = ?
         WHERE id = ?`,
        [finalPaid.toFixed(2), newStatus, combinedRemarks, id]
      );

      return { action: newStatus, paidNow: payAmount };
    });

    await logActivity(
      req.user?.id ?? null,
      'FINE_UPDATED',
      `Updated fine #${id} — ${updated.action}${updated.paidNow > 0 ? ` (₹${updated.paidNow.toFixed(2)})` : ''}.`
    );

    const rows = await queryRows<RowDataPacket[]>('SELECT * FROM fines WHERE id = ?', [id]);
    res.json({ success: true, data: rows[0] });
  } catch (err) {
    next(err);
  }
}
