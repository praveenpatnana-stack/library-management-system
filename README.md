# LibVault — Smart Library Management System

> **Your Books. Your Knowledge. One Vault.**

LibVault is a full-stack web portal built to help libraries manage books, members, daily book checkouts and returns, overdue fines (in `₹` INR), and printable/downloadable reports from one central place. Everything is stored reliably in **TiDB Cloud** (a MySQL-compatible cloud database) and protected with role-based staff login.

---

## What You Can Do in LibVault

### 1. Library Overview Dashboard
- See live counts at a glance: **Total Books**, **Total Copies**, **Available Copies**, **Borrowed Books**, **Registered Members**, **Active Members**, **Overdue Books**, and **Outstanding Fines (`₹`)**.
- Spot **Overdue Book Alerts** and **Upcoming Return Dates** immediately.
- View **Recently Added Books**, **Recently Registered Members**, and **Recent Borrowing & Returns**.
- On a fresh database, Super Admins can click **Load Starter Catalog** to populate sample Indian literature/heritage books, members, and sample transactions.

### 2. Book Catalog Management
- Add, edit, and remove books (with automatic `BK-...` IDs, ISBN, publisher, edition, category, language, publication year, shelf/rack number, description, and optional cover image upload).
- Track total copies vs. available copies automatically as books are borrowed and returned.
- Search by title, author, ISBN, or Book ID, filter by category/availability, and sort results.
- View each book's individual circulation history. Books with copies currently checked out cannot be deleted until returned.

### 3. Member Registry
- Register library members (`Student`, `Faculty`, `Staff`, or `General Member`) with automatic `MEM-...` IDs, contact details, registration date, and membership expiry date.
- Activate, deactivate, or suspend memberships.
- Open any member's profile to see currently borrowed books, overdue count, full borrowing history, and fine records.

### 4. Issue & Return Books
- **Issue Books**: Pick an active member and an available book, set issue/due dates, and check out the book. LibVault automatically blocks checkout if the member is inactive/suspended, membership is expired, the book has 0 available copies, or the member has reached the maximum borrowing limit.
- **Return Books**: Check in borrowed books, automatically restore available copies, calculate overdue days, and assess overdue fines in `₹` (`Fine = Overdue Days × Rate/Day`, defaulting to `₹10.00/day`).
- **Borrowing History**: Search and filter the permanent circulation ledger by status, member, book, or date range.

### 5. Fine Management (`₹` INR)
- Track total assessed fines, collected payments, unpaid balances, and waived amounts in Indian Rupees (`₹`).
- Record full or partial fine payments with counter remarks, or waive fines with documented reasons.

### 6. Reports, Notifications & Settings
- **10 Live Reports**: Complete Inventory, Available Books, Borrowed Books, Overdue Books, Members & History, Most Borrowed, Category Inventory, Monthly Statistics, Fine Collection, and Outstanding Fines — each exportable to **PDF**, **Excel (`.xlsx`)**, or **Print**.
- **Notifications**: Automatic alerts for overdue books, memberships expiring soon, and assessed fines.
- **Settings**: Configure library name/contact details, default borrow duration, max borrow limit, fine per overdue day (`₹`), default book categories, password updates, and staff accounts.

---

## Staff Roles & Permissions

LibVault uses role-based access control enforced on both the frontend and backend API:

| Role | What They Can Do |
| :--- | :--- |
| **Super Admin** | Full access: manage staff accounts, change library settings, load starter catalog, run reports, and manage all books, members, loans, and fines. |
| **Librarian** | Manage books, register/update members, issue & return books, collect/waive fines, and view/export reports. |
| **Assistant Librarian** | View catalog/members/fines, issue & return books, and check borrowing history and notifications. |

---

## Technology Stack

- **Frontend**: React 19, TypeScript, Vite, Tailwind CSS v4, React Router, Axios, Lucide Icons, jsPDF (`jspdf` + `jspdf-autotable`), and a dependency-free Excel (`.xlsx`) exporter
- **Backend**: Node.js, Express.js, TypeScript (`tsx`)
- **Database**: TiDB Cloud (MySQL-compatible, connected via `mysql2` connection pool over TLS)
- **Security & Validation**: `bcryptjs` password hashing, JWT Bearer authentication, `zod` request validation, `helmet`, CORS, and auth rate limiting

---

## Project Structure

