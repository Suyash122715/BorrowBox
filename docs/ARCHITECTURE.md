# BorrowBox — Architecture

## Overview
```
React SPA (Vercel)  --HTTPS/JSON-->  Express API (Render)  --Mongoose-->  MongoDB Atlas
```

## Frontend (client/)
```
src/
  api/          axios instance + per-resource modules
  components/   ui/ (Button, Input, Card, Badge, Skeleton, Modal, Toast), layout/, items/
  context/      AuthContext, ToastContext
  hooks/        useAuth, useDebounce, useFetch
  layouts/      PublicLayout, AppLayout, AdminLayout
  pages/        Landing, Login, Register, Explore, ItemDetails, AddListing, Dashboard, Profile, Saved, Notifications, admin/*
  styles/       tokens.css, global.css
  utils/        formatters, constants
```
State: Context API for auth and toasts; page-level state for data. API base URL from `VITE_API_URL`.

## Backend (server/)
```
src/
  config/       db.js, env.js
  models/       User, Item, BorrowRequest, Review, Notification, Wishlist, Report
  controllers/  one per module
  routes/       auth, users, items, requests, reviews, notifications, wishlist, reports, admin
  middleware/   auth.js (protect, restrictTo), validate.js, upload.js, errorHandler.js
  utils/        ApiError, asyncHandler, dateRange, notify
  seed/         seed.js
  app.js, server.js
```

## Database Relationships
- User 1—N Item (`owner`)
- Item 1—N BorrowRequest (`item`); User 1—N BorrowRequest (`borrower`, `owner`)
- BorrowRequest 1—N Review (max 2: one per party; unique `request+reviewer`)
- User 1—N Notification, Wishlist (unique `user+item`), Report (`reporter`, `item`)
Ratings are aggregated from Review at read time (or cached on User as `ratingAvg`, `ratingCount`).

## Authentication Flow
1. POST /api/auth/register → validate → hash → create → return JWT + user.
2. POST /api/auth/login → verify password, check `isSuspended` → JWT (7d; 30d if remember-me).
3. Client stores token (localStorage) and sends `Authorization: Bearer`. Axios interceptor handles 401 by logging out.
4. `protect` verifies token and loads user (re-checks suspension); `restrictTo('admin')` guards admin routes.

## Borrow Request Flow
Create (validates item, dates, own-item, duplicate, conflict) → owner approve (re-checks conflict) → handover (active) → borrower requests return → owner confirms (completed) → both may review. Every transition is checked against a server-side transition table.

## Response Format
`{ success: true, data, meta? }` or `{ success: false, message, errors? }`.
