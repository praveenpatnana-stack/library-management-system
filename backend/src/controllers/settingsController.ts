import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import type { Response, NextFunction } from 'express';
import type { RowDataPacket, ResultSetHeader } from 'mysql2/promise';
import { executeSql, queryRows, withTransaction } from '../config/database.ts';
import { AppError } from '../utils/errors.ts';
import { updateSettingsSchema } from '../validators/schemas.ts';
import type { AuthenticatedRequest } from '../middleware/authMiddleware.ts';
import { logActivity, syncAutomatedAlerts } from '../services/auditService.ts';
import { getAllSettings, updateSettingsMap } from '../services/settingsService.ts';

export async function getSettings(_req: AuthenticatedRequest, res: Response, next: NextFunction) {
  try {
    const settings = await getAllSettings();
    res.json({ success: true, data: settings });
  } catch (err) {
    next(err);
  }
}

export async function updateSettings(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
) {
  try {
    const parsed = updateSettingsSchema.parse(req.body);
    const updates: Record<string, string | number> = {};
    for (const [k, v] of Object.entries(parsed)) {
      if (v !== undefined) updates[k] = v;
    }
    const updated = await updateSettingsMap(updates);

    await logActivity(
      req.user?.id ?? null,
      'SETTINGS_UPDATED',
      `Updated library configuration settings (${Object.keys(updates).join(', ')}).`
    );

    res.json({ success: true, data: updated });
  } catch (err) {
    next(err);
  }
}

export async function listNotifications(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
) {
  try {
    await syncAutomatedAlerts();
    const unreadOnly = req.query.unreadOnly === 'true';

    const rows = await queryRows<RowDataPacket[]>(
      `SELECT * FROM notifications
       ${unreadOnly ? 'WHERE is_read = FALSE' : ''}
       ORDER BY is_read ASC, created_at DESC
       LIMIT 100`
    );

    const unreadCountRows = await queryRows<RowDataPacket[]>(
      'SELECT COUNT(*) AS cnt FROM notifications WHERE is_read = FALSE'
    );

    res.json({
      success: true,
      data: rows,
      unreadCount: Number(unreadCountRows[0]?.cnt ?? 0),
    });
  } catch (err) {
    next(err);
  }
}

export async function markNotificationRead(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
) {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      throw new AppError('Invalid notification ID.', 400, 'INVALID_ID');
    }

    await executeSql('UPDATE notifications SET is_read = TRUE WHERE id = ?', [id]);
    res.json({ success: true });
  } catch (err) {
    next(err);
  }
}

export async function markAllNotificationsRead(
  _req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
) {
  try {
    await executeSql('UPDATE notifications SET is_read = TRUE WHERE is_read = FALSE');
    res.json({ success: true });
  } catch (err) {
    next(err);
  }
}

export async function globalSearch(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
) {
  try {
    const q = String(req.query.q || '').trim();
    if (!q || q.length < 2) {
      return res.json({ success: true, data: { books: [], members: [], transactions: [] } });
    }
    const like = `%${q}%`;

    const books = await queryRows<RowDataPacket[]>(
      `SELECT id, book_id, title, author, isbn, category, available_copies, total_copies
       FROM books
       WHERE deleted_at IS NULL AND (title LIKE ? OR author LIKE ? OR isbn LIKE ? OR book_id LIKE ?)
       LIMIT 6`,
      [like, like, like, like]
    );

    const members = await queryRows<RowDataPacket[]>(
      `SELECT id, member_id, full_name, email, phone, member_type, membership_status
       FROM members
       WHERE deleted_at IS NULL AND (full_name LIKE ? OR member_id LIKE ? OR phone LIKE ? OR email LIKE ?)
       LIMIT 6`,
      [like, like, like, like]
    );

    const transactions = await queryRows<RowDataPacket[]>(
      `SELECT t.id, t.transaction_id, t.status, t.due_date, m.full_name AS member_name, b.title AS book_title
       FROM borrow_transactions t
       JOIN members m ON m.id = t.member_id
       JOIN books b ON b.id = t.book_id
       WHERE t.transaction_id LIKE ? OR m.full_name LIKE ? OR b.title LIKE ?
       LIMIT 6`,
      [like, like, like]
    );

    res.json({ success: true, data: { books, members, transactions } });
  } catch (err) {
    next(err);
  }
}

