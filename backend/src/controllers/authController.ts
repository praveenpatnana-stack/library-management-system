import type { Request, Response, NextFunction } from 'express';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import type { RowDataPacket } from 'mysql2/promise';
import { executeSql, queryRows, testDatabaseConnection, withTransaction } from '../config/database.ts';
import { AppError } from '../utils/errors.ts';
import { getJwtSecret, type AuthenticatedRequest } from '../middleware/authMiddleware.ts';
import {
  changePasswordSchema,
  createAdminSchema,
  loginSchema,
  setupAdminSchema,
  updateAdminSchema,
} from '../validators/schemas.ts';
import { logActivity } from '../services/auditService.ts';

export async function getSystemStatus(_req: Request, res: Response, next: NextFunction) {
  try {
    const dbStatus = await testDatabaseConnection();
    res.json({
      success: true,
      data: {
        ...dbStatus,
        needsInitialSetup: dbStatus.connected && dbStatus.adminCount === 0,
      },
    });
  } catch (err) {
    next(err);
  }
}

export async function setupInitialAdmin(req: Request, res: Response, next: NextFunction) {
  try {
    const parsed = setupAdminSchema.parse(req.body);
    const passwordHash = await bcrypt.hash(parsed.password, 12);

    const created = await withTransaction(async (conn) => {
      const [countRows] = await conn.execute<RowDataPacket[]>(
        'SELECT COUNT(*) AS cnt FROM admins FOR UPDATE'
      );
      if (Number(countRows[0]?.cnt ?? 0) > 0) {
        throw new AppError(
          'Initial administrator account already exists. Please sign in.',
          403,
          'SETUP_LOCKED'
        );
      }

      const [result] = await conn.execute<import('mysql2/promise').ResultSetHeader>(
        `INSERT INTO admins (username, email, full_name, password_hash, role, status)
         VALUES (?, ?, ?, ?, 'Super Admin', 'Active')`,
        [parsed.username, parsed.email.toLowerCase(), parsed.fullName, passwordHash]
      );

      return {
        id: result.insertId,
        username: parsed.username,
        email: parsed.email.toLowerCase(),
        fullName: parsed.fullName,
        role: 'Super Admin' as const,
      };
    });

    const token = jwt.sign(
      { id: created.id, role: created.role },
      getJwtSecret(),
      { expiresIn: '8h' }
    );

    await logActivity(
      created.id,
      'ADMIN_SETUP',
      `Initial Super Admin account (${created.username}) provisioned.`
    );

    res.status(201).json({
      success: true,
      data: {
        token,
        user: created,
      },
    });
  } catch (err) {
    next(err);
  }
}

export async function login(req: Request, res: Response, next: NextFunction) {
  try {
    const parsed = loginSchema.parse(req.body);
    const identifier = parsed.identifier.toLowerCase();

    const rows = await queryRows<RowDataPacket[]>(
      `SELECT id, username, email, full_name, password_hash, role, status
       FROM admins
       WHERE LOWER(username) = ? OR LOWER(email) = ?
       LIMIT 1`,
      [identifier, identifier]
    );

    if (rows.length === 0) {
      throw new AppError('Invalid credentials.', 401, 'INVALID_CREDENTIALS');
    }

    const admin = rows[0];
    const valid = await bcrypt.compare(parsed.password, String(admin.password_hash));
    if (!valid) {
      throw new AppError('Invalid credentials.', 401, 'INVALID_CREDENTIALS');
    }

    if (admin.status !== 'Active') {
      throw new AppError(
        'This administrator account is currently inactive.',
        403,
        'ACCOUNT_INACTIVE'
      );
    }

    const user = {
      id: Number(admin.id),
      username: String(admin.username),
      email: String(admin.email),
      fullName: String(admin.full_name),
      role: String(admin.role),
    };

    const token = jwt.sign({ id: user.id, role: user.role }, getJwtSecret(), {
      expiresIn: '8h',
    });

    await logActivity(user.id, 'LOGIN', `${user.username} signed into LibVault.`);

    res.json({
      success: true,
      data: { token, user },
    });
  } catch (err) {
    next(err);
  }
}

export async function logout(req: AuthenticatedRequest, res: Response, next: NextFunction) {
  try {
    if (req.user) {
      await logActivity(req.user.id, 'LOGOUT', `${req.user.username} signed out.`);
    }
    res.json({ success: true, message: 'Signed out successfully.' });
  } catch (err) {
    next(err);
  }
}

