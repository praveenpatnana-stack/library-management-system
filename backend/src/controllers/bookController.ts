import type { Response, NextFunction } from 'express';
import type { RowDataPacket } from 'mysql2/promise';
import { executeSql, queryRows } from '../config/database.ts';
import { AppError } from '../utils/errors.ts';
import { generateBookCode } from '../utils/idGenerator.ts';
import { bookSchema } from '../validators/schemas.ts';
import type { AuthenticatedRequest } from '../middleware/authMiddleware.ts';
import { logActivity } from '../services/auditService.ts';

const ALLOWED_SORT_COLUMNS: Record<string, string> = {
  title: 'title',
  author: 'author',
  publication_year: 'publication_year',
  available_copies: 'available_copies',
  total_copies: 'total_copies',
  created_at: 'created_at',
};

export async function listBooks(req: AuthenticatedRequest, res: Response, next: NextFunction) {
  try {
    const search = String(req.query.search || '').trim();
    const category = String(req.query.category || '').trim();
    const availability = String(req.query.availability || '').trim();
    const year = String(req.query.year || '').trim();
    const language = String(req.query.language || '').trim();
    const sortBy = ALLOWED_SORT_COLUMNS[String(req.query.sortBy || '')] || 'created_at';
    const sortOrder = String(req.query.sortOrder || '').toLowerCase() === 'asc' ? 'ASC' : 'DESC';
    const page = Math.max(1, Number(req.query.page || 1));
    const limit = Math.min(100, Math.max(1, Number(req.query.limit || 12)));
    const offset = (page - 1) * limit;

    const conditions: string[] = ['deleted_at IS NULL'];
    const params: unknown[] = [];

    if (search) {
      conditions.push(
        '(title LIKE ? OR author LIKE ? OR isbn LIKE ? OR book_id LIKE ? OR publisher LIKE ?)'
      );
      const like = `%${search}%`;
      params.push(like, like, like, like, like);
    }
    if (category) {
      conditions.push('category = ?');
      params.push(category);
    }
    if (availability === 'available') {
      conditions.push('available_copies > 0');
    } else if (availability === 'unavailable') {
      conditions.push('available_copies = 0');
    } else if (availability === 'low') {
      conditions.push('available_copies > 0 AND available_copies <= 2');
    }
    if (year && /^\d{4}$/.test(year)) {
      conditions.push('publication_year = ?');
      params.push(Number(year));
    }
    if (language) {
      conditions.push('language = ?');
      params.push(language);
    }

    const whereSql = conditions.join(' AND ');

    const countRows = await queryRows<RowDataPacket[]>(
      `SELECT COUNT(*) AS total FROM books WHERE ${whereSql}`,
      params
    );
    const total = Number(countRows[0]?.total ?? 0);

    const rows = await queryRows<RowDataPacket[]>(
      `SELECT * FROM books WHERE ${whereSql} ORDER BY ${sortBy} ${sortOrder} LIMIT ${limit} OFFSET ${offset}`,
      params
    );

    const filtersMeta = await queryRows<RowDataPacket[]>(
      `SELECT DISTINCT category, language, publication_year
       FROM books WHERE deleted_at IS NULL ORDER BY category ASC`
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
      facets: {
        categories: [...new Set(filtersMeta.map((r) => String(r.category)).filter(Boolean))],
        languages: [...new Set(filtersMeta.map((r) => String(r.language)).filter(Boolean))],
        years: [...new Set(filtersMeta.map((r) => Number(r.publication_year)).filter(Boolean))].sort(
          (a, b) => b - a
        ),
      },
    });
  } catch (err) {
    next(err);
  }
}

export async function getBookById(req: AuthenticatedRequest, res: Response, next: NextFunction) {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      throw new AppError('Invalid book ID.', 400, 'INVALID_ID');
    }

    const rows = await queryRows<RowDataPacket[]>(
      'SELECT * FROM books WHERE id = ? AND deleted_at IS NULL LIMIT 1',
      [id]
    );
    if (rows.length === 0) {
      throw new AppError('Book not found.', 404, 'NOT_FOUND');
    }

    const history = await queryRows<RowDataPacket[]>(
      `SELECT t.*, m.member_id AS member_code, m.full_name AS member_name, m.email AS member_email
       FROM borrow_transactions t
       JOIN members m ON m.id = t.member_id
       WHERE t.book_id = ?
       ORDER BY t.created_at DESC
       LIMIT 50`,
      [id]
    );

    res.json({
      success: true,
      data: {
        ...rows[0],
        history,
      },
    });
  } catch (err) {
    next(err);
  }
}

