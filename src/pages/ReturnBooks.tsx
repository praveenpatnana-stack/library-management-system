import React, { useEffect, useState } from 'react';
import { BookCheck, Search, X } from 'lucide-react';
import { borrowingService } from '../services/borrowingService';
import { reportService } from '../services/reportService';
import { useToast } from '../context/ToastContext';
import { getErrorMessage } from '../services/api';
import type { BorrowTransaction } from '../types';
import { EmptyState } from '../components/common/EmptyState';
import { TableSkeleton } from '../components/common/TableSkeleton';

function calcOverdueDays(dueDate: string, returnDate: string): number {
  const r = new Date(`${returnDate}T00:00:00Z`).getTime();
  const d = new Date(`${dueDate}T00:00:00Z`).getTime();
  return Math.max(0, Math.floor((r - d) / 86400000));
}

export function ReturnBooks() {
  const { showToast } = useToast();
  const today = new Date().toISOString().slice(0, 10);

  const [search, setSearch] = useState('');
  const [activeLoans, setActiveLoans] = useState<BorrowTransaction[]>([]);
  const [recentReturns, setRecentReturns] = useState<BorrowTransaction[]>([]);
  const [finePerDay, setFinePerDay] = useState(10);
  const [loading, setLoading] = useState(true);

  const [selectedTxn, setSelectedTxn] = useState<BorrowTransaction | null>(null);
  const [returnDate, setReturnDate] = useState(today);
  const [notes, setNotes] = useState('');
  const [processing, setProcessing] = useState(false);

  const loadData = async () => {
    setLoading(true);
    try {
      const [activeRes, retRes, settings] = await Promise.all([
        borrowingService.list({ status: 'Active', search, limit: 30 }),
        borrowingService.list({ status: 'Returned', search, limit: 10 }),
        reportService.getSettings(),
      ]);
      setActiveLoans(activeRes.data);
      setRecentReturns(retRes.data);
      setFinePerDay(settings.fine_per_day);
    } catch (err) {
      showToast(getErrorMessage(err, 'Failed to load return queue.'), 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, [search]);

  const handleReturn = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedTxn) return;
    setProcessing(true);
    try {
      const res = await borrowingService.returnBook({
        transactionId: selectedTxn.id,
        returnDate,
        notes,
      });
      if (res.onTime) {
        showToast(`"${res.book_title}" returned on time.`, 'success');
      } else {
        showToast(
          `Returned ${res.overdueDays} day(s) late. Fine assessed: ₹${res.generatedFine.toFixed(2)}.`,
          'info'
        );
      }
      setSelectedTxn(null);
      setNotes('');
      await loadData();
    } catch (err) {
      showToast(getErrorMessage(err, 'Failed to process return.'), 'error');
    } finally {
      setProcessing(false);
    }
  };

  const previewOverdueDays = selectedTxn ? calcOverdueDays(selectedTxn.due_date, returnDate) : 0;
  const previewFine = Number((previewOverdueDays * finePerDay).toFixed(2));

  return (
    <div className="space-y-6">
      <div>
        <h2 className="font-display text-2xl font-bold tracking-tight">Return Books</h2>
        <p className="text-sm text-slate-500 dark:text-slate-400">
          Process book check-ins, compute overdue days, and assess overdue fines automatically.
        </p>
      </div>

      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
        <div className="relative max-w-md">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search transaction ID, member name/ID, or book title..."
            className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/70 pl-9 pr-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
          />
        </div>
      </div>

      {loading ? (
        <TableSkeleton rows={5} cols={6} />
      ) : activeLoans.length === 0 ? (
        <EmptyState
          icon={BookCheck}
          title="No pending returns match your search"
          description="All matching loans have already been returned."
        />
      ) : (
        <div className="overflow-hidden rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 text-xs text-slate-500 bg-slate-50/60 dark:bg-slate-800/40">
                  <th className="py-3 px-4 font-medium">Transaction ID</th>
                  <th className="py-3 px-4 font-medium">Member</th>
                  <th className="py-3 px-4 font-medium">Book Title</th>
                  <th className="py-3 px-4 font-medium">Issue Date</th>
                  <th className="py-3 px-4 font-medium">Due Date</th>
                  <th className="py-3 px-4 font-medium">Status</th>
                  <th className="py-3 px-4 text-right font-medium">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {activeLoans.map((txn) => {
                  const lateDays = calcOverdueDays(txn.due_date, today);
                  return (
                    <tr key={txn.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                      <td className="py-3 px-4 font-mono text-xs">{txn.transaction_id}</td>
                      <td className="py-3 px-4">
                        <div className="font-medium">{txn.member_name}</div>
                        <div className="font-mono text-xs text-slate-400">{txn.member_code}</div>
                      </td>
                      <td className="py-3 px-4">
                        <div className="font-medium">{txn.book_title}</div>
                        <div className="font-mono text-xs text-slate-400">{txn.book_code}</div>
                      </td>
                      <td className="py-3 px-4 font-mono text-xs">{txn.issue_date}</td>
                      <td className="py-3 px-4 font-mono text-xs">{txn.due_date}</td>
                      <td className="py-3 px-4 text-xs font-medium">
                        {lateDays > 0 ? (
                          <span className="text-red-600 dark:text-red-400 tabular-nums">
                            Overdue ({lateDays}d)
                          </span>
                        ) : (
                          <span className="text-blue-600 dark:text-blue-400">On Schedule</span>
                        )}
                      </td>
                      <td className="py-3 px-4 text-right">
                        <button
                          type="button"
                          onClick={() => {
                            setSelectedTxn(txn);
                            setReturnDate(today);
                          }}
                          className="rounded-lg bg-slate-900 dark:bg-blue-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-slate-800 dark:hover:bg-blue-700 whitespace-nowrap"
                        >
                          Process Return
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Recently Returned Section */}
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
        <h3 className="text-sm font-semibold mb-3">Recently Returned Books</h3>
        {recentReturns.length === 0 ? (
          <p className="py-6 text-center text-sm text-slate-400">No returns recorded yet.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 text-xs text-slate-500">
                  <th className="py-2 pr-4">Txn ID</th>
                  <th className="py-2 pr-4">Member</th>
                  <th className="py-2 pr-4">Book</th>
                  <th className="py-2 pr-4">Due Date</th>
                  <th className="py-2 pr-4">Return Date</th>
                  <th className="py-2 text-right">Timing</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {recentReturns.map((r) => {
                  const late = r.return_date
                    ? calcOverdueDays(r.due_date, r.return_date)
                    : 0;
                  return (
                    <tr key={r.id}>
                      <td className="py-2.5 pr-4 font-mono text-xs">{r.transaction_id}</td>
                      <td className="py-2.5 pr-4">{r.member_name}</td>
                      <td className="py-2.5 pr-4 font-medium">{r.book_title}</td>
                      <td className="py-2.5 pr-4 font-mono text-xs">{r.due_date}</td>
                      <td className="py-2.5 pr-4 font-mono text-xs">{r.return_date}</td>
                      <td className="py-2.5 text-right text-xs font-medium">
                        {late > 0 ? (
                          <span className="text-amber-600 dark:text-amber-400 tabular-nums">
                            Late ({late}d)
                          </span>
                        ) : (
                          <span className="text-emerald-600 dark:text-emerald-400">On Time</span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Return Modal */}
      {selectedTxn && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-md rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 shadow-xl space-y-4">
            <div className="flex items-start justify-between">
              <div>
                <div className="font-mono text-xs text-slate-500">
                  {selectedTxn.transaction_id}
                </div>
                <h3 className="font-display text-lg font-bold mt-0.5">Confirm Book Return</h3>
              </div>
              <button
                type="button"
                onClick={() => setSelectedTxn(null)}
                className="text-slate-400 hover:text-slate-600"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/40 p-3.5 text-sm space-y-1">
              <div className="font-medium">{selectedTxn.book_title}</div>
              <div className="text-xs text-slate-500 dark:text-slate-400">
                Borrowed by {selectedTxn.member_name} · Due {selectedTxn.due_date}
              </div>
            </div>

            <form onSubmit={handleReturn} className="space-y-4">
              <div>
                <label className="block text-xs font-medium mb-1">Actual Return Date</label>
                <input
                  type="date"
                  required
                  value={returnDate}
                  onChange={(e) => setReturnDate(e.target.value)}
                  className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-transparent px-3 py-2 text-sm font-mono"
                />
              </div>

              <div className="rounded-lg border border-slate-200 dark:border-slate-800 p-3 text-xs space-y-1">
                <div className="flex justify-between">
                  <span className="text-slate-500">Return Timing</span>
                  <span
                    className={`font-semibold ${
                      previewOverdueDays > 0
                        ? 'text-red-600 dark:text-red-400'
                        : 'text-emerald-600 dark:text-emerald-400'
                    }`}
                  >
                    {previewOverdueDays > 0
                      ? `${previewOverdueDays} day(s) overdue`
                      : 'On time'}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Calculated Fine (@ ₹{finePerDay.toFixed(2)}/day)</span>
                  <span className="font-mono font-semibold tabular-nums">
                    ₹{previewFine.toFixed(2)}
                  </span>
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium mb-1">Return Notes</label>
                <input
                  type="text"
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Book condition on return..."
                  className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-transparent px-3 py-2 text-sm"
                />
              </div>

              <div className="flex justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setSelectedTxn(null)}
                  className="rounded-lg border border-slate-200 dark:border-slate-700 px-4 py-2 text-sm"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={processing}
                  className="rounded-lg bg-slate-900 dark:bg-blue-600 px-4 py-2 text-sm font-medium text-white"
                >
                  {processing ? 'Processing...' : 'Complete Return'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
