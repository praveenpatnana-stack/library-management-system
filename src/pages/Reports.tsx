import { useEffect, useState } from 'react';
import { Download, FileSpreadsheet, Printer } from 'lucide-react';
import { reportService } from '../services/reportService';
import { useToast } from '../context/ToastContext';
import { getErrorMessage } from '../services/api';
import { exportToExcel, exportToPdf } from '../utils/exportUtils';
import { TableSkeleton } from '../components/common/TableSkeleton';

type ReportTab =
  | 'inventory'
  | 'available'
  | 'borrowed'
  | 'overdue'
  | 'members'
  | 'mostBorrowed'
  | 'categories'
  | 'monthly'
  | 'finesCollected'
  | 'finesOutstanding';

const REPORT_TABS: Array<{ id: ReportTab; label: string }> = [
  { id: 'inventory', label: 'Complete Inventory' },
  { id: 'available', label: 'Available Books' },
  { id: 'borrowed', label: 'Borrowed Books' },
  { id: 'overdue', label: 'Overdue Books' },
  { id: 'members', label: 'Members & History' },
  { id: 'mostBorrowed', label: 'Most Borrowed' },
  { id: 'categories', label: 'Category Inventory' },
  { id: 'monthly', label: 'Monthly Statistics' },
  { id: 'finesCollected', label: 'Fine Collection' },
  { id: 'finesOutstanding', label: 'Outstanding Fines' },
];

