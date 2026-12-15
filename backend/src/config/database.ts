import mysql, { type Pool, type PoolConnection, type RowDataPacket, type ResultSetHeader } from 'mysql2/promise';
import fs from 'fs';

let pool: Pool | null = null;
let schemaInitialized = false;

export interface DbStatus {
  configured: boolean;
  connected: boolean;
  missingVars: string[];
  database: string;
  schemaReady: boolean;
  adminCount: number;
  error: string | null;
}

export function getMissingEnvVars(): string[] {
  const required = ['TIDB_HOST', 'TIDB_USER', 'TIDB_PASSWORD'];
  return required.filter((key) => !process.env[key] || process.env[key]!.trim() === '');
}

export function isDbConfigured(): boolean {
  return getMissingEnvVars().length === 0;
}

function buildSslConfig() {
  const caPath = process.env.TIDB_CA_PATH;
  if (caPath && fs.existsSync(caPath)) {
    return {
      minVersion: 'TLSv1.2' as const,
      rejectUnauthorized: true,
      ca: fs.readFileSync(caPath, 'utf8'),
    };
  }
  return {
    minVersion: 'TLSv1.2' as const,
    rejectUnauthorized: true,
  };
}

export function getPool(): Pool {
  if (!isDbConfigured()) {
    const missing = getMissingEnvVars().join(', ');
    throw new Error(`TiDB Cloud is not configured. Missing environment variables: ${missing}`);
  }

  if (!pool) {
    pool = mysql.createPool({
      host: process.env.TIDB_HOST!.trim(),
      port: Number(process.env.TIDB_PORT || 4000),
      user: process.env.TIDB_USER!.trim(),
      password: process.env.TIDB_PASSWORD!,
      database: (process.env.TIDB_DATABASE || 'libvault').trim(),
      ssl: buildSslConfig(),
      waitForConnections: true,
      connectionLimit: 10,
      queueLimit: 0,
      decimalNumbers: true,
      dateStrings: true,
    });
  }

  return pool;
}

export async function resetPool(): Promise<void> {
  if (pool) {
    try {
      await pool.end();
    } catch {
      // ignore pool close errors
    }
    pool = null;
    schemaInitialized = false;
  }
}

