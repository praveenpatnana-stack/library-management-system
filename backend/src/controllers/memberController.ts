import type { Response, NextFunction } from 'express';
import type { RowDataPacket } from 'mysql2/promise';
import { executeSql, queryRows } from '../config/database.ts';
import { AppError } from '../utils/errors.ts';
import { generateMemberCode } from '../utils/idGenerator.ts';
import { memberSchema } from '../validators/schemas.ts';
import type { AuthenticatedRequest } from '../middleware/authMiddleware.ts';
import { createNotification, logActivity } from '../services/auditService.ts';

export async function listMembers(req: AuthenticatedRequest, res: Response, next: NextFunction) {
  try {
    const search = String(req.query.search || '').trim();
    const status = String(req.query.status || '').trim();
    const memberType = String(req.query.memberType || '').trim();
    const page = Math.max(1, Number(req.query.page || 1));
    const limit = Math.min(100, Math.max(1, Number(req.query.limit || 12)));
    const offset = (page - 1) * limit;

    const conditions: string[] = ['m.deleted_at IS NULL'];
    const params: unknown[] = [];

    if (search) {
      conditions.push('(m.full_name LIKE ? OR m.member_id LIKE ? OR m.phone LIKE ? OR m.email LIKE ?)');
      const like = `%${search}%`;
      params.push(like, like, like, like);
    }
    if (status) {
      conditions.push('m.membership_status = ?');
      params.push(status);
    }
    if (memberType) {
      conditions.push('m.member_type = ?');
      params.push(memberType);
    }

    const whereSql = conditions.join(' AND ');

    const countRows = await queryRows<RowDataPacket[]>(
      `SELECT COUNT(*) AS total FROM members m WHERE ${whereSql}`,
      params
    );
    const total = Number(countRows[0]?.total ?? 0);

    const rows = await queryRows<RowDataPacket[]>(
      `SELECT m.*,
        (SELECT COUNT(*) FROM borrow_transactions t WHERE t.member_id = m.id AND t.status IN ('Borrowed', 'Overdue')) AS active_borrowings,
        (SELECT COUNT(*) FROM borrow_transactions t WHERE t.member_id = m.id AND t.status = 'Overdue') AS overdue_count,
        (SELECT COALESCE(SUM(f.fine_amount - f.paid_amount), 0) FROM fines f WHERE f.member_id = m.id AND f.payment_status IN ('Unpaid', 'Partially Paid')) AS unpaid_fines
       FROM members m
       WHERE ${whereSql}
       ORDER BY m.created_at DESC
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

export async function getMemberById(req: AuthenticatedRequest, res: Response, next: NextFunction) {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      throw new AppError('Invalid member ID.', 400, 'INVALID_ID');
    }

    const rows = await queryRows<RowDataPacket[]>(
      'SELECT * FROM members WHERE id = ? AND deleted_at IS NULL LIMIT 1',
      [id]
    );
    if (rows.length === 0) {
      throw new AppError('Member not found.', 404, 'NOT_FOUND');
    }

    const transactions = await queryRows<RowDataPacket[]>(
      `SELECT t.*, b.book_id AS book_code, b.title AS book_title, b.author AS book_author, b.isbn
       FROM borrow_transactions t
       JOIN books b ON b.id = t.book_id
       WHERE t.member_id = ?
       ORDER BY t.created_at DESC`,
      [id]
    );

    const fines = await queryRows<RowDataPacket[]>(
      `SELECT f.*, t.transaction_id AS txn_code, b.title AS book_title
       FROM fines f
       JOIN borrow_transactions t ON t.id = f.transaction_id
       JOIN books b ON b.id = t.book_id
       WHERE f.member_id = ?
       ORDER BY f.created_at DESC`,
      [id]
    );

    const currentlyBorrowed = transactions.filter(
      (t) => t.status === 'Borrowed' || t.status === 'Overdue'
    );
    const overdueBooks = transactions.filter((t) => t.status === 'Overdue');
    const returnedHistory = transactions.filter((t) => t.status === 'Returned');

    const outstandingFineTotal = fines
      .filter((f) => f.payment_status === 'Unpaid' || f.payment_status === 'Partially Paid')
      .reduce((acc, f) => acc + (Number(f.fine_amount) - Number(f.paid_amount)), 0);

    res.json({
      success: true,
      data: {
        member: rows[0],
        currentlyBorrowed,
        overdueBooks,
        returnedHistory,
        allTransactions: transactions,
        fines,
        outstandingFineTotal: Number(outstandingFineTotal.toFixed(2)),
      },
    });
  } catch (err) {
    next(err);
  }
}

export async function createMember(req: AuthenticatedRequest, res: Response, next: NextFunction) {
  try {
    const parsed = memberSchema.parse(req.body);
    if (parsed.membershipExpiry < parsed.registrationDate) {
      throw new AppError(
        'Membership expiry date must be on or after registration date.',
        400,
        'INVALID_DATES'
      );
    }

    const memberCode = generateMemberCode();
    const result = await executeSql(
      `INSERT INTO members
       (member_id, full_name, profile_image, email, phone, address, member_type, registration_date, membership_expiry, membership_status)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        memberCode,
        parsed.fullName,
        parsed.profileImage || null,
        parsed.email.toLowerCase(),
        parsed.phone,
        parsed.address,
        parsed.memberType,
        parsed.registrationDate,
        parsed.membershipExpiry,
        parsed.membershipStatus,
      ]
    );

    await logActivity(
      req.user?.id ?? null,
      'MEMBER_REGISTERED',
      `Registered ${parsed.memberType} member "${parsed.fullName}" (${memberCode}).`
    );

    await createNotification(
      'New Member Registered',
      `${parsed.fullName} (${memberCode}) registered as ${parsed.memberType}.`,
      'member_registered',
      `member-reg-${result.insertId}`
    );

    const created = await queryRows<RowDataPacket[]>('SELECT * FROM members WHERE id = ?', [
      result.insertId,
    ]);
    res.status(201).json({ success: true, data: created[0] });
  } catch (err) {
    next(err);
  }
}

