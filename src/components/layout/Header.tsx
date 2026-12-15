import { useEffect, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { Bell, Menu, Search, BookOpen, Users, History } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { reportService } from '../../services/reportService';

interface HeaderProps {
  onOpenMobile: () => void;
}

const ROUTE_TITLES: Record<string, string> = {
  '/': 'Dashboard',
  '/books': 'Book Catalog',
  '/books/add': 'Add Book',
  '/members': 'Library Members',
  '/members/add': 'Register Member',
  '/issue-books': 'Issue Books',
  '/return-books': 'Return Books',
  '/borrowing-history': 'Borrowing History',
  '/fines': 'Fine Management',
  '/reports': 'Reports & Analytics',
  '/notifications': 'Notifications',
  '/settings': 'Settings',
};

export function Header({ onOpenMobile }: HeaderProps) {
  const { user } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const [query, setQuery] = useState('');
  const [results, setResults] = useState<{
    books: Array<{ id: number; book_id: string; title: string; author: string }>;
    members: Array<{ id: number; member_id: string; full_name: string; member_type: string }>;
    transactions: Array<{ id: number; transaction_id: string; book_title: string; member_name: string }>;
  } | null>(null);
  const [searchOpen, setSearchOpen] = useState(false);
  const [unreadCount, setUnreadCount] = useState(0);
  const searchWrapRef = useRef<HTMLDivElement>(null);

  const pageTitle =
    ROUTE_TITLES[location.pathname] ||
    (location.pathname.startsWith('/books/edit/')
      ? 'Edit Book'
      : location.pathname.startsWith('/members/')
      ? 'Member Profile'
      : 'LibVault');

  useEffect(() => {
    reportService
      .listNotifications(true)
      .then((res) => setUnreadCount(res.unreadCount))
      .catch(() => {});
  }, [location.pathname]);

  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (searchWrapRef.current && !searchWrapRef.current.contains(e.target as Node)) {
        setSearchOpen(false);
      }
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, []);

  useEffect(() => {
    if (query.trim().length < 2) {
      setResults(null);
      return;
    }
    const timer = setTimeout(() => {
      reportService
        .globalSearch(query.trim())
        .then((data) => {
          setResults(data);
          setSearchOpen(true);
        })
        .catch(() => {});
    }, 220);
    return () => clearTimeout(timer);
  }, [query]);

  return (
    <header className="sticky top-0 z-30 flex h-16 items-center justify-between gap-4 border-b border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 px-4 sm:px-6 no-print">
      <div className="flex items-center gap-3 min-w-0">
        <button
          type="button"
          onClick={onOpenMobile}
          className="lg:hidden rounded-lg p-2 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
          aria-label="Open navigation menu"
        >
          <Menu className="h-5 w-5" />
        </button>
        <div className="flex items-center gap-2 text-sm min-w-0">
          <span className="hidden sm:inline text-slate-400 dark:text-slate-500">LibVault</span>
          <span className="hidden sm:inline text-slate-300 dark:text-slate-700">/</span>
          <h1 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100 truncate">
            {pageTitle}
          </h1>
        </div>
      </div>

      <div ref={searchWrapRef} className="relative flex-1 max-w-md hidden md:block">
        <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
        <input
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          onFocus={() => results && setSearchOpen(true)}
          placeholder="Search books, members, or transaction IDs..."
          className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/70 pl-9 pr-3 py-1.5 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:border-blue-500 focus:bg-white dark:focus:bg-slate-900 focus:outline-none"
        />

        {searchOpen && results && (
          <div className="absolute left-0 right-0 top-full mt-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 shadow-xl overflow-hidden z-50">
            {results.books.length === 0 &&
            results.members.length === 0 &&
            results.transactions.length === 0 ? (
              <p className="px-4 py-3 text-sm text-slate-500 dark:text-slate-400">
                No matching records found.
              </p>
            ) : (
              <div className="max-h-80 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800">
                {results.books.length > 0 && (
                  <div className="p-2">
                    <div className="px-2 py-1 text-xs font-medium text-slate-400">Books</div>
                    {results.books.map((b) => (
                      <button
                        key={b.id}
                        type="button"
                        onClick={() => {
                          setSearchOpen(false);
                          setQuery('');
                          navigate(`/books?search=${encodeURIComponent(b.book_id)}`);
                        }}
                        className="flex w-full items-center gap-2.5 rounded-lg px-2 py-1.5 text-left text-sm hover:bg-slate-100 dark:hover:bg-slate-800"
                      >
                        <BookOpen className="h-4 w-4 text-slate-400 shrink-0" />
                        <span className="truncate font-medium text-slate-800 dark:text-slate-100">
                          {b.title}
                        </span>
                        <span className="ml-auto font-mono text-xs text-slate-400 shrink-0">
                          {b.book_id}
                        </span>
                      </button>
                    ))}
                  </div>
                )}

                {results.members.length > 0 && (
                  <div className="p-2">
                    <div className="px-2 py-1 text-xs font-medium text-slate-400">Members</div>
                    {results.members.map((m) => (
                      <button
                        key={m.id}
                        type="button"
                        onClick={() => {
                          setSearchOpen(false);
                          setQuery('');
                          navigate(`/members/${m.id}`);
                        }}
                        className="flex w-full items-center gap-2.5 rounded-lg px-2 py-1.5 text-left text-sm hover:bg-slate-100 dark:hover:bg-slate-800"
                      >
                        <Users className="h-4 w-4 text-slate-400 shrink-0" />
                        <span className="truncate font-medium text-slate-800 dark:text-slate-100">
                          {m.full_name}
                        </span>
                        <span className="ml-auto font-mono text-xs text-slate-400 shrink-0">
                          {m.member_id}
                        </span>
                      </button>
                    ))}
                  </div>
                )}

                {results.transactions.length > 0 && (
                  <div className="p-2">
                    <div className="px-2 py-1 text-xs font-medium text-slate-400">Transactions</div>
                    {results.transactions.map((t) => (
                      <button
                        key={t.id}
                        type="button"
                        onClick={() => {
                          setSearchOpen(false);
                          setQuery('');
                          navigate(`/borrowing-history?search=${encodeURIComponent(t.transaction_id)}`);
                        }}
                        className="flex w-full items-center gap-2.5 rounded-lg px-2 py-1.5 text-left text-sm hover:bg-slate-100 dark:hover:bg-slate-800"
                      >
                        <History className="h-4 w-4 text-slate-400 shrink-0" />
                        <span className="truncate text-slate-800 dark:text-slate-100">
                          {t.book_title} · {t.member_name}
                        </span>
                        <span className="ml-auto font-mono text-xs text-slate-400 shrink-0">
                          {t.transaction_id}
                        </span>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
        )}
      </div>

      <div className="flex items-center gap-2 sm:gap-3 shrink-0">
        <button
          type="button"
          onClick={() => navigate('/notifications')}
          className="relative rounded-lg p-2 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
          aria-label="View notifications"
        >
          <Bell className="h-4 w-4" />
          {unreadCount > 0 && (
            <span className="absolute -top-0.5 -right-0.5 min-w-4 h-4 px-1 rounded-full bg-red-600 text-[10px] font-semibold text-white flex items-center justify-center tabular-nums">
              {unreadCount > 99 ? '99+' : unreadCount}
            </span>
          )}
        </button>

        <button
          type="button"
          onClick={() => navigate('/settings')}
          className="flex items-center gap-2 rounded-lg border border-slate-200 px-3 py-1.5 hover:bg-slate-50 transition-colors"
        >
          <div className="flex items-center gap-1.5 text-xs whitespace-nowrap">
            <span className="font-medium text-slate-800">
              {user?.fullName}
            </span>
            <span className="text-slate-300">·</span>
            <span className="text-slate-500">{user?.role}</span>
          </div>
        </button>
      </div>
    </header>
  );
}