export async function getMe(req: AuthenticatedRequest, res: Response) {
  res.json({ success: true, data: req.user });
}

export async function changePassword(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
) {
  try {
    if (!req.user) {
      throw new AppError('Unauthorized', 401, 'UNAUTHORIZED');
    }
    const parsed = changePasswordSchema.parse(req.body);

    const rows = await queryRows<RowDataPacket[]>(
      'SELECT password_hash FROM admins WHERE id = ? LIMIT 1',
      [req.user.id]
    );

    if (rows.length === 0) {
      throw new AppError('Administrator not found.', 404, 'NOT_FOUND');
    }

    const match = await bcrypt.compare(parsed.currentPassword, String(rows[0].password_hash));
    if (!match) {
      throw new AppError('Current password is incorrect.', 400, 'INVALID_PASSWORD');
    }

    const newHash = await bcrypt.hash(parsed.newPassword, 12);
    await executeSql('UPDATE admins SET password_hash = ? WHERE id = ?', [newHash, req.user.id]);

    await logActivity(req.user.id, 'PASSWORD_CHANGE', `${req.user.username} changed password.`);

    res.json({ success: true, message: 'Password updated successfully.' });
  } catch (err) {
    next(err);
  }
}

export async function listAdmins(_req: AuthenticatedRequest, res: Response, next: NextFunction) {
  try {
    const rows = await queryRows<RowDataPacket[]>(
      `SELECT id, username, email, full_name, role, status, created_at, updated_at
       FROM admins
       ORDER BY created_at DESC`
    );
    res.json({ success: true, data: rows });
  } catch (err) {
    next(err);
  }
}

export async function createAdmin(req: AuthenticatedRequest, res: Response, next: NextFunction) {
  try {
    const parsed = createAdminSchema.parse(req.body);
    const existing = await queryRows<RowDataPacket[]>(
      'SELECT id FROM admins WHERE LOWER(username) = ? OR LOWER(email) = ? LIMIT 1',
      [parsed.username.toLowerCase(), parsed.email.toLowerCase()]
    );
    if (existing.length > 0) {
      throw new AppError('Username or email already registered.', 409, 'DUPLICATE_ADMIN');
    }

    const hash = await bcrypt.hash(parsed.password, 12);
    const result = await executeSql(
      `INSERT INTO admins (username, email, full_name, password_hash, role, status)
       VALUES (?, ?, ?, ?, ?, 'Active')`,
      [parsed.username, parsed.email.toLowerCase(), parsed.fullName, hash, parsed.role]
    );

    await logActivity(
      req.user?.id ?? null,
      'ADMIN_CREATED',
      `Created administrator ${parsed.username} (${parsed.role}).`
    );

    res.status(201).json({
      success: true,
      data: {
        id: result.insertId,
        username: parsed.username,
        email: parsed.email.toLowerCase(),
        full_name: parsed.fullName,
        role: parsed.role,
        status: 'Active',
      },
    });
  } catch (err) {
    next(err);
  }
}

export async function updateAdmin(req: AuthenticatedRequest, res: Response, next: NextFunction) {
  try {
    const adminId = Number(req.params.id);
    if (!Number.isInteger(adminId) || adminId <= 0) {
      throw new AppError('Invalid administrator ID.', 400, 'INVALID_ID');
    }

    const parsed = updateAdminSchema.parse(req.body);

    if (req.user?.id === adminId && parsed.status === 'Inactive') {
      throw new AppError('You cannot deactivate your own active session.', 400, 'SELF_DEACTIVATE');
    }

    const existing = await queryRows<RowDataPacket[]>('SELECT * FROM admins WHERE id = ? LIMIT 1', [
      adminId,
    ]);
    if (existing.length === 0) {
      throw new AppError('Administrator not found.', 404, 'NOT_FOUND');
    }

    await executeSql(
      `UPDATE admins
       SET full_name = COALESCE(?, full_name),
           role = COALESCE(?, role),
           status = COALESCE(?, status)
       WHERE id = ?`,
      [parsed.fullName ?? null, parsed.role ?? null, parsed.status ?? null, adminId]
    );

    await logActivity(
      req.user?.id ?? null,
      'ADMIN_UPDATED',
      `Updated administrator #${adminId} (${existing[0].username}).`
    );

    res.json({ success: true, message: 'Administrator updated successfully.' });
  } catch (err) {
    next(err);
  }
}