export async function updateMember(req: AuthenticatedRequest, res: Response, next: NextFunction) {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      throw new AppError('Invalid member ID.', 400, 'INVALID_ID');
    }

    const existingRows = await queryRows<RowDataPacket[]>(
      'SELECT * FROM members WHERE id = ? AND deleted_at IS NULL LIMIT 1',
      [id]
    );
    if (existingRows.length === 0) {
      throw new AppError('Member not found.', 404, 'NOT_FOUND');
    }

    const parsed = memberSchema.parse(req.body);
    if (parsed.membershipExpiry < parsed.registrationDate) {
      throw new AppError(
        'Membership expiry date must be on or after registration date.',
        400,
        'INVALID_DATES'
      );
    }

    await executeSql(
      `UPDATE members
       SET full_name = ?, profile_image = ?, email = ?, phone = ?, address = ?,
           member_type = ?, registration_date = ?, membership_expiry = ?, membership_status = ?
       WHERE id = ?`,
      [
        parsed.fullName,
        parsed.profileImage || null,
        parsed.email.toLowerCase(),
        parsed.phone,
        parsed.address,
        parsed.memberType,
        parsed.registrationDate,
        parsed.membershipExpiry,
        parsed.membershipStatus,
        id,
      ]
    );

    await logActivity(
      req.user?.id ?? null,
      'MEMBER_UPDATED',
      `Updated member "${parsed.fullName}" (${existingRows[0].member_id}) — status: ${parsed.membershipStatus}.`
    );

    const updated = await queryRows<RowDataPacket[]>('SELECT * FROM members WHERE id = ?', [id]);
    res.json({ success: true, data: updated[0] });
  } catch (err) {
    next(err);
  }
}

export async function deleteMember(req: AuthenticatedRequest, res: Response, next: NextFunction) {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      throw new AppError('Invalid member ID.', 400, 'INVALID_ID');
    }

    const existing = await queryRows<RowDataPacket[]>(
      'SELECT * FROM members WHERE id = ? AND deleted_at IS NULL LIMIT 1',
      [id]
    );
    if (existing.length === 0) {
      throw new AppError('Member not found.', 404, 'NOT_FOUND');
    }

    const activeRows = await queryRows<RowDataPacket[]>(
      `SELECT COUNT(*) AS cnt FROM borrow_transactions
       WHERE member_id = ? AND status IN ('Borrowed', 'Overdue')`,
      [id]
    );
    if (Number(activeRows[0]?.cnt ?? 0) > 0) {
      throw new AppError(
        'Cannot delete member with active borrowing transactions. All books must be returned first.',
        409,
        'ACTIVE_BORROWINGS_EXIST'
      );
    }

    await executeSql(
      "UPDATE members SET deleted_at = NOW(), membership_status = 'Inactive' WHERE id = ?",
      [id]
    );

    await logActivity(
      req.user?.id ?? null,
      'MEMBER_DELETED',
      `Deactivated and removed member "${existing[0].full_name}" (${existing[0].member_id}).`
    );

    res.json({ success: true, message: 'Member removed while preserving historical records.' });
  } catch (err) {
    next(err);
  }
}
