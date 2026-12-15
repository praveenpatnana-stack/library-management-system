import React from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext';
import { ThemeProvider } from './context/ThemeContext';
import { ToastProvider } from './context/ToastContext';
import { AppLayout } from './components/layout/AppLayout';
import { Login } from './pages/Login';
import { Dashboard } from './pages/Dashboard';
import { Books } from './pages/Books';
import { AddBook } from './pages/AddBook';
import { EditBook } from './pages/EditBook';
import { Members } from './pages/Members';
import { AddMember } from './pages/AddMember';
import { MemberProfile } from './pages/MemberProfile';
import { IssueBooks } from './pages/IssueBooks';
import { ReturnBooks } from './pages/ReturnBooks';
import { BorrowingHistory } from './pages/BorrowingHistory';
import { Fines } from './pages/Fines';
import { Reports } from './pages/Reports';
import { Notifications } from './pages/Notifications';
import { Settings } from './pages/Settings';
import type { AdminRole } from './types';

function ProtectedRoute({ children }: { children: React.ReactNode }) {
  const { user } = useAuth();
  if (!user) {
    return <Navigate to="/login" replace />;
  }
  return <>{children}</>;
}

function RoleRoute({
  allowed,
  children,
}: {
  allowed: AdminRole[];
  children: React.ReactNode;
}) {
  const { user } = useAuth();
  if (!user) return <Navigate to="/login" replace />;
  if (!allowed.includes(user.role)) return <Navigate to="/" replace />;
  return <>{children}</>;
}

function AppRoutes() {
  const { user } = useAuth();

  return (
    <Routes>
      <Route path="/login" element={user ? <Navigate to="/" replace /> : <Login />} />

      <Route
        path="/"
        element={
          <ProtectedRoute>
            <AppLayout />
          </ProtectedRoute>
        }
      >
        <Route index element={<Dashboard />} />
        <Route path="books" element={<Books />} />
        <Route
          path="books/add"
          element={
            <RoleRoute allowed={['Super Admin', 'Librarian']}>
              <AddBook />
            </RoleRoute>
          }
        />
        <Route
          path="books/edit/:id"
          element={
            <RoleRoute allowed={['Super Admin', 'Librarian']}>
              <EditBook />
            </RoleRoute>
          }
        />
        <Route path="members" element={<Members />} />
        <Route
          path="members/add"
          element={
            <RoleRoute allowed={['Super Admin', 'Librarian']}>
              <AddMember />
            </RoleRoute>
          }
        />
        <Route path="members/:id" element={<MemberProfile />} />
        <Route path="issue-books" element={<IssueBooks />} />
        <Route path="return-books" element={<ReturnBooks />} />
        <Route path="borrowing-history" element={<BorrowingHistory />} />
        <Route path="fines" element={<Fines />} />
        <Route
          path="reports"
          element={
            <RoleRoute allowed={['Super Admin', 'Librarian']}>
              <Reports />
            </RoleRoute>
          }
        />
        <Route path="notifications" element={<Notifications />} />
        <Route path="settings" element={<Settings />} />
      </Route>

      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}

export default function App() {
  return (
    <ThemeProvider>
      <ToastProvider>
        <AuthProvider>
          <BrowserRouter>
            <AppRoutes />
          </BrowserRouter>
        </AuthProvider>
      </ToastProvider>
    </ThemeProvider>
  );
}