const SCHEMA_STATEMENTS = [
  `CREATE TABLE IF NOT EXISTS books (
    id BIGINT PRIMARY KEY AUTO_INCREMENT,
    book_id VARCHAR(50) NOT NULL UNIQUE,
    title VARCHAR(255) NOT NULL,
    author VARCHAR(255) NOT NULL,
    isbn VARCHAR(50) NOT NULL,
    publisher VARCHAR(255) NOT NULL DEFAULT '',
    edition VARCHAR(100) NOT NULL DEFAULT '1st Edition',
    category VARCHAR(100) NOT NULL,
    publication_year INT NOT NULL,
    language VARCHAR(100) NOT NULL DEFAULT 'English',
    total_copies INT NOT NULL DEFAULT 1,
    available_copies INT NOT NULL DEFAULT 1,
    shelf_number VARCHAR(100) NOT NULL DEFAULT '',
    cover_image TEXT NULL,
    description TEXT NULL,
    deleted_at TIMESTAMP NULL DEFAULT NULL,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    INDEX idx_books_title (title),
    INDEX idx_books_author (author),
    INDEX idx_books_isbn (isbn),
    INDEX idx_books_category (category),
    INDEX idx_books_deleted (deleted_at)
  ) ENGINE=InnoDB`,
  `CREATE TABLE IF NOT EXISTS members (
    id BIGINT PRIMARY KEY AUTO_INCREMENT,
    member_id VARCHAR(50) NOT NULL UNIQUE,
    full_name VARCHAR(255) NOT NULL,
    profile_image TEXT NULL,
    email VARCHAR(255) NOT NULL,
    phone VARCHAR(30) NOT NULL,
    address TEXT NOT NULL,
    member_type VARCHAR(50) NOT NULL DEFAULT 'General Member',
    registration_date DATE NOT NULL,
    membership_expiry DATE NOT NULL,
    membership_status VARCHAR(50) NOT NULL DEFAULT 'Active',
    deleted_at TIMESTAMP NULL DEFAULT NULL,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    INDEX idx_members_name (full_name),
    INDEX idx_members_email (email),
    INDEX idx_members_phone (phone),
    INDEX idx_members_status (membership_status),
    INDEX idx_members_deleted (deleted_at)
  ) ENGINE=InnoDB`,
  `CREATE TABLE IF NOT EXISTS borrow_transactions (
    id BIGINT PRIMARY KEY AUTO_INCREMENT,
    transaction_id VARCHAR(50) NOT NULL UNIQUE,
    member_id BIGINT NOT NULL,
    book_id BIGINT NOT NULL,
    issue_date DATE NOT NULL,
    due_date DATE NOT NULL,
    return_date DATE NULL,
    status VARCHAR(50) NOT NULL DEFAULT 'Borrowed',
    notes TEXT NULL,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    INDEX idx_txn_member (member_id),
    INDEX idx_txn_book (book_id),
    INDEX idx_txn_status (status),
    INDEX idx_txn_due_date (due_date),
    INDEX idx_txn_issue_date (issue_date),
    CONSTRAINT fk_txn_member FOREIGN KEY (member_id) REFERENCES members(id) ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT fk_txn_book FOREIGN KEY (book_id) REFERENCES books(id) ON DELETE RESTRICT ON UPDATE CASCADE
  ) ENGINE=InnoDB`,
  `CREATE TABLE IF NOT EXISTS fines (
    id BIGINT PRIMARY KEY AUTO_INCREMENT,
    transaction_id BIGINT NOT NULL,
    member_id BIGINT NOT NULL,
    fine_amount DECIMAL(10,2) NOT NULL DEFAULT 0.00,
    paid_amount DECIMAL(10,2) NOT NULL DEFAULT 0.00,
    payment_status VARCHAR(50) NOT NULL DEFAULT 'Unpaid',
    payment_date DATETIME NULL,
    remarks TEXT NULL,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    INDEX idx_fines_txn (transaction_id),
    INDEX idx_fines_member (member_id),
    INDEX idx_fines_status (payment_status),
    CONSTRAINT fk_fines_txn FOREIGN KEY (transaction_id) REFERENCES borrow_transactions(id) ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT fk_fines_member FOREIGN KEY (member_id) REFERENCES members(id) ON DELETE RESTRICT ON UPDATE CASCADE
  ) ENGINE=InnoDB`,
  `CREATE TABLE IF NOT EXISTS admins (
    id BIGINT PRIMARY KEY AUTO_INCREMENT,
    username VARCHAR(100) NOT NULL UNIQUE,
    email VARCHAR(255) NOT NULL UNIQUE,
    full_name VARCHAR(255) NOT NULL DEFAULT 'Administrator',
    password_hash VARCHAR(255) NOT NULL,
    role VARCHAR(50) NOT NULL DEFAULT 'Librarian',
    status VARCHAR(50) NOT NULL DEFAULT 'Active',
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    INDEX idx_admins_role (role),
    INDEX idx_admins_status (status)
  ) ENGINE=InnoDB`,
  `CREATE TABLE IF NOT EXISTS activity_logs (
    id BIGINT PRIMARY KEY AUTO_INCREMENT,
    admin_id BIGINT NULL,
    action VARCHAR(100) NOT NULL,
    description TEXT NOT NULL,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    INDEX idx_logs_admin (admin_id),
    INDEX idx_logs_created (created_at),
    CONSTRAINT fk_logs_admin FOREIGN KEY (admin_id) REFERENCES admins(id) ON DELETE SET NULL ON UPDATE CASCADE
  ) ENGINE=InnoDB`,
  `CREATE TABLE IF NOT EXISTS settings (
    id BIGINT PRIMARY KEY AUTO_INCREMENT,
    setting_key VARCHAR(100) NOT NULL UNIQUE,
    setting_value TEXT NOT NULL,
    updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
  ) ENGINE=InnoDB`,
  `CREATE TABLE IF NOT EXISTS notifications (
    id BIGINT PRIMARY KEY AUTO_INCREMENT,
    title VARCHAR(255) NOT NULL,
    message TEXT NOT NULL,
    notification_type VARCHAR(50) NOT NULL,
    entity_key VARCHAR(150) NULL UNIQUE,
    is_read BOOLEAN NOT NULL DEFAULT FALSE,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    INDEX idx_notif_read (is_read),
    INDEX idx_notif_type (notification_type),
    INDEX idx_notif_created (created_at)
  ) ENGINE=InnoDB`,
];

