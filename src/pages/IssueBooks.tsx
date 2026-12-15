import React, { useEffect, useState } from 'react';
import { BookPlus, Search, CheckCircle2, AlertCircle } from 'lucide-react';
import { memberService } from '../services/memberService';
import { bookService } from '../services/bookService';
import { borrowingService } from '../services/borrowingService';
import { reportService } from '../services/reportService';
import { useToast } from '../context/ToastContext';
import { getErrorMessage } from '../services/api';
import type { Book, BorrowTransaction, Member } from '../types';

function addDays(iso: string, days: number) {
  const d = new Date(`${iso}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

export function IssueBooks() {
  const { showToast } = useToast();
  const today = new Date().toISOString().slice(0, 10);

  const [memberSearch, setMemberSearch] = useState('');
  const [members, setMembers] = useState<Member[]>([]);
  const [selectedMember, setSelectedMember] = useState<Member | null>(null);

  const [bookSearch, setBookSearch] = useState('');
  const [books, setBooks] = useState<Book[]>([]);
  const [selectedBook, setSelectedBook] = useState<Book | null>(null);

  const [issueDate, setIssueDate] = useState(today);
  const [dueDate, setDueDate] = useState(addDays(today, 14));
  const [notes, setNotes] = useState('');
  const [maxLimit, setMaxLimit] = useState(5);
  const [submitting, setSubmitting] = useState(false);

  const [activeLoans, setActiveLoans] = useState<BorrowTransaction[]>([]);

  const loadActiveLoans = async () => {
    try {
      const res = await borrowingService.list({ status: 'Active', limit: 15 });
      setActiveLoans(res.data);
    } catch {
      // ignore
    }
  };

  useEffect(() => {
    reportService
      .getSettings()
      .then((s) => {
        setMaxLimit(s.max_borrow_limit);
        setDueDate(addDays(today, s.default_borrow_days || 14));
      })
      .catch(() => {});
    loadActiveLoans();
  }, []);

  useEffect(() => {
    memberService
      .list({ search: memberSearch, limit: 8 })
      .then((res) => setMembers(res.data))
      .catch(() => {});
  }, [memberSearch]);

  useEffect(() => {
    bookService
      .list({ search: bookSearch, limit: 8 })
      .then((res) => setBooks(res.data))
      .catch(() => {});
  }, [bookSearch]);

  const handleIssue = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedMember || !selectedBook) {
      showToast('Select both a member and a book first.', 'error');
      return;
    }
    setSubmitting(true);
    try {
      const res = await borrowingService.issue({
        memberId: selectedMember.id,
        bookId: selectedBook.id,
        issueDate,
        dueDate,
        notes,
      });
      showToast(`Issued ${res.book_title} (${res.transaction_id})`, 'success');
      setSelectedBook(null);
      setNotes('');
      // Refresh lists so available copies & member counts update immediately
      const [mRes, bRes] = await Promise.all([
        memberService.list({ search: memberSearch, limit: 8 }),
        bookService.list({ search: bookSearch, limit: 8 }),
      ]);
      setMembers(mRes.data);
      setBooks(bRes.data);
      const updatedMember = mRes.data.find((m) => m.id === selectedMember.id) || null;
      setSelectedMember(updatedMember);
      loadActiveLoans();
    } catch (err) {
      showToast(getErrorMessage(err, 'Unable to issue book.'), 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const memberEligible =
    selectedMember &&
    selectedMember.membership_status === 'Active' &&
    Number(selectedMember.active_borrowings || 0) < maxLimit &&
    selectedMember.membership_expiry >= issueDate;

  const bookAvailable = selectedBook && selectedBook.available_copies > 0;

  return (
    <div className="space-y-6">
      <div>
        <h2 className="font-display text-2xl font-bold tracking-tight">Issue Books</h2>
        <p className="text-sm text-slate-500 dark:text-slate-400">
          Assign available books to active members with atomic inventory updates.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Step 1: Select Member */}
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
          <h3 className="text-sm font-semibold">1. Select Registered Member</h3>
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="search"
              value={memberSearch}
              onChange={(e) => setMemberSearch(e.target.value)}
              placeholder="Search member name, ID, phone..."
              className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/70 pl-9 pr-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
            />
          </div>

          <div className="divide-y divide-slate-100 dark:divide-slate-800 max-h-60 overflow-y-auto">
            {members.map((m) => {
              const active = selectedMember?.id === m.id;
              return (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => setSelectedMember(m)}
                  className={`w-full text-left py-2.5 px-2.5 rounded-lg transition-colors text-sm ${
                    active
                      ? 'bg-blue-50 dark:bg-blue-950/40 text-blue-900 dark:text-blue-200'
                      : 'hover:bg-slate-50 dark:hover:bg-slate-800/60'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-medium truncate">{m.full_name}</span>
                    <span className="font-mono text-xs text-slate-400">{m.member_id}</span>
                  </div>
                  <div className="text-xs text-slate-500 dark:text-slate-400 tabular-nums mt-0.5">
                    {m.membership_status} · {Number(m.active_borrowings || 0)}/{maxLimit} borrowed
                  </div>
                </button>
              );
            })}
          </div>

          {selectedMember && (
            <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/40 p-3 text-xs space-y-1">
              <div className="flex items-center justify-between font-medium">
                <span>{selectedMember.full_name}</span>
                {memberEligible ? (
                  <span className="inline-flex items-center gap-1 text-emerald-700 dark:text-emerald-400">
                    <CheckCircle2 className="h-3.5 w-3.5" /> Eligible
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1 text-red-600 dark:text-red-400">
                    <AlertCircle className="h-3.5 w-3.5" /> Restricted
                  </span>
                )}
              </div>
              <div className="text-slate-500 dark:text-slate-400">
                Type: {selectedMember.member_type} · Expiry: {selectedMember.membership_expiry}
              </div>
            </div>
          )}
        </div>

        {/* Step 2: Select Book */}
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
          <h3 className="text-sm font-semibold">2. Select Book</h3>
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="search"
              value={bookSearch}
              onChange={(e) => setBookSearch(e.target.value)}
              placeholder="Search title, author, ISBN, ID..."
              className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/70 pl-9 pr-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
            />
          </div>

          <div className="divide-y divide-slate-100 dark:divide-slate-800 max-h-60 overflow-y-auto">
            {books.map((b) => {
              const active = selectedBook?.id === b.id;
              return (
                <button
                  key={b.id}
                  type="button"
                  onClick={() => setSelectedBook(b)}
                  className={`w-full text-left py-2.5 px-2.5 rounded-lg transition-colors text-sm ${
                    active
                      ? 'bg-blue-50 dark:bg-blue-950/40 text-blue-900 dark:text-blue-200'
                      : 'hover:bg-slate-50 dark:hover:bg-slate-800/60'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-medium truncate">{b.title}</span>
                    <span
                      className={`font-mono text-xs tabular-nums shrink-0 ${
                        b.available_copies > 0
                          ? 'text-emerald-700 dark:text-emerald-400'
                          : 'text-red-600 dark:text-red-400'
                      }`}
                    >
                      {b.available_copies}/{b.total_copies}
                    </span>
                  </div>
                  <div className="text-xs text-slate-500 dark:text-slate-400 truncate mt-0.5">
                    {b.author} · {b.book_id}
                  </div>
                </button>
              );
            })}
          </div>

          {selectedBook && (
            <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/40 p-3 text-xs space-y-1">
              <div className="flex items-center justify-between font-medium">
                <span className="truncate">{selectedBook.title}</span>
                <span
                  className={
                    bookAvailable
                      ? 'text-emerald-700 dark:text-emerald-400'
                      : 'text-red-600 dark:text-red-400'
                  }
                >
                  {bookAvailable
                    ? `${selectedBook.available_copies} available`
                    : 'Unavailable'}
                </span>
              </div>
              <div className="text-slate-500 dark:text-slate-400">
                ISBN {selectedBook.isbn} · Shelf {selectedBook.shelf_number || '—'}
              </div>
            </div>
          )}
        </div>

        {/* Step 3: Issue Dates & Confirm */}
        <form
          onSubmit={handleIssue}
          className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4 flex flex-col justify-between"
        >
          <div className="space-y-4">
            <h3 className="text-sm font-semibold">3. Circulation Dates & Confirmation</h3>

            <div>
              <label className="block text-xs font-medium mb-1">Issue Date *</label>
              <input
                type="date"
                required
                value={issueDate}
                onChange={(e) => setIssueDate(e.target.value)}
                className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-transparent px-3 py-2 text-sm font-mono"
              />
            </div>

            <div>
              <label className="block text-xs font-medium mb-1">Expected Return Date *</label>
              <input
                type="date"
                required
                value={dueDate}
                onChange={(e) => setDueDate(e.target.value)}
                className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-transparent px-3 py-2 text-sm font-mono"
              />
            </div>

            <div>
              <label className="block text-xs font-medium mb-1">Notes (optional)</label>
              <textarea
                rows={2}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Condition remarks or special loan notes..."
                className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-transparent px-3 py-2 text-sm"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={submitting || !selectedMember || !selectedBook || !memberEligible || !bookAvailable}
            className="flex w-full items-center justify-center gap-2 rounded-lg bg-slate-900 dark:bg-blue-600 px-4 py-2.5 text-sm font-medium text-white hover:bg-slate-800 dark:hover:bg-blue-700 transition-colors disabled:opacity-45"
          >
            <BookPlus className="h-4 w-4" />
            <span>{submitting ? 'Issuing Book...' : 'Confirm & Issue Book'}</span>
          </button>
        </form>
      </div>

      {/* Currently Borrowed Table */}
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
        <h3 className="text-sm font-semibold mb-3">Currently Active Loans</h3>
        {activeLoans.length === 0 ? (
          <p className="py-8 text-center text-sm text-slate-400">No books are currently checked out.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 text-xs text-slate-500">
                  <th className="py-2 pr-4">Transaction ID</th>
                  <th className="py-2 pr-4">Member</th>
                  <th className="py-2 pr-4">Book</th>
                  <th className="py-2 pr-4">Issued</th>
                  <th className="py-2 pr-4">Due</th>
                  <th className="py-2 text-right">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {activeLoans.map((t) => (
                  <tr key={t.id}>
                    <td className="py-2.5 pr-4 font-mono text-xs">{t.transaction_id}</td>
                    <td className="py-2.5 pr-4">{t.member_name}</td>
                    <td className="py-2.5 pr-4 font-medium">{t.book_title}</td>
                    <td className="py-2.5 pr-4 font-mono text-xs">{t.issue_date}</td>
                    <td className="py-2.5 pr-4 font-mono text-xs">{t.due_date}</td>
                    <td className="py-2.5 text-right text-xs font-medium">
                      <span
                        className={
                          t.status === 'Overdue'
                            ? 'text-red-600 dark:text-red-400'
                            : 'text-blue-600 dark:text-blue-400'
                        }
                      >
                        {t.status}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
