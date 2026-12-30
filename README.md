# NoteNest — E-Book & Handwritten Notes Marketplace

> **"Your Knowledge, Just a Click Away."**

A complete, production-ready, responsive full-stack digital marketplace for discovering, buying, selling, and securely downloading **E-Books**, **Handwritten Notes**, academic PDFs, and study materials.

---

## Tech Stack

- **Frontend**: React 18, Vite 6, Tailwind CSS 3, React Router 6, Lucide React Icons, Recharts, Axios
- **Backend**: Python FastAPI, SQLAlchemy 2, Pydantic v2, Argon2id (`argon2-cffi`), PyJWT, Bleach (XSS sanitization), Pillow (image compression), ReportLab (PDF generation & handwritten multi-image-to-PDF combiner)
- **Database**: SQLite out-of-the-box for zero-config local startup; drop-in **PostgreSQL / Supabase** support via `DATABASE_URL`
- **File Storage**: Local segmented Public/Private storage (private paid PDFs are **never** mounted publicly) with env-configurable **Supabase Storage / AWS S3** structure
- **Payments**: **Razorpay** (UPI, Cards, Net Banking) with strict server-side **HMAC-SHA256 signature verification & webhooks**

---

## Key Features Implemented

1. **Modern SaaS Storefront (Purple / White / Light-Blue Theme)**
   - Sticky Navbar with live autocomplete search, Categories dropdown, Cart badge + slide-over Cart Drawer, Login/Register & User Profile menu.
   - Hero section (*"Discover Knowledge. Learn Smarter."*) with custom educational laptop/books/notebook/PDF illustration.
   - All 10 Popular Categories, Featured Products, Best Selling Books, Latest Uploaded Notes, Trending Study Materials, Top Rated E-Books, Why Choose NoteNest, Student Testimonials, Newsletter signup, and full Footer.
2. **E-Book Marketplace (`/ebooks`) & Handwritten Notes Marketplace (`/notes`)**
   - Full search by title/author/subject, category/price/rating filters, sorting, pagination.
   - Dedicated Handwritten Notes filters: **B.Tech, BCA, MCA, Computer Science, AIML, Mathematics, Physics, Chemistry, DBMS, Data Structures, Operating Systems, AI & Machine Learning**, plus semester filter.
3. **Product Detail Page (`/product/:slug`)**
   - Large cover & preview image gallery, **Interactive PDF Sample Preview Modal** (limited pages only), Add to Cart, Buy Now, Wishlist, verified student reviews, related products, and **Copyright / DMCA Report** modal.
4. **Separate, Protected Admin Dashboard (`/admin/login` → `/admin`)**
   - Strictly isolated Admin JWT secret & audience (`notenest-admin`) — normal users cannot access admin APIs and admins cannot log in via customer login.
   - KPI overview (Total Products, Total E-Books, Total Handwritten Notes, Total Customers, Total Orders, Total Revenue) + Recharts Category Revenue analytics.
   - **Upload New Product Studio** with all 17 fields, cover upload (compressed), private PDF upload, **Handwritten Notes Multi-Image → Combine into Single PDF** converter (with auto preview page generation), multiple preview images, upload progress, file name/size, replace & delete.
   - Full management of Products (Edit/Delete/Publish/Draft), Customers, Sellers (Approve/Reject + Payout Withdrawals), Orders & Payment Records, Reviews, Copyright/DMCA Takedowns, and Coupons.
5. **Seller Dashboard (`/seller`)**
   - Seller registration with mandatory Admin approval before publishing, product upload studio (including multi-image to PDF combiner), sales tracking, 85% creator earnings, and withdrawal requests.
6. **Customer Dashboard (`/dashboard`) & Secure Digital Downloads**
   - My Library, My Orders, Download History, My Wishlist, My Reviews, My Profile, Change Password, Become a Seller.
   - Purchased PDFs are delivered strictly via **short-lived HMAC-signed download tokens** (`/api/downloads/file?token=...`) after verifying database ownership.

---

## Local Setup Instructions

### 1. Backend (FastAPI)

```powershell
cd notenest/backend
copy .env.example .env
python -m pip install -r requirements.txt
python -m uvicorn app.main:app --reload --host 127.0.0.1 --port 8001
```

- Swagger API Docs: `http://127.0.0.1:8001/docs`
- Health Check: `http://127.0.0.1:8001/api/health`
- First startup automatically creates tables and seeds 10 categories, 16 sample E-books & Handwritten Notes (with generated covers, preview pages, sample PDFs, and full private PDFs), coupons, and demo accounts.

### 2. Frontend (React + Vite + Tailwind CSS)

```powershell
cd notenest/frontend
npm install
npm run dev
```

Open `http://localhost:5173`. Vite proxies `/api` and `/media` to `http://127.0.0.1:8001`.

---

## Demo Accounts (Seeded Automatically)

| Role | Login Page | Email | Password |
|---|---|---|---|
| **Admin** | `/admin/login` | `admin@notenest.in` | `Admin@123` |
| **Approved Seller** | `/login` | `priya.seller@notenest.in` | `Seller@123` |
| **Pending Seller** | `/login` | `rohan.seller@notenest.in` | `Seller@123` |
| **Student Customer** | `/login` | `aarav@student.in` | `Student@123` |

Active Demo Coupons: `WELCOME15`, `STUDENT50`, `NOTES20`, `EXAM100`

---

## Running Automated Tests

```powershell
cd notenest/backend
pytest -v
```

---

## Production Deployment Guide

1. **Database (PostgreSQL / Supabase)**:
   - Provision a PostgreSQL database (Supabase, Neon, or RDS).
   - Set `DATABASE_URL=postgresql+psycopg2://USER:PASSWORD@HOST:5432/DBNAME` in `backend/.env` and install `psycopg2-binary`.
2. **File Storage (Supabase Storage or AWS S3)**:
   - Create one public bucket (covers, previews, sample PDFs) and one **private bucket** (full paid PDFs).
   - Configure `STORAGE_PROVIDER=supabase` or `s3` and populate the corresponding env vars in `backend/.env`.
3. **Razorpay Live Payments & Webhooks**:
   - Set `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, and `RAZORPAY_WEBHOOK_SECRET` in `backend/.env` (never expose `RAZORPAY_KEY_SECRET` in frontend).
   - Register `https://api.yourdomain.com/api/payments/razorpay/webhook` in the Razorpay Dashboard for `payment.captured` and `order.paid` events.
4. **Hosting**:
   - **Backend**: Deploy `notenest/backend` to Render, Railway, or Fly.io with start command `uvicorn app.main:app --host 0.0.0.0 --port $PORT`.
   - **Frontend**: Deploy `notenest/frontend` to Vercel or Netlify (`npm run build`, output directory `dist`), setting `VITE_API_BASE_URL=https://api.yourdomain.com`.