export async function createBook(req: AuthenticatedRequest, res: Response, next: NextFunction) {
  try {
    const parsed = bookSchema.parse(req.body);
    const available =
      parsed.availableCopies !== undefined
        ? Math.min(parsed.availableCopies, parsed.totalCopies)
        : parsed.totalCopies;

    const bookCode = generateBookCode();
    const result = await executeSql(
      `INSERT INTO books
       (book_id, title, author, isbn, publisher, edition, category, publication_year, language, total_copies, available_copies, shelf_number, cover_image, description)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        bookCode,
        parsed.title,
        parsed.author,
        parsed.isbn,
        parsed.publisher,
        parsed.edition,
        parsed.category,
        parsed.publicationYear,
        parsed.language,
        parsed.totalCopies,
        available,
        parsed.shelfNumber,
        parsed.coverImage || null,
        parsed.description || null,
      ]
    );

    await logActivity(
      req.user?.id ?? null,
      'BOOK_ADDED',
      `Added book "${parsed.title}" (${bookCode}) with ${parsed.totalCopies} copies.`
    );

    const created = await queryRows<RowDataPacket[]>('SELECT * FROM books WHERE id = ?', [
      result.insertId,
    ]);

    res.status(201).json({ success: true, data: created[0] });
  } catch (err) {
    next(err);
  }
}

export async function updateBook(req: AuthenticatedRequest, res: Response, next: NextFunction) {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      throw new AppError('Invalid book ID.', 400, 'INVALID_ID');
    }

    const existingRows = await queryRows<RowDataPacket[]>(
      'SELECT * FROM books WHERE id = ? AND deleted_at IS NULL LIMIT 1',
      [id]
    );
    if (existingRows.length === 0) {
      throw new AppError('Book not found.', 404, 'NOT_FOUND');
    }
    const existing = existingRows[0];

    const parsed = bookSchema.parse(req.body);

    const activeBorrowRows = await queryRows<RowDataPacket[]>(
      `SELECT COUNT(*) AS cnt FROM borrow_transactions
       WHERE book_id = ? AND status IN ('Borrowed', 'Overdue')`,
      [id]
    );
    const activeBorrowedCount = Number(activeBorrowRows[0]?.cnt ?? 0);

    if (parsed.totalCopies < activeBorrowedCount) {
      throw new AppError(
        `Total copies cannot be less than currently borrowed copies (${activeBorrowedCount}).`,
        400,
        'INVALID_COPY_COUNT'
      );
    }

    const computedAvailable =
      parsed.availableCopies !== undefined
        ? Math.min(parsed.availableCopies, parsed.totalCopies - activeBorrowedCount)
        : Math.max(0, parsed.totalCopies - activeBorrowedCount);

    await executeSql(
      `UPDATE books
       SET title = ?, author = ?, isbn = ?, publisher = ?, edition = ?, category = ?,
           publication_year = ?, language = ?, total_copies = ?, available_copies = ?,
           shelf_number = ?, cover_image = ?, description = ?
       WHERE id = ?`,
      [
        parsed.title,
        parsed.author,
        parsed.isbn,
        parsed.publisher,
        parsed.edition,
        parsed.category,
        parsed.publicationYear,
        parsed.language,
        parsed.totalCopies,
        computedAvailable,
        parsed.shelfNumber,
        parsed.coverImage || null,
        parsed.description || null,
        id,
      ]
    );

    await logActivity(
      req.user?.id ?? null,
      'BOOK_UPDATED',
      `Updated book "${parsed.title}" (${existing.book_id}).`
    );

    const updated = await queryRows<RowDataPacket[]>('SELECT * FROM books WHERE id = ?', [id]);
    res.json({ success: true, data: updated[0] });
  } catch (err) {
    next(err);
  }
}

export async function deleteBook(req: AuthenticatedRequest, res: Response, next: NextFunction) {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      throw new AppError('Invalid book ID.', 400, 'INVALID_ID');
    }

    const existing = await queryRows<RowDataPacket[]>(
      'SELECT * FROM books WHERE id = ? AND deleted_at IS NULL LIMIT 1',
      [id]
    );
    if (existing.length === 0) {
      throw new AppError('Book not found.', 404, 'NOT_FOUND');
    }

    const activeRows = await queryRows<RowDataPacket[]>(
      `SELECT COUNT(*) AS cnt FROM borrow_transactions
       WHERE book_id = ? AND status IN ('Borrowed', 'Overdue')`,
      [id]
    );
    if (Number(activeRows[0]?.cnt ?? 0) > 0) {
      throw new AppError(
        'Cannot delete this book because it has active borrowing transactions. Return all copies first.',
        409,
        'ACTIVE_BORROWINGS_EXIST'
      );
    }

    // Soft-delete preserves historical borrow_transactions permanently
    await executeSql('UPDATE books SET deleted_at = NOW(), available_copies = 0 WHERE id = ?', [id]);

    await logActivity(
      req.user?.id ?? null,
      'BOOK_DELETED',
      `Removed book "${existing[0].title}" (${existing[0].book_id}) from active catalog.`
    );

    res.json({ success: true, message: 'Book removed from active catalog.' });
  } catch (err) {
    next(err);
  }
}