const UPLOAD_DIR = path.resolve(process.cwd(), 'uploads');

export async function uploadImage(req: AuthenticatedRequest, res: Response, next: NextFunction) {
  try {
    const { dataUrl } = req.body as { dataUrl?: string };
    if (!dataUrl || typeof dataUrl !== 'string') {
      throw new AppError('No image payload provided.', 400, 'INVALID_UPLOAD');
    }

    const match = /^data:image\/(png|jpeg|jpg|webp);base64,([A-Za-z0-9+/=]+)$/.exec(dataUrl);
    if (!match) {
      throw new AppError('Only PNG, JPEG, or WebP images are supported.', 400, 'INVALID_FORMAT');
    }

    const ext = match[1] === 'jpeg' ? 'jpg' : match[1];
    const buffer = Buffer.from(match[2], 'base64');
    if (buffer.length > 2 * 1024 * 1024) {
      throw new AppError('Image file must be 2 MB or smaller.', 400, 'FILE_TOO_LARGE');
    }

    if (!fs.existsSync(UPLOAD_DIR)) {
      fs.mkdirSync(UPLOAD_DIR, { recursive: true });
    }

    const fileName = `${crypto.randomUUID()}.${ext}`;
    const targetPath = path.resolve(UPLOAD_DIR, fileName);
    if (!targetPath.startsWith(UPLOAD_DIR + path.sep)) {
      throw new AppError('Invalid file path.', 400, 'INVALID_PATH');
    }

    fs.writeFileSync(targetPath, buffer);
    res.status(201).json({ success: true, data: { url: `/uploads/${fileName}` } });
  } catch (err) {
    next(err);
  }
}

