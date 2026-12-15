import crypto from 'crypto';
import type { Request, Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';
import type { RowDataPacket } from 'mysql2/promise';
import { isDbConfigured, queryRows } from '../config/database.ts';
import { AppError } from '../utils/errors.ts';

const RUNTIME_JWT_SECRET = crypto.randomBytes(32).toString('hex');

export function getJwtSecret(): string {
  return process.env.JWT_SECRET && process.env.JWT_SECRET.trim().length >= 16
    ? process.env.JWT_SECRET.trim()
    : RUNTIME_JWT_SECRET;
}

export type AdminRole = 'Super Admin' | 'Librarian' | 'Assistant Librarian';

export interface AuthUser {
  id: number;
  username: string;
  email: string;
  fullName: string;
  role: AdminRole;
}

export interface AuthenticatedRequest extends Request {
  user?: AuthUser;
}

export function requireDbConfigured(_req: Request, _res: Response, next: NextFunction) {
  if (!isDbConfigured()) {
    return next(
      new AppError(
        'TiDB Cloud database credentials are not configured. Please configure TIDB_HOST, TIDB_USER, and TIDB_PASSWORD.',
        503,
        'DB_NOT_CONFIGURED'
      )
    );
  }
  next();
}

export async function authenticate(
  req: AuthenticatedRequest,
  _res: Response,
  next: NextFunction
) {
  try {
    if (!isDbConfigured()) {
      throw new AppError('TiDB Cloud database is not configured.', 503, 'DB_NOT_CONFIGURED');
    }

    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      throw new AppError('Authentication required. Please sign in.', 401, 'UNAUTHORIZED');
    }

    const token = authHeader.slice(7).trim();
    const decoded = jwt.verify(token, getJwtSecret()) as { id: number };

    const rows = await queryRows<RowDataPacket[]>(
      'SELECT id, username, email, full_name, role, status FROM admins WHERE id = ? LIMIT 1',
      [decoded.id]
    );

    if (rows.length === 0) {
      throw new AppError('Account no longer exists.', 401, 'UNAUTHORIZED');
    }

    const admin = rows[0];
    if (admin.status !== 'Active') {
      throw new AppError('Your administrator account has been deactivated.', 403, 'ACCOUNT_INACTIVE');
    }

    req.user = {
      id: Number(admin.id),
      username: String(admin.username),
      email: String(admin.email),
      fullName: String(admin.full_name),
      role: admin.role as AdminRole,
    };

    next();
  } catch (err) {
    if (err instanceof AppError) {
      return next(err);
    }
    return next(new AppError('Invalid or expired session. Please sign in again.', 401, 'INVALID_TOKEN'));
  }
}

export function authorize(...allowedRoles: AdminRole[]) {
  return (req: AuthenticatedRequest, _res: Response, next: NextFunction) => {
    if (!req.user) {
      return next(new AppError('Authentication required.', 401, 'UNAUTHORIZED'));
    }
    if (!allowedRoles.includes(req.user.role)) {
      return next(
        new AppError(
          `Access denied. Requires role: ${allowedRoles.join(' or ')}.`,
          403,
          'FORBIDDEN'
        )
      );
    }
    next();
  };
}

export function errorHandler(
  err: unknown,
  _req: Request,
  res: Response,
  _next: NextFunction
) {
  if (err instanceof AppError) {
    return res.status(err.statusCode).json({
      success: false,
      code: err.code,
      message: err.message,
      details: err.details,
    });
  }

  if (err && typeof err === 'object' && 'name' in err && (err as { name: string }).name === 'ZodError') {
    const zErr = err as { issues?: Array<{ path: (string | number)[]; message: string }> };
    return res.status(400).json({
      success: false,
      code: 'VALIDATION_ERROR',
      message: zErr.issues?.[0]?.message || 'Validation failed',
      details: zErr.issues,
    });
  }

  console.error('[LibVault API Error]:', err);
  const message =
    err instanceof Error && err.message.includes('TiDB')
      ? err.message
      : 'An internal server error occurred.';

  return res.status(500).json({
    success: false,
    code: 'INTERNAL_ERROR',
    message,
  });
}
