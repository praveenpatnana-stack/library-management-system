import React, { useEffect, useState } from 'react';
import { Receipt, Search, X } from 'lucide-react';
import { borrowingService } from '../services/borrowingService';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { getErrorMessage } from '../services/api';
import type { FineRecord } from '../types';
import { EmptyState } from '../components/common/EmptyState';
import { TableSkeleton } from '../components/common/TableSkeleton';

export function Fines() {
  const { user } = useAuth();
  const { showToast } = useToast();

  const canManageFines = user?.role === 'Super Admin' || user?.role === 'Librarian';

  const [fines, setFines] = useState<FineRecord[]>([]);
  const [summary, setSummary] = useState({
    total_fines: 0,
    total_collected: 0,
    total_outstanding: 0,
    total_waived: 0,
  });
  const [status, setStatus] = useState('');
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);

  const [modalFine, setModalFine] = useState<FineRecord | null>(null);
  const [modalAction, setModalAction] = useState<'pay' | 'waive'>('pay');
  const [amount, setAmount] = useState('');
  const [remarks, setRemarks] = useState('');
  const [saving, setSaving] = useState(false);

  const loadFines = async () => {
    setLoading(true);
    try {
      const res = await borrowingService.listFines({ status, search });
      setFines(res.data);
      setSummary(res.summary);
    } catch (err) {
      showToast(getErrorMessage(err, 'Failed to load fines.'), 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadFines();
  }, [status, search]);

  const openModal = (fine: FineRecord, action: 'pay' | 'waive') => {
    setModalFine(fine);
    setModalAction(action);
    const remaining = Number(fine.fine_amount) - Number(fine.paid_amount);
    setAmount(remaining.toFixed(2));
    setRemarks(action === 'pay' ? 'Counter fine payment' : '');
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!modalFine) return;
    setSaving(true);
    try {
      await borrowingService.updateFine(modalFine.id, {
        action: modalAction,
        amount: modalAction === 'pay' ? Number(amount) : undefined,
        remarks,
      });
      showToast(
        modalAction === 'pay' ? 'Fine payment recorded.' : 'Fine waived successfully.',
        'success'
      );
      setModalFine(null);
      await loadFines();
    } catch (err) {
      showToast(getErrorMessage(err, 'Failed to update fine.'), 'error');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h2 className="font-display text-2xl font-bold tracking-tight">Fine Management</h2>
        <p className="text-sm text-slate-500 dark:text-slate-400">
          Track overdue fine balances, record partial or full payments, and document waivers.
        </p>
      </div>

      {/* Summary Row */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
          <div className="text-xs text-slate-500">Total Assessed</div>
          <div className="mt-2 font-mono text-xl font-semibold tabular-nums">
            ₹{Number(summary.total_fines || 0).toFixed(2)}
          </div>
        </div>
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
          <div className="text-xs text-slate-500">Collected Payments</div>
          <div className="mt-2 font-mono text-xl font-semibold tabular-nums text-emerald-700 dark:text-emerald-400">
            ₹{Number(summary.total_collected || 0).toFixed(2)}
          </div>
        </div>
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
          <div className="text-xs text-slate-500">Unpaid Balance</div>
          <div className="mt-2 font-mono text-xl font-semibold tabular-nums text-red-600 dark:text-red-400">
            ₹{Number(summary.total_outstanding || 0).toFixed(2)}
          </div>
        </div>
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
          <div className="text-xs text-slate-500">Waived Total</div>
          <div className="mt-2 font-mono text-xl font-semibold tabular-nums text-slate-600 dark:text-slate-300">
            ₹{Number(summary.total_waived || 0).toFixed(2)}
          </div>
        </div>
      </div>

      {/* Filters */}
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div className="sm:col-span-2 relative">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search member name, member ID, book title, transaction ID..."
            className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/70 pl-9 pr-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
          />
        </div>

        <select
          value={status}
          onChange={(e) => setStatus(e.target.value)}
          className="rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/70 px-3 py-2 text-sm"
        >
          <option value="">All Payment Statuses</option>
          <option value="Unpaid">Unpaid</option>
          <option value="Partially Paid">Partially Paid</option>
          <option value="Paid">Paid</option>
          <option value="Waived">Waived</option>
        </select>
      </div>

      {loading ? (
        <TableSkeleton rows={5} cols={7} />
      ) : fines.length === 0 ? (
        <EmptyState
          icon={Receipt}
          title="No fine records found"
          description="Overdue fines generated during book returns will appear here automatically."
        />
      ) : (
        <div className="overflow-hidden rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 text-xs text-slate-500 bg-slate-50/60 dark:bg-slate-800/40">
                  <th className="py-3 px-4 font-medium">Transaction</th>
                  <th className="py-3 px-4 font-medium">Member</th>
                  <th className="py-3 px-4 font-medium">Book</th>
                  <th className="py-3 px-4 text-right font-medium">Total Fine</th>
                  <th className="py-3 px-4 text-right font-medium">Paid</th>
                  <th className="py-3 px-4 text-right font-medium">Remaining</th>
                  <th className="py-3 px-4 font-medium">Status</th>
                  <th className="py-3 px-4 font-medium">Remarks</th>
                  {canManageFines && <th className="py-3 px-4 text-right font-medium">Actions</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {fines.map((f) => {
                  const remaining = Number(f.fine_amount) - Number(f.paid_amount);
                  const settled =
                    f.payment_status === 'Paid' || f.payment_status === 'Waived';
                  return (
                    <tr key={f.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                      <td className="py-3 px-4 font-mono text-xs">{f.txn_code}</td>
                      <td className="py-3 px-4">
                        <div className="font-medium">{f.member_name}</div>
                        <div className="font-mono text-xs text-slate-400">{f.member_code}</div>
                      </td>
                      <td className="py-3 px-4 max-w-xs truncate">{f.book_title}</td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums">
                        ₹{Number(f.fine_amount).toFixed(2)}
                      </td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums">
                        ₹{Number(f.paid_amount).toFixed(2)}
                      </td>
                      <td className="py-3 px-4 text-right font-mono font-semibold tabular-nums">
                        ₹{(settled ? 0 : remaining).toFixed(2)}
                      </td>
                      <td className="py-3 px-4 text-xs font-medium whitespace-nowrap">
                        <span
                          className={
                            f.payment_status === 'Paid'
                              ? 'text-emerald-700 dark:text-emerald-400'
                              : f.payment_status === 'Waived'
                              ? 'text-slate-500'
                              : 'text-red-600 dark:text-red-400'
                          }
                        >
                          {f.payment_status}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-xs text-slate-500 max-w-xs truncate">
                        {f.remarks || '—'}
                      </td>
                      {canManageFines && (
                        <td className="py-3 px-4 text-right whitespace-nowrap">
                          {!settled ? (
                            <div className="inline-flex items-center gap-2">
                              <button
                                type="button"
                                onClick={() => openModal(f, 'pay')}
                                className="rounded-lg bg-slate-900 dark:bg-blue-600 px-2.5 py-1 text-xs font-medium text-white hover:bg-slate-800"
                              >
                                Record Payment
                              </button>
                              <button
                                type="button"
                                onClick={() => openModal(f, 'waive')}
                                className="rounded-lg border border-slate-200 dark:border-slate-700 px-2.5 py-1 text-xs font-medium hover:bg-slate-50 dark:hover:bg-slate-800"
                              >
                                Waive
                              </button>
                            </div>
                          ) : (
                            <span className="text-xs text-slate-400">Settled</span>
                          )}
                        </td>
                      )}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {modalFine && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-md rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 shadow-xl space-y-4">
            <div className="flex items-start justify-between">
              <h3 className="font-display text-lg font-bold">
                {modalAction === 'pay' ? 'Record Fine Payment' : 'Waive Overdue Fine'}
              </h3>
              <button
                type="button"
                onClick={() => setModalFine(null)}
                className="text-slate-400 hover:text-slate-600"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/40 p-3 text-xs space-y-1">
              <div className="font-medium text-sm">{modalFine.member_name}</div>
              <div>
                {modalFine.book_title} · {modalFine.txn_code}
              </div>
              <div className="font-mono tabular-nums">
                Remaining Balance: ₹
                {(Number(modalFine.fine_amount) - Number(modalFine.paid_amount)).toFixed(2)}
              </div>
            </div>

            <form onSubmit={handleSubmit} className="space-y-4">
              {modalAction === 'pay' && (
                <div>
                  <label className="block text-xs font-medium mb-1">Payment Amount (₹) *</label>
                  <input
                    type="number"
                    step="0.01"
                    min="0.01"
                    max={(
                      Number(modalFine.fine_amount) - Number(modalFine.paid_amount)
                    ).toFixed(2)}
                    required
                    value={amount}
                    onChange={(e) => setAmount(e.target.value)}
                    className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-transparent px-3 py-2 text-sm font-mono"
                  />
                </div>
              )}

              <div>
                <label className="block text-xs font-medium mb-1">
                  {modalAction === 'pay' ? 'Payment Remarks *' : 'Waiver Reason *'}
                </label>
                <textarea
                  rows={2}
                  required
                  value={remarks}
                  onChange={(e) => setRemarks(e.target.value)}
                  placeholder={
                    modalAction === 'pay'
                      ? 'Receipt number or payment method...'
                      : 'Document reason for waiving this fine...'
                  }
                  className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-transparent px-3 py-2 text-sm"
                />
              </div>

              <div className="flex justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setModalFine(null)}
                  className="rounded-lg border border-slate-200 dark:border-slate-700 px-4 py-2 text-sm"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="rounded-lg bg-slate-900 dark:bg-blue-600 px-4 py-2 text-sm font-medium text-white"
                >
                  {saving
                    ? 'Saving...'
                    : modalAction === 'pay'
                    ? 'Save Payment'
                    : 'Confirm Waiver'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
