import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  BookOpen,
  Copy,
  BookCheck,
  ArrowUpRight,
  Users,
  UserCheck,
  AlertCircle,
  IndianRupee,
  Plus,
  Database,
} from 'lucide-react';
import { reportService } from '../services/reportService';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { getErrorMessage } from '../services/api';
import type { DashboardStats } from '../types';

interface RecentActivities {
  recentBooks: Array<{
    id: number;
    book_id: string;
    title: string;
    author: string;
    category: string;
    total_copies: number;
    available_copies: number;
  }>;
  recentMembers: Array<{
    id: number;
    member_id: string;
    full_name: string;
    member_type: string;
    membership_status: string;
    registration_date: string;
  }>;
  recentTransactions: Array<{
    id: number;
    transaction_id: string;
    issue_date: string;
    due_date: string;
    status: string;
    member_name: string;
    book_title: string;
  }>;
  recentReturns: Array<{
    id: number;
    transaction_id: string;
    due_date: string;
    return_date: string;
    member_name: string;
    book_title: string;
  }>;
  overdueAlerts: Array<{
    id: number;
    transaction_id: string;
    due_date: string;
    overdue_days: number;
    member_pk: number;
    member_name: string;
    book_title: string;
  }>;
  upcomingReturns: Array<{
    id: number;
    transaction_id: string;
    due_date: string;
    days_left: number;
    member_name: string;
    book_title: string;
  }>;
}

