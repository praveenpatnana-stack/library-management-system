import { executeSql } from '../config/database.ts';

export async function logActivity(
  adminId: number | null,
  action: string,
  description: string
): Promise<void> {
  try {
    await executeSql(
      'INSERT INTO activity_logs (admin_id, action, description) VALUES (?, ?, ?)',
      [adminId, action, description]
    );
  } catch (err) {
    console.error('[ActivityLog Error]:', err);
  }
}

export async function createNotification(
  title: string,
  message: string,
  notificationType: string,
  entityKey: string | null = null
): Promise<void> {
  try {
    if (entityKey) {
      await executeSql(
        'INSERT IGNORE INTO notifications (title, message, notification_type, entity_key) VALUES (?, ?, ?, ?)',
        [title, message, notificationType, entityKey]
      );
    } else {
      await executeSql(
        'INSERT INTO notifications (title, message, notification_type) VALUES (?, ?, ?)',
        [title, message, notificationType]
      );
    }
  } catch (err) {
    console.error('[Notification Error]:', err);
  }
}

export async function syncAutomatedAlerts(): Promise<void> {
  try {
    // 1. Mark overdue transactions automatically
    await executeSql(
      `UPDATE borrow_transactions
       SET status = 'Overdue'
       WHERE status = 'Borrowed' AND due_date < CURDATE()`
    );

    // 2. Generate overdue book notifications
    await executeSql(
      `INSERT IGNORE INTO notifications (title, message, notification_type, entity_key)
       SELECT
         'Overdue Book Alert',
         CONCAT(b.title, ' (', t.transaction_id, ') borrowed by ', m.full_name, ' was due on ', DATE_FORMAT(t.due_date, '%Y-%m-%d'), '.'),
         'overdue',
         CONCAT('overdue-', t.id, '-', DATE_FORMAT(CURDATE(), '%Y-%m-%d'))
       FROM borrow_transactions t
       JOIN books b ON b.id = t.book_id
       JOIN members m ON m.id = t.member_id
       WHERE t.status = 'Overdue'`
    );

    // 3. Upcoming return dates (due within 2 days)
    await executeSql(
      `INSERT IGNORE INTO notifications (title, message, notification_type, entity_key)
       SELECT
         'Upcoming Book Return',
         CONCAT(b.title, ' borrowed by ', m.full_name, ' is due on ', DATE_FORMAT(t.due_date, '%Y-%m-%d'), '.'),
         'due_soon',
         CONCAT('duesoon-', t.id, '-', DATE_FORMAT(t.due_date, '%Y-%m-%d'))
       FROM borrow_transactions t
       JOIN books b ON b.id = t.book_id
       JOIN members m ON m.id = t.member_id
       WHERE t.status = 'Borrowed'
         AND t.due_date BETWEEN CURDATE() AND DATE_ADD(CURDATE(), INTERVAL 2 DAY)`
    );

    // 4. Low book availability (available_copies <= 1)
    await executeSql(
      `INSERT IGNORE INTO notifications (title, message, notification_type, entity_key)
       SELECT
         'Low Book Availability',
         CONCAT(b.title, ' (', b.book_id, ') has only ', b.available_copies, ' of ', b.total_copies, ' copies available.'),
         'low_stock',
         CONCAT('lowstock-', b.id, '-', b.available_copies)
       FROM books b
       WHERE b.deleted_at IS NULL AND b.total_copies > 0 AND b.available_copies <= 1`
    );

    // 5. Membership expiry within 14 days
    await executeSql(
      `INSERT IGNORE INTO notifications (title, message, notification_type, entity_key)
       SELECT
         'Membership Expiring Soon',
         CONCAT(m.full_name, ' (', m.member_id, ') membership expires on ', DATE_FORMAT(m.membership_expiry, '%Y-%m-%d'), '.'),
         'membership_expiry',
         CONCAT('expiry-', m.id, '-', DATE_FORMAT(m.membership_expiry, '%Y-%m-%d'))
       FROM members m
       WHERE m.deleted_at IS NULL
         AND m.membership_status = 'Active'
         AND m.membership_expiry BETWEEN CURDATE() AND DATE_ADD(CURDATE(), INTERVAL 14 DAY)`
    );
  } catch (err) {
    console.error('[AlertSync Error]:', err);
  }
}
