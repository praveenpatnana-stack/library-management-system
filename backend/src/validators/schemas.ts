import { z } from 'zod';

export const ADMIN_ROLES = ['Super Admin', 'Librarian', 'Assistant Librarian'] as const;
export const MEMBER_TYPES = ['Student', 'Faculty', 'Staff', 'General Member'] as const;
export const MEMBER_STATUSES = ['Active', 'Inactive', 'Suspended'] as const;

const safeImageSchema = z
  .string()
  .trim()
  .max(2000)
  .refine(
    (val) => {
      if (!val) return true;
      if (val.startsWith('/uploads/') || val.startsWith('/src/assets/')) return true;
      try {
        const u = new URL(val);
        return u.protocol === 'https:' || u.protocol === 'http:';
      } catch {
        return false;
      }
    },
    { message: 'Image must be an HTTP/HTTPS URL or valid uploaded asset path.' }
  )
  .optional()
  .or(z.literal(''));

export const setupAdminSchema = z.object({
  username: z.string().trim().min(3).max(60).regex(/^[a-zA-Z0-9_.-]+$/, 'Username can only contain letters, numbers, underscores, dots, and hyphens'),
  email: z.string().trim().email().max(255),
  fullName: z.string().trim().min(2).max(120),
  password: z.string().min(8).max(128),
});

export const loginSchema = z.object({
  identifier: z.string().trim().min(1, 'Username or email is required').max(255),
  password: z.string().min(1, 'Password is required').max(128),
});

export const changePasswordSchema = z.object({
  currentPassword: z.string().min(1),
  newPassword: z.string().min(8).max(128),
});

export const createAdminSchema = z.object({
  username: z.string().trim().min(3).max(60).regex(/^[a-zA-Z0-9_.-]+$/),
  email: z.string().trim().email().max(255),
  fullName: z.string().trim().min(2).max(120),
  password: z.string().min(8).max(128),
  role: z.enum(ADMIN_ROLES),
});

export const updateAdminSchema = z.object({
  fullName: z.string().trim().min(2).max(120).optional(),
  role: z.enum(ADMIN_ROLES).optional(),
  status: z.enum(['Active', 'Inactive']).optional(),
});

export const bookSchema = z.object({
  title: z.string().trim().min(1, 'Book title is required').max(255),
  author: z.string().trim().min(1, 'Author name is required').max(255),
  isbn: z.string().trim().min(3, 'ISBN is required').max(50),
  publisher: z.string().trim().max(255).default(''),
  edition: z.string().trim().max(100).default('1st Edition'),
  category: z.string().trim().min(1, 'Category is required').max(100),
  publicationYear: z.coerce.number().int().min(1400).max(2100),
  language: z.string().trim().min(1).max(100).default('English'),
  totalCopies: z.coerce.number().int().min(1, 'Must have at least 1 copy').max(10000),
  availableCopies: z.coerce.number().int().min(0).max(10000).optional(),
  shelfNumber: z.string().trim().max(100).default(''),
  coverImage: safeImageSchema,
  description: z.string().trim().max(5000).default(''),
});

export const memberSchema = z.object({
  fullName: z.string().trim().min(2, 'Full name is required').max(255),
  profileImage: safeImageSchema,
  email: z.string().trim().email('Valid email is required').max(255),
  phone: z.string().trim().min(5, 'Phone number is required').max(30),
  address: z.string().trim().min(3, 'Address is required').max(1000),
  memberType: z.enum(MEMBER_TYPES),
  registrationDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Use YYYY-MM-DD format'),
  membershipExpiry: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Use YYYY-MM-DD format'),
  membershipStatus: z.enum(MEMBER_STATUSES).default('Active'),
});

export const issueBookSchema = z.object({
  memberId: z.coerce.number().int().positive(),
  bookId: z.coerce.number().int().positive(),
  issueDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Use YYYY-MM-DD format'),
  dueDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Use YYYY-MM-DD format'),
  notes: z.string().trim().max(500).optional().default(''),
});

export const returnBookSchema = z.object({
  transactionId: z.coerce.number().int().positive(),
  returnDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Use YYYY-MM-DD format'),
  notes: z.string().trim().max(500).optional().default(''),
});

export const createFineSchema = z.object({
  transactionId: z.coerce.number().int().positive(),
  memberId: z.coerce.number().int().positive(),
  fineAmount: z.coerce.number().positive().max(100000),
  remarks: z.string().trim().min(2).max(500),
});

export const updateFineSchema = z.object({
  action: z.enum(['pay', 'waive']),
  amount: z.coerce.number().positive().max(100000).optional(),
  remarks: z.string().trim().min(2, 'Remarks or waiver reason is required').max(500),
});

export const updateSettingsSchema = z.object({
  library_name: z.string().trim().min(2).max(120).optional(),
  library_address: z.string().trim().max(255).optional(),
  library_email: z.string().trim().email().max(255).optional(),
  library_phone: z.string().trim().max(50).optional(),
  max_borrow_limit: z.coerce.number().int().min(1).max(50).optional(),
  default_borrow_days: z.coerce.number().int().min(1).max(365).optional(),
  fine_per_day: z.coerce.number().min(0).max(500).optional(),
  membership_duration_days: z.coerce.number().int().min(30).max(3650).optional(),
  default_categories: z.string().trim().min(2).max(1000).optional(),
  default_theme: z.enum(['light', 'dark']).optional(),
});