export async function initializeCatalogSample(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
) {
  try {
    const existingBooks = await queryRows<RowDataPacket[]>(
      'SELECT COUNT(*) AS cnt FROM books WHERE deleted_at IS NULL'
    );
    if (Number(existingBooks[0]?.cnt ?? 0) > 0) {
      throw new AppError(
        'Catalog already contains records. Sample initialization only runs on an empty catalog.',
        409,
        'CATALOG_NOT_EMPTY'
      );
    }

    await withTransaction(async (conn) => {
      const booksData = [
        ['BK-1001', 'The Discovery of India', 'Jawaharlal Nehru', '978-0143031031', 'Penguin Books India', '1st Edition', 'History & Heritage', 2004, 'English', 6, 5, 'IH-A1', '/src/assets/images/book_cover_archive_1797313723682.jpg', 'Foundational narrative exploring Indian civilization, philosophy, cultural continuity, and heritage across millennia.'],
        ['BK-1002', 'Gitanjali', 'Rabindranath Tagore', '978-8129119384', 'Rupa Publications', 'Centenary Edition', 'Indian Literature', 2012, 'English', 4, 3, 'IL-B2', null, 'Nobel Prize-winning anthology of devotional and lyrical prose poems rooted in Bengali and Sanskrit traditions.'],
        ['BK-1003', 'Malgudi Days', 'R. K. Narayan', '978-8185986173', 'Indian Thought Publications', 'Reprint Edition', 'Indian Literature', 2006, 'English', 5, 5, 'IL-B4', null, 'Beloved collection of short stories capturing everyday life, warmth, and humor in the fictional South Indian town of Malgudi.'],
        ['BK-1004', 'Wings of Fire: An Autobiography', 'A. P. J. Abdul Kalam', '978-8173711466', 'Universities Press', '1st Edition', 'Arts & Culture', 1999, 'English', 8, 7, 'AC-C1', null, 'Inspiring journey from Rameswaram to leading India’s aerospace and scientific research institutions.'],
        ['BK-1005', 'Arthashastra', 'Kautilya (Trans. L. N. Rangarajan)', '978-0140446036', 'Penguin Classics India', '1st Edition', 'Economics', 1992, 'English', 3, 2, 'EC-D2', null, 'Classical Indian treatise on statecraft, public finance, trade policy, and civic administration.'],
        ['BK-1006', 'An Introduction to Indian Philosophy', 'Satischandra Chatterjee & Dhirendramohan Datta', '978-8120806412', 'Motilal Banarsidass', 'Revised Edition', 'Philosophy', 2016, 'English', 4, 4, 'PH-E1', null, 'Comprehensive survey of Nyaya, Vaisheshika, Samkhya, Yoga, Mimamsa, Vedanta, Buddhism, and Jainism.'],
      ];

      const bookIds: number[] = [];
      for (const b of booksData) {
        const [r] = await conn.execute<ResultSetHeader>(
          `INSERT INTO books (book_id, title, author, isbn, publisher, edition, category, publication_year, language, total_copies, available_copies, shelf_number, cover_image, description)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          b
        );
        bookIds.push(r.insertId);
      }

      const today = new Date();
      const iso = (offsetDays: number) => {
        const d = new Date(today.getTime() + offsetDays * 86400000);
        return d.toISOString().slice(0, 10);
      };

      const membersData = [
        ['MEM-2001', 'Dr. Ananya Deshmukh', null, 'ananya.deshmukh@vidyapeeth.ac.in', '+91 98201 44210', '18 Saraswati Vihar, Pune, Maharashtra', 'Faculty', iso(-180), iso(185), 'Active'],
        ['MEM-2002', 'Aarav Kulkarni', null, 'aarav.kulkarni@vidyapeeth.ac.in', '+91 98450 92104', '44 Ashoka Hostel, Bengaluru, Karnataka', 'Student', iso(-90), iso(275), 'Active'],
        ['MEM-2003', 'Priya Nair', null, 'priya.nair@libvault.in', '+91 98112 88345', '712 Lotus Residency, Kochi, Kerala', 'Staff', iso(-240), iso(125), 'Active'],
        ['MEM-2004', 'Raghavendra Iyer', null, 'raghav.iyer@civicmail.in', '+91 98401 11908', '95 Mylapore Agraharam, Chennai, Tamil Nadu', 'General Member', iso(-355), iso(10), 'Active'],
      ];

      const memberIds: number[] = [];
      for (const m of membersData) {
        const [r] = await conn.execute<ResultSetHeader>(
          `INSERT INTO members (member_id, full_name, profile_image, email, phone, address, member_type, registration_date, membership_expiry, membership_status)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          m
        );
        memberIds.push(r.insertId);
      }

      // 3 transactions: 1 active, 1 overdue, 1 returned
      await conn.execute(
        `INSERT INTO borrow_transactions (transaction_id, member_id, book_id, issue_date, due_date, return_date, status, notes)
         VALUES
         ('TXN-SAMPLE-001', ?, ?, ?, ?, NULL, 'Borrowed', 'Research reference loan'),
         ('TXN-SAMPLE-002', ?, ?, ?, ?, NULL, 'Overdue', 'Semester coursework'),
         ('TXN-SAMPLE-003', ?, ?, ?, ?, ?, 'Returned', 'Returned in good condition')`,
        [
          memberIds[0], bookIds[0], iso(-4), iso(10),
          memberIds[1], bookIds[1], iso(-20), iso(-6),
          memberIds[2], bookIds[4], iso(-25), iso(-11), iso(-12),
        ]
      );

      await conn.execute(
        `INSERT INTO borrow_transactions (transaction_id, member_id, book_id, issue_date, due_date, return_date, status, notes)
         VALUES ('TXN-SAMPLE-004', ?, ?, ?, ?, NULL, 'Borrowed', 'Archival reading room loan')`,
        [memberIds[3], bookIds[4], iso(-2), iso(12)]
      );
    });

    await logActivity(
      req.user?.id ?? null,
      'SAMPLE_DATA_INITIALIZED',
      'Initialized starter catalog, members, and circulation records in TiDB.'
    );
    await syncAutomatedAlerts();

    res.status(201).json({ success: true, message: 'Sample library records inserted into TiDB.' });
  } catch (err) {
    next(err);
  }
}
