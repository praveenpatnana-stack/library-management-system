import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { History, Search, Eye, X } from 'lucide-react';
import { borrowingService } from '../services/borrowingService';
import { useToast } from '../context/ToastContext';
import { getErrorMessage } from '../services/api';
import type { BorrowTransaction, FineRecord, PaginationMeta } from '../types';
import { EmptyState } from '../components/common/EmptyState';
import { TableSkeleton } from '../components/common/TableSkeleton';

export function BorrowingHistory() {
  const { showToast } = useToast();
  const [searchParams] = useSearchParams();

  const [transactions, setTransactions] = useState<BorrowTransaction[]>([]);
  const [pagination, setPagination] = useState<PaginationMeta>({
    page: 1,
    limit: 15,
    total: 0,
    totalPages: 1,
  });
  const [search, setSearch] = useState(searchParams.get('search') || '');
  const [status, setStatus] = useState('');
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);

  const [detail, setDetail] = useState<(BorrowTransaction & { fines: FineRecord[] }) | null>(null);

  const loadHistory = async () => {
    setLoading(true);
    try {
      const res = await borrowingService.list({
        search,
        status,
        fromDate,
        toDate,
        page,
        limit: 15,
      });
      setTransactions(res.data);
      setPagination(res.pagination);
    } catch (err) {
      showToast(getErrorMessage(err, 'Failed to load borrowing history.'), 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadHistory();
  }, [search, status, fromDate, toDate, page]);

  const openDetail = async (id: number) => {
    try {
      const data = await borrowingService.getById(id);
      setDetail(data);
    } catch (err) {
      showToast(getErrorMessage(err, 'Failed to load transaction details.'), 'error');
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h2 className="font-display text-2xl font-bold tracking-tight">Borrowing History</h2>
        <p className="text-sm text-slate-500 dark:text-slate-400">
          Permanent circulation ledger across all current and historical book loans.
        </p>
      </div>

      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
        <div className="lg:col-span-2 relative">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="search"
            value={search}
            onChange={(e) => {
              setPage(1);
              setSearch(e.target.value);
            }}
            placeholder="Transaction ID, member, book title..."
            className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/70 pl-9 pr-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
          />
        </div>

        <select
          value={status}
          onChange={(e) => {
            setPage(1);
            setStatus(e.target.value);
          }}
          className="rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/70 px-3 py-2 text-sm"
        >
          <option value="">All Statuses</option>
          <option value="Active">Current Borrowing</option>
          <option value="Borrowed">Borrowed (On Time)</option>
          <option value="Overdue">Overdue</option>
          <option value="Returned">Returned</option>
        </select>

        <input
          type="date"
          value={fromDate}
          onChange={(e) => {
            setPage(1);
            setFromDate(e.target.value);
          }}
          aria-label="Issue date from"
          className="rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/70 px-3 py-2 text-sm font-mono"
        />

        <input
          type="date"
          value={toDate}
          onChange={(e) => {
            setPage(1);
            setToDate(e.target.value);
          }}
          aria-label="Issue date to"
          className="rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/70 px-3 py-2 text-sm font-mono"
        />
      </div>

      {loading ? (
        <TableSkeleton rows={6} cols={7} />
      ) : transactions.length === 0 ? (
        <EmptyState
          icon={History}
          title="No transactions match filters"
          description="Adjust your search criteria or issue a book to start recording circulation history."
        />
      ) : (
        <div className="overflow-hidden rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 text-xs text-slate-500 bg-slate-50/60 dark:bg-slate-800/40">
                  <th className="py-3 px-4 font-medium">Transaction ID</th>
                  <th className="py-3 px-4 font-medium">Member</th>
                  <th className="py-3 px-4 font-medium">Book</th>
                  <th className="py-3 px-4 font-medium">Issue Date</th>
                  <th className="py-3 px-4 font-medium">Due Date</th>
                  <th className="py-3 px-4 font-medium">Return Date</th>
                  <th className="py-3 px-4 font-medium">Status</th>
                  <th className="py-3 px-4 text-right font-medium">Fine</th>
                  <th className="py-3 px-4 text-right font-medium">Details</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {transactions.map((t) => (
                  <tr key={t.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                    <td className="py-3 px-4 font-mono text-xs">{t.transaction_id}</td>
                    <td className="py-3 px-4">{t.member_name}</td>
                    <td className="py-3 px-4 font-medium max-w-xs truncate">{t.book_title}</td>
                    <td className="py-3 px-4 font-mono text-xs">{t.issue_date}</td>
                    <td className="py-3 px-4 font-mono text-xs">{t.due_date}</td>
                    <td className="py-3 px-4 font-mono text-xs">{t.return_date || '—'}</td>
                    <td className="py-3 px-4 text-xs font-medium">
                      <span
                        className={
                          t.status === 'Overdue'
                            ? 'text-red-600 dark:text-red-400'
                            : t.status === 'Returned'
                            ? 'text-emerald-700 dark:text-emerald-400'
                            : 'text-blue-600 dark:text-blue-400'
                        }
                      >
                        {t.status}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-right font-mono text-xs tabular-nums">
                      ₹{Number(t.fine_amount || 0).toFixed(2)}
                    </td>
                    <td className="py-3 px-4 text-right">
                      <button
                        type="button"
                        onClick={() => openDetail(t.id)}
                        className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
                        title="View Transaction Details"
                      >
                        <Eye className="h-4 w-4" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="flex items-center justify-between border-t border-slate-200 dark:border-slate-800 px-4 py-3 text-xs text-slate-500">
            <span className="tabular-nums">
              Page {pagination.page} of {pagination.totalPages} ({pagination.total} records)
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={page <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                className="rounded-lg border border-slate-200 dark:border-slate-700 px-3 py-1.5 disabled:opacity-40"
              >
                Previous
              </button>
              <button
                type="button"
                disabled={page >= pagination.totalPages}
                onClick={() => setPage((p) => p + 1)}
                className="rounded-lg border border-slate-200 dark:border-slate-700 px-3 py-1.5 disabled:opacity-40"
              >
                Next
              </button>
            </div>
          </div>
        </div>
      )}

      {detail && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-lg rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 shadow-xl space-y-4">
            <div className="flex items-start justify-between">
              <div>
                <div className="font-mono text-xs text-slate-500">{detail.transaction_id}</div>
                <h3 className="font-display text-lg font-bold mt-0.5">{detail.book_title}</h3>
              </div>
              <button
                type="button"
                onClick={() => setDetail(null)}
                className="text-slate-400 hover:text-slate-600"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-3 text-sm border-y border-slate-100 dark:border-slate-800 py-3">
              <div>
                <span className="text-xs text-slate-500">Member</span>
                <div className="font-medium">{detail.member_name}</div>
                <div className="font-mono text-xs text-slate-400">{detail.member_code}</div>
              </div>
              <div>
                <span className="text-xs text-slate-500">Book</span>
                <div className="font-medium">{detail.book_author}</div>
                <div className="font-mono text-xs text-slate-400">
                  {detail.book_code} · ISBN {detail.isbn}
                </div>
              </div>
              <div>
                <span className="text-xs text-slate-500">Issued / Due</span>
                <div className="font-mono text-xs mt-0.5">
                  {detail.issue_date} → {detail.due_date}
                </div>
              </div>
              <div>
                <span className="text-xs text-slate-500">Returned / Status</span>
                <div className="font-mono text-xs mt-0.5">
                  {detail.return_date || 'Not returned'} · {detail.status}
                </div>
              </div>
            </div>

            {detail.notes && (
              <div className="text-xs text-slate-600 dark:text-slate-300">
                <span className="font-semibold">Notes:</span> {detail.notes}
              </div>
            )}

            <div>
              <h4 className="text-xs font-semibold text-slate-500 mb-2">Associated Fines</h4>
              {detail.fines.length === 0 ? (
                <p className="text-xs text-slate-400">No fines linked to this transaction.</p>
              ) : (
                <div className="space-y-2">
                  {detail.fines.map((f) => (
                    <div
                      key={f.id}
                      className="rounded-lg border border-slate-200 dark:border-slate-800 p-2.5 text-xs flex justify-between"
                    >
                      <span>{f.remarks || 'Overdue Fine'}</span>
                      <span className="font-mono font-semibold tabular-nums">
                        ₹{Number(f.fine_amount).toFixed(2)} ({f.payment_status})
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
