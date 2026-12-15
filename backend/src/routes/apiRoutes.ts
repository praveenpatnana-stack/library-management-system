import { Router } from 'express';
import rateLimit from 'express-rate-limit';
import {
  authenticate,
  authorize,
  requireDbConfigured,
} from '../middleware/authMiddleware.ts';
import {
  changePassword,
  createAdmin,
  getMe,
  getSystemStatus,
  listAdmins,
  login,
  logout,
  setupInitialAdmin,
  updateAdmin,
} from '../controllers/authController.ts';
import {
  createBook,
  deleteBook,
  getBookById,
  listBooks,
  updateBook,
} from '../controllers/bookController.ts';
import {
  createMember,
  deleteMember,
  getMemberById,
  listMembers,
  updateMember,
} from '../controllers/memberController.ts';
import {
  getTransactionById,
  getTransactionsByMember,
  issueBook,
  listTransactions,
  returnBook,
} from '../controllers/transactionController.ts';
import {
  createFine,
  getFineById,
  listFines,
  updateFine,
} from '../controllers/fineController.ts';
import {
  getDashboardCharts,
  getDashboardStats,
  getRecentActivities,
} from '../controllers/dashboardController.ts';
import {
  getBooksReport,
  getBorrowedReport,
  getFinesReport,
  getMembersReport,
  getOverdueReport,
} from '../controllers/reportController.ts';
import {
  getSettings,
  globalSearch,
  initializeCatalogSample,
  listNotifications,
  markAllNotificationsRead,
  markNotificationRead,
  updateSettings,
  uploadImage,
} from '../controllers/settingsController.ts';

const router = Router();

const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 30,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    success: false,
    code: 'RATE_LIMITED',
    message: 'Too many authentication attempts. Please try again shortly.',
  },
});

// System & TiDB status
router.get('/health', getSystemStatus);

// Authentication
router.post('/auth/setup', authLimiter, requireDbConfigured, setupInitialAdmin);
router.post('/auth/login', authLimiter, requireDbConfigured, login);
router.post('/auth/logout', authenticate, logout);
router.get('/auth/me', authenticate, getMe);
router.post('/auth/change-password', authenticate, changePassword);

// Admin accounts (Super Admin only)
router.get('/admins', authenticate, authorize('Super Admin'), listAdmins);
router.post('/admins', authenticate, authorize('Super Admin'), createAdmin);
router.put('/admins/:id', authenticate, authorize('Super Admin'), updateAdmin);

// Global search & uploads
router.get('/search', authenticate, globalSearch);
router.post('/upload', authenticate, authorize('Super Admin', 'Librarian'), uploadImage);

// Books
router.get('/books', authenticate, listBooks);
router.get('/books/:id', authenticate, getBookById);
router.post('/books', authenticate, authorize('Super Admin', 'Librarian'), createBook);
router.put('/books/:id', authenticate, authorize('Super Admin', 'Librarian'), updateBook);
router.delete('/books/:id', authenticate, authorize('Super Admin', 'Librarian'), deleteBook);

// Members
router.get('/members', authenticate, listMembers);
router.get('/members/:id', authenticate, getMemberById);
router.post('/members', authenticate, authorize('Super Admin', 'Librarian'), createMember);
router.put('/members/:id', authenticate, authorize('Super Admin', 'Librarian'), updateMember);
router.delete('/members/:id', authenticate, authorize('Super Admin', 'Librarian'), deleteMember);

// Transactions (Issue & Return)
router.get('/transactions', authenticate, listTransactions);
router.get('/transactions/member/:memberId', authenticate, getTransactionsByMember);
router.get('/transactions/:id', authenticate, getTransactionById);
router.post('/transactions/issue', authenticate, issueBook);
router.post('/transactions/return', authenticate, returnBook);

// Fines
router.get('/fines', authenticate, listFines);
router.get('/fines/:id', authenticate, getFineById);
router.post('/fines', authenticate, authorize('Super Admin', 'Librarian'), createFine);
router.put('/fines/:id', authenticate, authorize('Super Admin', 'Librarian'), updateFine);

// Dashboard
router.get('/dashboard/stats', authenticate, getDashboardStats);
router.get('/dashboard/charts', authenticate, getDashboardCharts);
router.get('/dashboard/recent-activities', authenticate, getRecentActivities);

// Reports
router.get('/reports/books', authenticate, authorize('Super Admin', 'Librarian'), getBooksReport);
router.get('/reports/borrowed', authenticate, authorize('Super Admin', 'Librarian'), getBorrowedReport);
router.get('/reports/overdue', authenticate, authorize('Super Admin', 'Librarian'), getOverdueReport);
router.get('/reports/members', authenticate, authorize('Super Admin', 'Librarian'), getMembersReport);
router.get('/reports/fines', authenticate, authorize('Super Admin', 'Librarian'), getFinesReport);

// Settings & Notifications
router.get('/settings', authenticate, getSettings);
router.put('/settings', authenticate, authorize('Super Admin'), updateSettings);
router.post('/settings/sample-data', authenticate, authorize('Super Admin'), initializeCatalogSample);

router.get('/notifications', authenticate, listNotifications);
router.put('/notifications/read-all', authenticate, markAllNotificationsRead);
router.put('/notifications/:id/read', authenticate, markNotificationRead);

export default router;
