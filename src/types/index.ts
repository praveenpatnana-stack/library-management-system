export type AdminRole = 'Super Admin' | 'Librarian' | 'Assistant Librarian';

export interface AuthUser {
  id: number;
  username: string;
  email: string;
  fullName: string;
  role: AdminRole;
}

export interface SystemStatus {
  configured: boolean;
  connected: boolean;
  missingVars: string[];
  database: string;
  schemaReady: boolean;
  adminCount: number;
  needsInitialSetup: boolean;
  error: string | null;
}

export interface Book {
  id: number;
  book_id: string;
  title: string;
  author: string;
  isbn: string;
  publisher: string;
  edition: string;
  category: string;
  publication_year: number;
  language: string;
  total_copies: number;
  available_copies: number;
  shelf_number: string;
  cover_image: string | null;
  description: string | null;
  created_at: string;
  updated_at: string;
}

export interface Member {
  id: number;
  member_id: string;
  full_name: string;
  profile_image: string | null;
  email: string;
  phone: string;
  address: string;
  member_type: 'Student' | 'Faculty' | 'Staff' | 'General Member';
  registration_date: string;
  membership_expiry: string;
  membership_status: 'Active' | 'Inactive' | 'Suspended';
  active_borrowings?: number;
  overdue_count?: number;
  unpaid_fines?: number;
  created_at: string;
  updated_at: string;
}

export interface BorrowTransaction {
  id: number;
  transaction_id: string;
  member_id: number;
  book_id: number;
  member_code?: string;
  member_name?: string;
  member_email?: string;
  member_phone?: string;
  member_type?: string;
  book_code?: string;
  book_title?: string;
  book_author?: string;
  book_category?: string;
  isbn?: string;
  shelf_number?: string;
  issue_date: string;
  due_date: string;
  return_date: string | null;
  status: 'Borrowed' | 'Returned' | 'Overdue';
  notes: string | null;
  fine_amount?: number;
  paid_amount?: number;
  created_at: string;
}

export interface FineRecord {
  id: number;
  transaction_id: number;
  member_id: number;
  txn_code?: string;
  member_code?: string;
  member_name?: string;
  member_email?: string;
  book_title?: string;
  book_code?: string;
  issue_date?: string;
  due_date?: string;
  return_date?: string | null;
  fine_amount: number;
  paid_amount: number;
  remaining_amount?: number;
  payment_status: 'Unpaid' | 'Partially Paid' | 'Paid' | 'Waived';
  payment_date: string | null;
  remarks: string | null;
  created_at: string;
}

export interface DashboardStats {
  totalBooks: number;
  totalCopies: number;
  availableCopies: number;
  borrowedBooks: number;
  registeredMembers: number;
  activeMembers: number;
  overdueBooks: number;
  outstandingFines: number;
}

export interface DashboardCharts {
  monthlyCirculation: Array<{ month: string; issued: number; returned: number }>;
  popularCategories: Array<{ category: string; borrow_count: number; book_count: number }>;
  mostBorrowedBooks: Array<{
    id: number;
    book_code: string;
    title: string;
    author: string;
    category: string;
    borrow_count: number;
  }>;
  memberRegistrations: Array<{ month: string; count: number }>;
}

export interface NotificationItem {
  id: number;
  title: string;
  message: string;
  notification_type: string;
  is_read: boolean | number;
  created_at: string;
}

export interface LibrarySettings {
  library_name: string;
  library_address: string;
  library_email: string;
  library_phone: string;
  max_borrow_limit: number;
  default_borrow_days: number;
  fine_per_day: number;
  membership_duration_days: number;
  default_categories: string;
  default_theme: 'light' | 'dark';
}

export interface AdminAccount {
  id: number;
  username: string;
  email: string;
  full_name: string;
  role: AdminRole;
  status: 'Active' | 'Inactive';
  created_at: string;
}

export interface PaginationMeta {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}