```text
├── server.ts                  # Main server entry point (Express API + Vite frontend)
├── index.html                 # HTML entry page
├── .env.example               # Template for required environment variables
├── backend/
│   ├── database/
│   │   ├── schema.sql         # Reference SQL table definitions for TiDB/MySQL
│   │   └── seed.sql           # Default settings SQL template
│   └── src/
│       ├── config/database.ts # TiDB Cloud TLS pool & automatic schema initializer
│       ├── controllers/       # Route handlers (auth, books, members, loans, fines, reports, settings)
│       ├── middleware/        # JWT auth, role authorization, error handling
│       ├── routes/apiRoutes.ts# All /api/* REST endpoints
│       ├── services/          # Audit logging, notifications, settings helpers
│       └── validators/        # Zod input validation schemas
└── src/
    ├── App.tsx                # Application routes & role guards
    ├── context/               # Auth, Toast, and Theme (light mode) contexts
    ├── components/            # Layout (Sidebar, Header) & reusable UI components
    ├── pages/                 # Dashboard, Books, Members, Issue/Return, Fines, Reports, Settings
    ├── services/              # Axios API client & domain service modules
    └── utils/                 # PDF & Excel export utilities
```

---

## Getting Started (Step-by-Step)

### Step 1: Set Up TiDB Cloud Database
1. Create a free **TiDB Cloud Serverless** cluster at [tidbcloud.com](https://tidbcloud.com).
2. Click **Connect** on your cluster to copy your `Host`, `Port` (`4000`), `User`, and `Password`.
3. Create a database named `libvault` in the TiDB Cloud SQL Editor (tables and default settings are created automatically on first connection).

### Step 2: Configure Environment Variables
Create a `.env` file in the project root (based on `.env.example`):

```env
TIDB_HOST=gateway01.us-west-2.prod.aws.tidbcloud.com
TIDB_PORT=4000
TIDB_USER=your_tidb_user.root
TIDB_PASSWORD=your_tidb_password
TIDB_DATABASE=libvault
CLIENT_URL=http://localhost:3000
```

> **Note:** On first boot, the backend connects to TiDB Cloud over TLS (`TLSv1.2+`) and automatically creates all required tables (`books`, `members`, `borrow_transactions`, `fines`, `admins`, `activity_logs`, `settings`, `notifications`) if they do not exist yet.

### Step 3: Install Dependencies & Run
```bash
npm install
npm run dev      # Starts the full-stack app (Express API + Vite) at http://localhost:3000
```

Other helpful commands:
```bash
npm run lint     # Run TypeScript type checks (tsc --noEmit)
npm run build    # Build the frontend for production into dist/
npm start        # Run the production server
```

### Step 4: Create Your First Admin Account
1. Open the app in your browser (at `http://localhost:3000`).
2. When TiDB Cloud is connected and no admin accounts exist yet, the login screen automatically switches to **First-Run Setup**.
3. Enter your **Full Name**, **Username**, **Email**, and **Password** (minimum 8 characters) to create the initial **Super Admin** account.
4. After signing in, you can optionally click **Load Starter Catalog** on the Dashboard to explore LibVault with sample books, members, and loans.

---

## API Endpoints Overview

All API routes are served under `/api` and require a valid JWT Bearer token (except `/api/health`, `/api/auth/setup`, and `/api/auth/login`):

- **System & Auth**: `GET /api/health`, `POST /api/auth/setup`, `POST /api/auth/login`, `POST /api/auth/logout`, `GET /api/auth/me`, `POST /api/auth/change-password`
- **Staff Accounts (Super Admin)**: `GET /api/admins`, `POST /api/admins`, `PUT /api/admins/:id`
- **Books**: `GET /api/books`, `GET /api/books/:id`, `POST /api/books`, `PUT /api/books/:id`, `DELETE /api/books/:id`, `POST /api/upload`
- **Members**: `GET /api/members`, `GET /api/members/:id`, `POST /api/members`, `PUT /api/members/:id`, `DELETE /api/members/:id`
- **Circulation**: `GET /api/transactions`, `GET /api/transactions/:id`, `GET /api/transactions/member/:memberId`, `POST /api/transactions/issue`, `POST /api/transactions/return`
- **Fines**: `GET /api/fines`, `GET /api/fines/:id`, `POST /api/fines`, `PUT /api/fines/:id`
- **Dashboard & Reports**: `GET /api/dashboard/stats`, `GET /api/dashboard/recent-activities`, `GET /api/reports/books|borrowed|overdue|members|fines`
- **Settings, Search & Alerts**: `GET /api/settings`, `PUT /api/settings`, `POST /api/settings/sample-data`, `GET /api/search`, `GET /api/notifications`, `PUT /api/notifications/:id/read`, `PUT /api/notifications/read-all`