export function Dashboard() {
  const { user } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();

  const [stats, setStats] = useState<DashboardStats | null>(null);
  const [recent, setRecent] = useState<RecentActivities | null>(null);
  const [loading, setLoading] = useState(true);
  const [seeding, setSeeding] = useState(false);

  const loadDashboard = async () => {
    setLoading(true);
    try {
      const [s, r] = await Promise.all([
        reportService.getDashboardStats(),
        reportService.getRecentActivities(),
      ]);
      setStats(s);
      setRecent(r);
    } catch (err) {
      showToast(getErrorMessage(err, 'Failed to load dashboard data.'), 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadDashboard();
  }, []);

  const handleSeedSample = async () => {
    setSeeding(true);
    try {
      await reportService.initializeSampleCatalog();
      showToast('Starter library catalog and members saved to TiDB.', 'success');
      await loadDashboard();
    } catch (err) {
      showToast(getErrorMessage(err, 'Unable to initialize starter catalog.'), 'error');
    } finally {
      setSeeding(false);
    }
  };

  if (loading) {
    return (
      <div className="space-y-6">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {Array.from({ length: 8 }).map((_, i) => (
            <div
              key={i}
              className="h-28 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 animate-pulse"
            />
          ))}
        </div>
      </div>
    );
  }

  const statCards = [
    { label: 'Total Books', value: stats?.totalBooks ?? 0, icon: BookOpen, tone: 'text-slate-900 dark:text-slate-100' },
    { label: 'Total Book Copies', value: stats?.totalCopies ?? 0, icon: Copy, tone: 'text-slate-900 dark:text-slate-100' },
    { label: 'Available Copies', value: stats?.availableCopies ?? 0, icon: BookCheck, tone: 'text-emerald-700 dark:text-emerald-400' },
    { label: 'Borrowed Books', value: stats?.borrowedBooks ?? 0, icon: ArrowUpRight, tone: 'text-blue-700 dark:text-blue-400' },
    { label: 'Registered Members', value: stats?.registeredMembers ?? 0, icon: Users, tone: 'text-slate-900 dark:text-slate-100' },
    { label: 'Active Members', value: stats?.activeMembers ?? 0, icon: UserCheck, tone: 'text-emerald-700 dark:text-emerald-400' },
    { label: 'Overdue Books', value: stats?.overdueBooks ?? 0, icon: AlertCircle, tone: 'text-red-700 dark:text-red-400' },
    {
      label: 'Outstanding Fines',
      value: `₹${(stats?.outstandingFines ?? 0).toFixed(2)}`,
      icon: IndianRupee,
      tone: 'text-amber-700 dark:text-amber-400',
    },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-2xl font-bold tracking-tight">Library Overview</h2>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Live circulation, catalog inventory, and ledger metrics from TiDB Cloud.
          </p>
        </div>

        <div className="flex items-center gap-3">
          {user?.role === 'Super Admin' && stats?.totalBooks === 0 && (
            <button
              type="button"
              onClick={handleSeedSample}
              disabled={seeding}
              className="inline-flex items-center gap-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3.5 py-2 text-sm font-medium hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0"
            >
              <Database className="h-4 w-4" />
              <span>{seeding ? 'Populating TiDB...' : 'Load Starter Catalog'}</span>
            </button>
          )}
          <Link
            to="/issue-books"
            className="inline-flex items-center gap-2 rounded-lg bg-slate-900 dark:bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-slate-800 dark:hover:bg-blue-700 transition-colors whitespace-nowrap shrink-0"
          >
            <Plus className="h-4 w-4" />
            <span>Issue Book</span>
          </Link>
        </div>
      </div>

      {/* 8 KPI Metrics */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {statCards.map((card) => {
          const Icon = card.icon;
          return (
            <div
              key={card.label}
              className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5"
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
                  {card.label}
                </span>
                <Icon className="h-4 w-4 text-slate-400" />
              </div>
              <div className={`mt-3 font-mono text-2xl font-semibold tabular-nums ${card.tone}`}>
                {card.value}
              </div>
            </div>
          );
        })}
      </div>



      {/* Overdue & Upcoming Alerts */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-sm font-semibold text-red-700 dark:text-red-400">
              Overdue Book Alerts
            </h3>
            <Link
              to="/return-books"
              className="text-xs font-medium text-blue-600 dark:text-blue-400 hover:underline"
            >
              Process Returns
            </Link>
          </div>
          {recent?.overdueAlerts && recent.overdueAlerts.length > 0 ? (
            <div className="divide-y divide-slate-100 dark:divide-slate-800">
              {recent.overdueAlerts.map((item) => (
                <div key={item.id} className="py-2.5 flex items-center justify-between gap-3 text-sm">
                  <div className="min-w-0">
                    <div className="font-medium truncate">{item.book_title}</div>
                    <div className="text-xs text-slate-500 dark:text-slate-400">
                      <button
                        type="button"
                        onClick={() => navigate(`/members/${item.member_pk}`)}
                        className="hover:underline"
                      >
                        {item.member_name}
                      </button>{' '}
                      · Due {item.due_date}
                    </div>
                  </div>
                  <span className="font-mono text-xs font-semibold text-red-600 dark:text-red-400 tabular-nums shrink-0">
                    {item.overdue_days}d late
                  </span>
                </div>
              ))}
            </div>
          ) : (
            <p className="py-8 text-center text-sm text-slate-400">No overdue books right now.</p>
          )}
        </div>

        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-sm font-semibold">Upcoming Return Dates</h3>
            <Link
              to="/borrowing-history"
              className="text-xs font-medium text-blue-600 dark:text-blue-400 hover:underline"
            >
              View All
            </Link>
          </div>
          {recent?.upcomingReturns && recent.upcomingReturns.length > 0 ? (
            <div className="divide-y divide-slate-100 dark:divide-slate-800">
              {recent.upcomingReturns.map((item) => (
                <div key={item.id} className="py-2.5 flex items-center justify-between gap-3 text-sm">
                  <div className="min-w-0">
                    <div className="font-medium truncate">{item.book_title}</div>
                    <div className="text-xs text-slate-500 dark:text-slate-400">
                      {item.member_name} · {item.transaction_id}
                    </div>
                  </div>
                  <span className="font-mono text-xs text-amber-700 dark:text-amber-400 tabular-nums shrink-0">
                    {item.days_left === 0 ? 'Due today' : `In ${item.days_left}d`}
                  </span>
                </div>
              ))}
            </div>
          ) : (
            <p className="py-8 text-center text-sm text-slate-400">
              No returns scheduled in the next 5 days.
            </p>
          )}
        </div>
      </div>

      {/* Recent Activity Grid: Books, Members, Transactions, Returns & Admin Logs */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
          <div className="flex items-center justify-between mb-3">
            <h3 className="text-sm font-semibold">Recently Added Books</h3>
            <Link to="/books" className="text-xs text-blue-600 dark:text-blue-400 hover:underline">
              All Books
            </Link>
          </div>
          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {recent?.recentBooks.length ? (
              recent.recentBooks.map((b) => (
                <div key={b.id} className="py-2.5 text-sm">
                  <div className="font-medium truncate">{b.title}</div>
                  <div className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                    {b.author} · {b.available_copies}/{b.total_copies} avail
                  </div>
                </div>
              ))
            ) : (
              <p className="py-6 text-center text-xs text-slate-400">No books added yet.</p>
            )}
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
          <div className="flex items-center justify-between mb-3">
            <h3 className="text-sm font-semibold">Recently Registered Members</h3>
            <Link to="/members" className="text-xs text-blue-600 dark:text-blue-400 hover:underline">
              All Members
            </Link>
          </div>
          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {recent?.recentMembers.length ? (
              recent.recentMembers.map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => navigate(`/members/${m.id}`)}
                  className="block w-full text-left py-2.5 text-sm hover:bg-slate-50 dark:hover:bg-slate-800/50 rounded px-1"
                >
                  <div className="font-medium truncate">{m.full_name}</div>
                  <div className="text-xs text-slate-500 dark:text-slate-400">
                    {m.member_type} · {m.membership_status} · {m.registration_date}
                  </div>
                </button>
              ))
            ) : (
              <p className="py-6 text-center text-xs text-slate-400">No members registered yet.</p>
            )}
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
          <div className="flex items-center justify-between mb-3">
            <h3 className="text-sm font-semibold">Recent Borrowing & Returns</h3>
            <Link
              to="/borrowing-history"
              className="text-xs text-blue-600 dark:text-blue-400 hover:underline"
            >
              Ledger
            </Link>
          </div>
          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {recent?.recentTransactions.length ? (
              recent.recentTransactions.map((t) => (
                <div key={t.id} className="py-2.5 text-sm">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-medium truncate">{t.book_title}</span>
                    <span
                      className={`text-xs font-medium shrink-0 ${
                        t.status === 'Overdue'
                          ? 'text-red-600 dark:text-red-400'
                          : t.status === 'Returned'
                          ? 'text-emerald-600 dark:text-emerald-400'
                          : 'text-blue-600 dark:text-blue-400'
                      }`}
                    >
                      {t.status}
                    </span>
                  </div>
                  <div className="text-xs text-slate-500 dark:text-slate-400 truncate">
                    {t.member_name} · {t.transaction_id}
                  </div>
                </div>
              ))
            ) : (
              <p className="py-6 text-center text-xs text-slate-400">No circulation activity yet.</p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
