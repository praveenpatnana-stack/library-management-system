import { useEffect, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { BookOpen, Plus, Search, Eye, Pencil, Trash2, X } from 'lucide-react';
import { bookService } from '../services/bookService';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { getErrorMessage } from '../services/api';
import type { Book, BorrowTransaction, PaginationMeta } from '../types';
import { EmptyState } from '../components/common/EmptyState';
import { TableSkeleton } from '../components/common/TableSkeleton';
import { ConfirmDialog } from '../components/common/ConfirmDialog';

export function Books() {
  const { user } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();

  const canManage = user?.role === 'Super Admin' || user?.role === 'Librarian';

  const [books, setBooks] = useState<Book[]>([]);
  const [pagination, setPagination] = useState<PaginationMeta>({
    page: 1,
    limit: 12,
    total: 0,
    totalPages: 1,
  });
  const [facets, setFacets] = useState<{ categories: string[]; languages: string[]; years: number[] }>({
    categories: [],
    languages: [],
    years: [],
  });

  const [search, setSearch] = useState(searchParams.get('search') || '');
  const [category, setCategory] = useState('');
  const [availability, setAvailability] = useState('');
  const [language, setLanguage] = useState('');
  const [year, setYear] = useState('');
  const [sortBy, setSortBy] = useState('created_at');
  const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>('desc');
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);

  const [selectedBook, setSelectedBook] = useState<(Book & { history: BorrowTransaction[] }) | null>(
    null
  );
  const [deleteTarget, setDeleteTarget] = useState<Book | null>(null);
  const [deleting, setDeleting] = useState(false);

  const fetchBooks = async () => {
    setLoading(true);
    try {
      const res = await bookService.list({
        search,
        category,
        availability,
        language,
        year,
        sortBy,
        sortOrder,
        page,
        limit: 12,
      });
      setBooks(res.data);
      setPagination(res.pagination);
      setFacets(res.facets);
    } catch (err) {
      showToast(getErrorMessage(err, 'Failed to load books.'), 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchBooks();
  }, [search, category, availability, language, year, sortBy, sortOrder, page]);

  const openDetails = async (id: number) => {
    try {
      const detail = await bookService.getById(id);
      setSelectedBook(detail);
    } catch (err) {
      showToast(getErrorMessage(err, 'Failed to load book details.'), 'error');
    }
  };

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await bookService.remove(deleteTarget.id);
      showToast(`Removed "${deleteTarget.title}" from active catalog.`, 'success');
      setDeleteTarget(null);
      fetchBooks();
    } catch (err) {
      showToast(getErrorMessage(err, 'Unable to delete book.'), 'error');
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-2xl font-bold tracking-tight">Book Catalog</h2>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Manage titles, editions, copy counts, shelf locations, and circulation history.
          </p>
        </div>

        {canManage && (
          <Link
            to="/books/add"
            className="inline-flex items-center gap-2 rounded-lg bg-slate-900 dark:bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-slate-800 dark:hover:bg-blue-700 transition-colors whitespace-nowrap shrink-0"
          >
            <Plus className="h-4 w-4" />
            <span>Add New Book</span>
          </Link>
        )}
      </div>

      {/* Filters Bar */}
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3">
        <div className="lg:col-span-2 relative">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="search"
            value={search}
            onChange={(e) => {
              setPage(1);
              setSearch(e.target.value);
            }}
            placeholder="Title, author, ISBN, publisher, ID..."
            className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/70 pl-9 pr-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
          />
        </div>

        <select
          value={category}
          onChange={(e) => {
            setPage(1);
            setCategory(e.target.value);
          }}
          className="rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/70 px-3 py-2 text-sm"
        >
          <option value="">All Categories</option>
          {facets.categories.map((c) => (
            <option key={c} value={c}>
              {c}
            </option>
          ))}
        </select>

        <select
          value={availability}
          onChange={(e) => {
            setPage(1);
            setAvailability(e.target.value);
          }}
          className="rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/70 px-3 py-2 text-sm"
        >
          <option value="">All Availability</option>
          <option value="available">Available Now</option>
          <option value="low">Low Stock (1-2)</option>
          <option value="unavailable">Checked Out (0)</option>
        </select>

        <select
          value={language}
          onChange={(e) => {
            setPage(1);
            setLanguage(e.target.value);
          }}
          className="rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/70 px-3 py-2 text-sm"
        >
          <option value="">All Languages</option>
          {facets.languages.map((l) => (
            <option key={l} value={l}>
              {l}
            </option>
          ))}
        </select>

        <select
          value={`${sortBy}:${sortOrder}`}
          onChange={(e) => {
            const [col, ord] = e.target.value.split(':');
            setSortBy(col);
            setSortOrder(ord as 'asc' | 'desc');
          }}
          className="rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/70 px-3 py-2 text-sm"
        >
          <option value="created_at:desc">Newest Added</option>
          <option value="title:asc">Title (A-Z)</option>
          <option value="author:asc">Author (A-Z)</option>
          <option value="publication_year:desc">Year (Newest)</option>
          <option value="available_copies:desc">Most Available</option>
        </select>
      </div>

      {loading ? (
        <TableSkeleton rows={6} cols={6} />
      ) : books.length === 0 ? (
        <EmptyState
          icon={BookOpen}
          title="No matching books found"
          description="Try clearing active filters or add a new book to the LibVault catalog."
          actionLabel={canManage ? 'Add First Book' : undefined}
          onAction={canManage ? () => navigate('/books/add') : undefined}
        />
      ) : (
        <div className="overflow-hidden rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 text-xs text-slate-500 dark:text-slate-400 bg-slate-50/60 dark:bg-slate-800/40">
                  <th className="py-3 px-4 font-medium">Book ID</th>
                  <th className="py-3 px-4 font-medium">Title & Author</th>
                  <th className="py-3 px-4 font-medium">ISBN</th>
                  <th className="py-3 px-4 font-medium">Category</th>
                  <th className="py-3 px-4 font-medium">Shelf</th>
                  <th className="py-3 px-4 font-medium text-right">Copies (Avail / Total)</th>
                  <th className="py-3 px-4 font-medium text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {books.map((book) => (
                  <tr
                    key={book.id}
                    className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40 transition-colors"
                  >
                    <td className="py-3 px-4 font-mono text-xs text-slate-600 dark:text-slate-300 whitespace-nowrap">
                      {book.book_id}
                    </td>
                    <td className="py-3 px-4 max-w-xs">
                      <div className="font-medium text-slate-900 dark:text-slate-100 truncate">
                        {book.title}
                      </div>
                      <div className="text-xs text-slate-500 dark:text-slate-400 truncate">
                        {book.author} · {book.publication_year}
                      </div>
                    </td>
                    <td className="py-3 px-4 font-mono text-xs text-slate-600 dark:text-slate-300 whitespace-nowrap">
                      {book.isbn}
                    </td>
                    <td className="py-3 px-4 text-slate-600 dark:text-slate-300 whitespace-nowrap">
                      {book.category}
                    </td>
                    <td className="py-3 px-4 font-mono text-xs text-slate-500 dark:text-slate-400 whitespace-nowrap">
                      {book.shelf_number || '—'}
                    </td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums whitespace-nowrap">
                      <span
                        className={
                          book.available_copies === 0
                            ? 'text-red-600 dark:text-red-400 font-semibold'
                            : book.available_copies <= 2
                            ? 'text-amber-600 dark:text-amber-400 font-semibold'
                            : 'text-emerald-700 dark:text-emerald-400 font-semibold'
                        }
                      >
                        {book.available_copies}
                      </span>
                      <span className="text-slate-400"> / {book.total_copies}</span>
                    </td>
                    <td className="py-3 px-4 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => openDetails(book.id)}
                          className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-900 dark:hover:text-white"
                          title="View Details"
                        >
                          <Eye className="h-4 w-4" />
                        </button>
                        {canManage && (
                          <>
                            <button
                              type="button"
                              onClick={() => navigate(`/books/edit/${book.id}`)}
                              className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-blue-600"
                              title="Edit Book"
                            >
                              <Pencil className="h-4 w-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => setDeleteTarget(book)}
                              className="p-1.5 rounded-lg text-slate-500 hover:bg-red-50 dark:hover:bg-red-950/40 hover:text-red-600"
                              title="Delete Book"
                            >
                              <Trash2 className="h-4 w-4" />
                            </button>
                          </>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Pagination */}
          <div className="flex items-center justify-between border-t border-slate-200 dark:border-slate-800 px-4 py-3 text-xs text-slate-500 dark:text-slate-400">
            <span className="tabular-nums">
              Showing page {pagination.page} of {pagination.totalPages} ({pagination.total} total)
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={page <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                className="rounded-lg border border-slate-200 dark:border-slate-700 px-3 py-1.5 disabled:opacity-40 hover:bg-slate-50 dark:hover:bg-slate-800"
              >
                Previous
              </button>
              <button
                type="button"
                disabled={page >= pagination.totalPages}
                onClick={() => setPage((p) => p + 1)}
                className="rounded-lg border border-slate-200 dark:border-slate-700 px-3 py-1.5 disabled:opacity-40 hover:bg-slate-50 dark:hover:bg-slate-800"
              >
                Next
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Book Details Modal */}
      {selectedBook && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-2xl max-h-[90vh] overflow-y-auto rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 shadow-xl space-y-5">
            <div className="flex items-start justify-between gap-4">
              <div className="flex items-start gap-4">
                <div className="h-28 w-20 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-100 dark:bg-slate-800 overflow-hidden shrink-0 flex items-center justify-center">
                  {selectedBook.cover_image ? (
                    <img
                      src={selectedBook.cover_image}
                      alt={selectedBook.title}
                      referrerPolicy="no-referrer"
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    <BookOpen className="h-6 w-6 text-slate-400" />
                  )}
                </div>
                <div>
                  <div className="font-mono text-xs text-slate-500">{selectedBook.book_id}</div>
                  <h3 className="font-display text-xl font-bold mt-0.5">{selectedBook.title}</h3>
                  <p className="text-sm text-slate-600 dark:text-slate-300">
                    {selectedBook.author} · {selectedBook.publisher || 'Independent'} (
                    {selectedBook.publication_year})
                  </p>
                  <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                    {selectedBook.category} · {selectedBook.edition} · {selectedBook.language} · Shelf{' '}
                    {selectedBook.shelf_number || 'Unassigned'}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setSelectedBook(null)}
                className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {selectedBook.description && (
              <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                {selectedBook.description}
              </p>
            )}

            <div className="grid grid-cols-3 gap-4 border-y border-slate-200 dark:border-slate-800 py-3 text-sm">
              <div>
                <span className="text-xs text-slate-500">ISBN</span>
                <div className="font-mono font-medium">{selectedBook.isbn}</div>
              </div>
              <div>
                <span className="text-xs text-slate-500">Available Copies</span>
                <div className="font-mono font-semibold tabular-nums">
                  {selectedBook.available_copies} / {selectedBook.total_copies}
                </div>
              </div>
              <div>
                <span className="text-xs text-slate-500">Date Added</span>
                <div className="font-mono text-xs mt-0.5">
                  {String(selectedBook.created_at).slice(0, 10)}
                </div>
              </div>
            </div>

            <div>
              <h4 className="text-sm font-semibold mb-2">Borrowing History</h4>
              {selectedBook.history.length === 0 ? (
                <p className="text-xs text-slate-400 py-4">
                  This book has not been borrowed yet.
                </p>
              ) : (
                <div className="divide-y divide-slate-100 dark:divide-slate-800 max-h-56 overflow-y-auto">
                  {selectedBook.history.map((h) => (
                    <div key={h.id} className="py-2 flex items-center justify-between text-xs">
                      <div>
                        <span className="font-medium text-slate-800 dark:text-slate-100">
                          {h.member_name}
                        </span>{' '}
                        <span className="text-slate-400">({h.transaction_id})</span>
                      </div>
                      <div className="font-mono tabular-nums text-slate-500">
                        {h.issue_date} → {h.return_date || `Due ${h.due_date}`} · {h.status}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Remove Book from Catalog"
        description={`Are you sure you want to remove "${deleteTarget?.title}" (${deleteTarget?.book_id})? Historical circulation logs will be preserved, and deletion is blocked if copies are currently borrowed.`}
        confirmLabel="Remove Book"
        danger
        loading={deleting}
        onConfirm={confirmDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
