import { NavLink } from 'react-router-dom';
import {
  LayoutDashboard,
  BookOpen,
  Users,
  BookPlus,
  BookCheck,
  History,
  Receipt,
  BarChart3,
  Bell,
  Settings,
  LogOut,
  X,
} from 'lucide-react';
import { LibVaultLogo } from '../common/LibVaultLogo';
import { useAuth } from '../../context/AuthContext';

interface SidebarProps {
  mobileOpen: boolean;
  onCloseMobile: () => void;
}

export function Sidebar({ mobileOpen, onCloseMobile }: SidebarProps) {
  const { user, logout } = useAuth();

  const navItems = [
    { to: '/', label: 'Dashboard', icon: LayoutDashboard, end: true },
    { to: '/books', label: 'Books', icon: BookOpen },
    { to: '/members', label: 'Members', icon: Users },
    { to: '/issue-books', label: 'Issue Books', icon: BookPlus },
    { to: '/return-books', label: 'Return Books', icon: BookCheck },
    { to: '/borrowing-history', label: 'Borrowing History', icon: History },
    { to: '/fines', label: 'Fine Management', icon: Receipt },
    ...(user?.role !== 'Assistant Librarian'
      ? [{ to: '/reports', label: 'Reports', icon: BarChart3 }]
      : []),
    { to: '/notifications', label: 'Notifications', icon: Bell },
    { to: '/settings', label: 'Settings', icon: Settings },
  ];

  const handleLogout = async () => {
    await logout();
    onCloseMobile();
  };

  const navContent = (
    <div className="flex h-full flex-col bg-slate-900 text-slate-200 w-64 shrink-0 border-r border-slate-800">
      <div className="flex items-center justify-between px-5 h-16 border-b border-slate-800">
        <div className="flex items-center gap-3">
          <LibVaultLogo size={32} />
          <div>
            <span className="font-display text-lg font-bold tracking-tight text-white whitespace-nowrap">
              LibVault
            </span>
          </div>
        </div>
        <button
          type="button"
          onClick={onCloseMobile}
          className="lg:hidden text-slate-400 hover:text-white p-1"
          aria-label="Close navigation"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-1">
        {navItems.map((item) => {
          const Icon = item.icon;
          return (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              onClick={onCloseMobile}
              className={({ isActive }) =>
                `flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors whitespace-nowrap ${
                  isActive
                    ? 'bg-blue-600/20 text-white'
                    : 'text-slate-300 hover:bg-slate-800/80 hover:text-white'
                }`
              }
            >
              <Icon className="h-4 w-4 shrink-0" />
              <span className="truncate">{item.label}</span>
            </NavLink>
          );
        })}
      </nav>

      <div className="border-t border-slate-800 p-3">
        <button
          type="button"
          onClick={handleLogout}
          className="flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium text-slate-300 hover:bg-slate-800 hover:text-white transition-colors whitespace-nowrap"
        >
          <LogOut className="h-4 w-4 shrink-0" />
          <span>Logout</span>
        </button>
      </div>
    </div>
  );

  return (
    <>
      <aside className="hidden lg:block no-print">{navContent}</aside>

      {mobileOpen && (
        <div className="fixed inset-0 z-40 flex lg:hidden no-print">
          <div
            className="fixed inset-0 bg-slate-950/60"
            onClick={onCloseMobile}
            aria-hidden="true"
          />
          <aside className="relative z-50 flex h-full">{navContent}</aside>
        </div>
      )}
    </>
  );
}
