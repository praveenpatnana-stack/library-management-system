import { useEffect, useState } from 'react';
import { Bell, Check, CheckCheck } from 'lucide-react';
import { reportService } from '../services/reportService';
import { useToast } from '../context/ToastContext';
import { getErrorMessage } from '../services/api';
import type { NotificationItem } from '../types';
import { EmptyState } from '../components/common/EmptyState';
import { TableSkeleton } from '../components/common/TableSkeleton';

const TYPE_LABELS: Record<string, { label: string; tone: string }> = {
  overdue: { label: 'Overdue', tone: 'text-red-600 dark:text-red-400' },
  due_soon: { label: 'Upcoming Due', tone: 'text-amber-600 dark:text-amber-400' },
  low_stock: { label: 'Low Stock', tone: 'text-amber-600 dark:text-amber-400' },
  membership_expiry: { label: 'Membership Expiry', tone: 'text-amber-600 dark:text-amber-400' },
  member_registered: { label: 'New Member', tone: 'text-blue-600 dark:text-blue-400' },
  book_issued: { label: 'Book Issued', tone: 'text-blue-600 dark:text-blue-400' },
  book_returned: { label: 'Book Returned', tone: 'text-emerald-600 dark:text-emerald-400' },
  fine_created: { label: 'Fine Assessed', tone: 'text-red-600 dark:text-red-400' },
};

export function Notifications() {
  const { showToast } = useToast();
  const [items, setItems] = useState<NotificationItem[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [filterUnread, setFilterUnread] = useState(false);
  const [loading, setLoading] = useState(true);

  const loadNotifications = async () => {
    setLoading(true);
    try {
      const res = await reportService.listNotifications(filterUnread);
      setItems(res.data);
      setUnreadCount(res.unreadCount);
    } catch (err) {
      showToast(getErrorMessage(err, 'Failed to load notifications.'), 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadNotifications();
  }, [filterUnread]);

  const markRead = async (id: number) => {
    try {
      await reportService.markNotificationRead(id);
      await loadNotifications();
    } catch (err) {
      showToast(getErrorMessage(err, 'Failed to update notification.'), 'error');
    }
  };

  const markAll = async () => {
    try {
      await reportService.markAllNotificationsRead();
      showToast('All notifications marked as read.', 'success');
      await loadNotifications();
    } catch (err) {
      showToast(getErrorMessage(err, 'Failed to mark notifications read.'), 'error');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-2xl font-bold tracking-tight">Notification Center</h2>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Automated library alerts for overdue books, low inventory, expiring memberships, and circulation events.
          </p>
        </div>

        <div className="flex items-center gap-3">
          <div className="flex items-center gap-1 p-1 bg-slate-100 dark:bg-slate-800 rounded-lg">
            <button
              type="button"
              onClick={() => setFilterUnread(false)}
              className={`px-3 py-1.5 text-xs font-medium rounded-md ${
                !filterUnread
                  ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              All Alerts
            </button>
            <button
              type="button"
              onClick={() => setFilterUnread(true)}
              className={`px-3 py-1.5 text-xs font-medium rounded-md ${
                filterUnread
                  ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              Unread ({unreadCount})
            </button>
          </div>

          {unreadCount > 0 && (
            <button
              type="button"
              onClick={markAll}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-xs font-medium hover:bg-slate-50 dark:hover:bg-slate-800 whitespace-nowrap"
            >
              <CheckCheck className="h-3.5 w-3.5" />
              <span>Mark All Read</span>
            </button>
          )}
        </div>
      </div>

      {loading ? (
        <TableSkeleton rows={5} cols={3} />
      ) : items.length === 0 ? (
        <EmptyState
          icon={Bell}
          title="No notifications"
          description={
            filterUnread
              ? 'All library alerts have been reviewed.'
              : 'Library alerts will appear here as circulation and inventory events occur.'
          }
        />
      ) : (
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 divide-y divide-slate-100 dark:divide-slate-800">
          {items.map((item) => {
            const isRead = Boolean(item.is_read);
            const meta = TYPE_LABELS[item.notification_type] || {
              label: item.notification_type,
              tone: 'text-slate-600 dark:text-slate-300',
            };
            return (
              <div
                key={item.id}
                className={`p-4 flex items-start justify-between gap-4 ${
                  isRead ? 'opacity-65' : ''
                }`}
              >
                <div className="space-y-1 min-w-0">
                  <div className="flex items-center gap-2 text-xs">
                    <span className={`font-semibold ${meta.tone}`}>{meta.label}</span>
                    <span className="text-slate-300 dark:text-slate-700">·</span>
                    <span className="font-mono text-slate-400">
                      {String(item.created_at).slice(0, 19).replace('T', ' ')}
                    </span>
                    {!isRead && (
                      <>
                        <span className="text-slate-300 dark:text-slate-700">·</span>
                        <span className="font-medium text-blue-600 dark:text-blue-400">Unread</span>
                      </>
                    )}
                  </div>
                  <div className="text-sm font-medium text-slate-900 dark:text-slate-100">
                    {item.title}
                  </div>
                  <p className="text-sm text-slate-600 dark:text-slate-400">{item.message}</p>
                </div>

                {!isRead && (
                  <button
                    type="button"
                    onClick={() => markRead(item.id)}
                    className="inline-flex items-center gap-1 rounded-lg border border-slate-200 dark:border-slate-700 px-2.5 py-1.5 text-xs font-medium hover:bg-slate-50 dark:hover:bg-slate-800 shrink-0 whitespace-nowrap"
                  >
                    <Check className="h-3.5 w-3.5" />
                    <span>Mark Read</span>
                  </button>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