const DEFAULT_SETTINGS: Array<[string, string]> = [
  ['library_name', 'LibVault Central Library — Nalanda Bhavan'],
  ['library_address', '14 Vidya Marg, Indraprastha Enclave, New Delhi 110001'],
  ['library_email', 'circulation@libvault.in'],
  ['library_phone', '+91 11 2348 9100'],
  ['max_borrow_limit', '5'],
  ['default_borrow_days', '14'],
  ['fine_per_day', '10.00'],
  ['membership_duration_days', '365'],
  [
    'default_categories',
    'Indian Literature,History & Heritage,Philosophy,Computer Science,Mathematics,Physics,Economics,Architecture,Medicine,Arts & Culture',
  ],
  ['default_theme', 'light'],
];

export async function ensureDatabaseSchema(): Promise<void> {
  if (schemaInitialized) return;
  const dbPool = getPool();

  for (const stmt of SCHEMA_STATEMENTS) {
    await dbPool.execute(stmt);
  }

  for (const [key, value] of DEFAULT_SETTINGS) {
    await dbPool.execute(
      'INSERT IGNORE INTO settings (setting_key, setting_value) VALUES (?, ?)',
      [key, value]
    );
  }

  schemaInitialized = true;
}

export async function testDatabaseConnection(): Promise<DbStatus> {
  const missingVars = getMissingEnvVars();
  const database = (process.env.TIDB_DATABASE || 'libvault').trim();

  if (missingVars.length > 0) {
    return {
      configured: false,
      connected: false,
      missingVars,
      database,
      schemaReady: false,
      adminCount: 0,
      error: `Missing environment variables: ${missingVars.join(', ')}`,
    };
  }

  try {
    const dbPool = getPool();
    await dbPool.query('SELECT 1');
    await ensureDatabaseSchema();
    const [rows] = await dbPool.query<RowDataPacket[]>('SELECT COUNT(*) AS cnt FROM admins');
    const adminCount = Number(rows[0]?.cnt ?? 0);

    return {
      configured: true,
      connected: true,
      missingVars: [],
      database,
      schemaReady: true,
      adminCount,
      error: null,
    };
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Unable to connect to TiDB Cloud';
    return {
      configured: true,
      connected: false,
      missingVars: [],
      database,
      schemaReady: false,
      adminCount: 0,
      error: message,
    };
  }
}

export async function queryRows<T extends RowDataPacket[]>(
  sql: string,
  params: unknown[] = []
): Promise<T> {
  await ensureDatabaseSchema();
  const [rows] = await getPool().execute<T>(sql, params as never[]);
  return rows;
}

export async function executeSql(
  sql: string,
  params: unknown[] = []
): Promise<ResultSetHeader> {
  await ensureDatabaseSchema();
  const [result] = await getPool().execute<ResultSetHeader>(sql, params as never[]);
  return result;
}

export async function withTransaction<T>(
  fn: (conn: PoolConnection) => Promise<T>
): Promise<T> {
  await ensureDatabaseSchema();
  const conn = await getPool().getConnection();
  try {
    await conn.beginTransaction();
    const result = await fn(conn);
    await conn.commit();
    return result;
  } catch (err) {
    await conn.rollback();
    throw err;
  } finally {
    conn.release();
  }
}