export function Reports() {
  const { showToast } = useToast();

  const [tab, setTab] = useState<ReportTab>('inventory');
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);

  const [headers, setHeaders] = useState<string[]>([]);
  const [rows, setRows] = useState<Array<Array<string | number>>>([]);

  const loadReport = async () => {
    setLoading(true);
    try {
      if (tab === 'inventory' || tab === 'available' || tab === 'categories' || tab === 'mostBorrowed') {
        const data = await reportService.getBooksReport({
          availability: tab === 'available' ? 'available' : '',
          search,
        });
        if (tab === 'categories') {
          setHeaders(['Category', 'Titles', 'Total Copies', 'Available Copies']);
          setRows(
            data.categoryInventory.map((r: Record<string, string | number>) => [
              r.category,
              r.titles,
              r.total_copies,
              r.available_copies,
            ])
          );
        } else if (tab === 'mostBorrowed') {
          setHeaders(['Book ID', 'Title', 'Author', 'Category', 'Total Borrows']);
          setRows(
            data.mostBorrowed.map((r: Record<string, string | number>) => [
              r.book_id,
              r.title,
              r.author,
              r.category,
              r.borrow_count,
            ])
          );
        } else {
          setHeaders([
            'Book ID',
            'Title',
            'Author',
            'ISBN',
            'Category',
            'Year',
            'Available',
            'Total',
            'Shelf',
          ]);
          setRows(
            data.books.map((b: Record<string, string | number>) => [
              b.book_id,
              b.title,
              b.author,
              b.isbn,
              b.category,
              b.publication_year,
              b.available_copies,
              b.total_copies,
              b.shelf_number || '—',
            ])
          );
        }
      } else if (tab === 'borrowed' || tab === 'monthly') {
        const data = await reportService.getBorrowedReport({
          fromDate,
          toDate,
          status: tab === 'borrowed' ? 'Active' : '',
        });
        if (tab === 'monthly') {
          setHeaders(['Month', 'Books Borrowed', 'Books Returned']);
          setRows(
            data.monthlyStats.map((m: Record<string, string | number>) => [
              m.month,
              m.borrowed_count,
              m.returned_count,
            ])
          );
        } else {
          setHeaders([
            'Transaction ID',
            'Member',
            'Book Title',
            'Category',
            'Issue Date',
            'Due Date',
            'Status',
          ]);
          setRows(
            data.transactions.map((t: Record<string, string | number>) => [
              t.transaction_id,
              `${t.member_name} (${t.member_code})`,
              t.book_title,
              t.category,
              t.issue_date,
              t.due_date,
              t.status,
            ])
          );
        }
      } else if (tab === 'overdue') {
        const data = await reportService.getOverdueReport({ search });
        setHeaders([
          'Transaction ID',
          'Member',
          'Phone',
          'Book Title',
          'Issue Date',
          'Due Date',
          'Overdue Days',
        ]);
        setRows(
          data.map((r: Record<string, string | number>) => [
            r.transaction_id,
            `${r.member_name} (${r.member_code})`,
            r.phone,
            r.book_title,
            r.issue_date,
            r.due_date,
            r.overdue_days,
          ])
        );
      } else if (tab === 'members') {
        const data = await reportService.getMembersReport({ fromDate, toDate });
        setHeaders([
          'Member ID',
          'Full Name',
          'Type',
          'Status',
          'Registered',
          'Expiry',
          'Total Borrows',
          'Active',
          'Overdue',
        ]);
        setRows(
          data.map((m: Record<string, string | number>) => [
            m.member_id,
            m.full_name,
            m.member_type,
            m.membership_status,
            m.registration_date,
            m.membership_expiry,
            m.total_borrowed,
            m.active_borrowed,
            m.overdue_borrowed,
          ])
        );
      } else {
        const data = await reportService.getFinesReport({
          status: tab === 'finesCollected' ? 'Paid' : 'Unpaid',
          fromDate,
          toDate,
        });
        setHeaders([
          'Txn ID',
          'Member',
          'Book',
          'Assessed (₹)',
          'Paid (₹)',
          'Remaining (₹)',
          'Status',
          'Date',
        ]);
        setRows(
          data.map((f: Record<string, string | number>) => [
            f.txn_code,
            `${f.member_name} (${f.member_code})`,
            f.book_title,
            Number(f.fine_amount).toFixed(2),
            Number(f.paid_amount).toFixed(2),
            Number(f.remaining_amount).toFixed(2),
            f.payment_status,
            f.assessed_date,
          ])
        );
      }
    } catch (err) {
      showToast(getErrorMessage(err, 'Failed to generate report.'), 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadReport();
  }, [tab, fromDate, toDate, search]);

  const currentTitle = REPORT_TABS.find((t) => t.id === tab)?.label || 'LibVault Report';

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4 no-print">
        <div>
          <h2 className="font-display text-2xl font-bold tracking-tight">Reports & Analytics</h2>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Generate printable, PDF, and Excel reports from live TiDB library records.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => exportToPdf(`libvault-${tab}`, currentTitle, headers, rows)}
            disabled={rows.length === 0}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-xs font-medium hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-40 whitespace-nowrap"
          >
            <Download className="h-3.5 w-3.5" />
            <span>Export PDF</span>
          </button>
          <button
            type="button"
            onClick={() => exportToExcel(`libvault-${tab}`, currentTitle, headers, rows)}
            disabled={rows.length === 0}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-xs font-medium hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-40 whitespace-nowrap"
          >
            <FileSpreadsheet className="h-3.5 w-3.5" />
            <span>Export Excel</span>
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 dark:bg-blue-600 px-3 py-2 text-xs font-medium text-white hover:bg-slate-800 whitespace-nowrap"
          >
            <Printer className="h-3.5 w-3.5" />
            <span>Print</span>
          </button>
        </div>
      </div>

      {/* Report Selector Tabs */}
      <div className="flex flex-wrap gap-1.5 p-1.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 no-print">
        {REPORT_TABS.map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setTab(t.id)}
            className={`px-3 py-1.5 text-xs font-medium rounded-lg transition-colors whitespace-nowrap ${
              tab === t.id
                ? 'bg-slate-900 text-white dark:bg-blue-600'
                : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* Filters */}
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 grid grid-cols-1 sm:grid-cols-3 gap-3 no-print">
        <input
          type="search"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Filter by keyword..."
          className="rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/70 px-3 py-2 text-sm"
        />
        <input
          type="date"
          value={fromDate}
          onChange={(e) => setFromDate(e.target.value)}
          aria-label="From date"
          className="rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/70 px-3 py-2 text-sm font-mono"
        />
        <input
          type="date"
          value={toDate}
          onChange={(e) => setToDate(e.target.value)}
          aria-label="To date"
          className="rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/70 px-3 py-2 text-sm font-mono"
        />
      </div>

      {/* Report Table */}
      {loading ? (
        <TableSkeleton rows={6} cols={5} />
      ) : (
        <div className="overflow-hidden rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
          <div className="border-b border-slate-200 dark:border-slate-800 px-4 py-3 flex items-center justify-between">
            <h3 className="text-sm font-semibold">{currentTitle}</h3>
            <span className="font-mono text-xs text-slate-500 tabular-nums">
              {rows.length} record(s)
            </span>
          </div>
          {rows.length === 0 ? (
            <p className="py-12 text-center text-sm text-slate-400">
              No records available for this report criteria.
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead>
                  <tr className="border-b border-slate-200 dark:border-slate-800 text-xs text-slate-500 bg-slate-50/60 dark:bg-slate-800/40">
                    {headers.map((h) => (
                      <th key={h} className="py-2.5 px-4 font-medium whitespace-nowrap">
                        {h}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {rows.map((row, idx) => (
                    <tr key={idx} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                      {row.map((cell, cIdx) => (
                        <td
                          key={cIdx}
                          className="py-2.5 px-4 text-xs sm:text-sm tabular-nums whitespace-nowrap"
                        >
                          {cell}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
