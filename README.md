# BorrowBox

A campus-exclusive peer-to-peer lending platform. Students list items they rarely use (textbooks, calculators, lab gear, sports equipment) and borrow what they need from classmates, with requests, approvals, handover, return tracking, reviews and an admin panel.

College Web Technology project. Stack: MongoDB, Express, React, Node.js (MERN).

## Problem statement
Students often need an item for a week and buy it for good, while others own items that sit unused. There is no organised way inside a college community to discover, lend and borrow them.

## Features
- **Accounts:** register and login with validation on client and server, bcrypt hashing, JWT sessions, protected routes, editable profile. Admins cannot be created through sign-up.
- **Marketplace:** search, category, price, condition and availability filters, sorting, pagination, grid and list views, loading skeletons and empty states.
- **Listings:** create, edit and delete with up to 5 photos, free or paid per day, availability window, pickup instructions.
- **Borrowing workflow:** request with dates, owner approves or rejects, handover, return request, completion. Every status change is validated on the server; overlapping bookings are rejected.
- **Dashboard:** summary cards plus My Listings, Incoming, Outgoing, Currently Borrowed and Recently Returned.
- **Community:** ratings and reviews after completed loans, saved items, in-app notifications, item and conversation reports, campus filter, **Wanted board** (`I need this` posts with `I have this` chat responses).
- **Messaging & contact:** in-app conversations per `(borrower, owner, item)` with polling (5s active thread, 30s navbar badge, pauses when hidden), system lines on request status changes, grouped message notifications, profanity/spam guard, block users, consented phone/WhatsApp sharing (only after approval while active), and meet-up place/time coordination.
- **Loan management:** computed overdue badges, duplicate-safe due-date reminders (`due_tomorrow`, `due_today`, `overdue`), borrower/owner loan extension workflow with overlap re-checks, and handover/return condition notes with up to 3 photos.
- **Trust & discovery:** college email domain badge (allowlist check via `ALLOWED_EMAIL_DOMAINS`), real database impact stats (`loansCompleted`, `totalDaysLent`, `activeMembers`), image gallery swipe, share listing link, "More from this owner", and "Similar items".
- **Admin panel:** users (suspend and reactivate), listings (remove), transactions, item & conversation reports (with last-20-message evidence snapshot), platform statistics. Protected on the server.

## Screenshots
Captured from the interactive preview build (sample data, category icons stand in for photos).

| Landing | Explore | Item details |
|---|---|---|
| ![landing](docs/screenshots/landing.png) | ![explore](docs/screenshots/explore.png) | ![details](docs/screenshots/details.png) |

| Dashboard | Admin panel | Mobile |
|---|---|---|
| ![dashboard](docs/screenshots/dashboard.png) | ![admin](docs/screenshots/admin.png) | ![mobile](docs/screenshots/mobile.png) |

## Technology
| Layer | Tools |
|---|---|
| Frontend | React 18, Vite, React Router, Context API, Axios, Lucide icons, plain CSS design tokens |
| Backend | Node.js, Express, express-validator, Multer, helmet, CORS, rate limiting |
| Database | MongoDB Atlas with Mongoose |
| Auth | JWT, bcryptjs |
| Testing | Jest and Supertest (server), Vitest (client), Playwright and axe-core (browser and accessibility) |
| Hosting | Vercel (frontend), Render (backend), MongoDB Atlas |

## Architecture
```
React SPA (Vercel)  --HTTPS/JSON-->  Express REST API (Render)  --Mongoose-->  MongoDB Atlas
```
Details, request flow and relationships are in [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md).

## Project structure
```
client/src/   api/ components/ context/ pages/ styles/ utils/ demo/
server/src/   config/ controllers/ middleware/ models/ routes/ seed/ utils/
server/tests/ unit tests and *.integration.test.js
docs/         PRD, roadmap, architecture, API, testing, development log
```

## Run it locally
Requirements: Node 20+, and a MongoDB database (Atlas free tier or a local mongod).

```bash
# 1. Backend
cd server
cp .env.example .env          # then fill in MONGODB_URI and JWT_SECRET
npm install
npm run seed                  # optional: demo students and listings
npm run dev                   # http://localhost:5000

# 2. Frontend (new terminal)
cd client
cp .env.example .env
npm install
npm run dev                   # http://localhost:5173
```

### Environment variables
| File | Variable | Meaning |
|---|---|---|
| `server/.env` | `MONGODB_URI` | Atlas connection string |
| | `JWT_SECRET` | Long random string; never commit it |
| | `JWT_EXPIRES_IN` | Token lifetime, default `7d` |
| | `CLIENT_URL` | Allowed frontend origin(s), comma separated |
| | `PORT` | Default `5000` |
| | `ADMIN_EMAIL`, `ADMIN_PASSWORD` | Used only by `npm run create-admin` |
| `client/.env` | `VITE_API_URL` | API base URL, e.g. `http://localhost:5000/api` |

`.env` files are git-ignored. Only the `.env.example` files are committed.

### Demo accounts
`npm run seed` creates students such as `aarav@demo.borrowbox.test`, `meera@demo.borrowbox.test`, `rohan@demo.borrowbox.test`, `priya@demo.borrowbox.test` and `kabir@demo.borrowbox.test`, all with the password `Demo@1234`. These are for local demos only; do not seed a public deployment.
Create an admin with:
```bash
ADMIN_EMAIL=admin@example.com ADMIN_PASSWORD='Choose#AStrongOne1' npm run create-admin
```

### Interactive preview (no backend needed)
`cd client && npm run build:demo` produces `client/dist-demo/index.html`, a single file that runs the real interface against built-in sample data with a Visitor, Student and Admin switcher. Nothing is saved. It is not the real backend and is never part of the normal build.

## Tests
```bash
cd server && npm run test:unit      # no database needed
cd server && npm test               # also runs database tests (needs MongoDB)
cd client && npm test
```
Database tests use `TEST_MONGODB_URI` if set (a throwaway database is created and dropped), otherwise an in-memory MongoDB. See [docs/TESTING.md](docs/TESTING.md) for results and what has not been run.

## API overview
REST under `/api`: `auth`, `users`, `items`, `requests`, `reviews`, `notifications`, `wishlist`, `reports`, `stats`, `admin`. Responses use `{ success, data, meta }`. Full reference: [docs/API_DOCUMENTATION.md](docs/API_DOCUMENTATION.md).

## Database overview
Seven collections: **User**, **Item** (owner), **BorrowRequest** (item, borrower, dates, status, history), **Review** (unique per request and reviewer), **Notification**, **Wishlist** (unique per user and item), **Report** (unique per reporter and item). Overlap rule for bookings: two ranges conflict when `startA <= endB && startB <= endA`, checked against approved, active and return-requested requests when a request is made and again when it is approved.

## Deployment
You need your own free accounts. Deployment cannot be done without them.

1. **MongoDB Atlas:** create a free cluster, add a database user, allow network access (`0.0.0.0/0` for a student project), copy the connection string.
2. **Render (API):** New, then Blueprint, point it at this repo (it reads `render.yaml`) or create a Web Service with root directory `server`, build `npm install`, start `npm start`. Set `MONGODB_URI`, `CLIENT_URL` (your Vercel URL, no trailing slash) and `JWT_SECRET`. Check `https://<service>.onrender.com/api/health`.
3. **Vercel (frontend):** import the repo, set the root directory to `client`, framework Vite, and add `VITE_API_URL=https://<service>.onrender.com/api`. `client/vercel.json` makes page refreshes work.
4. Back on Render, set `CLIENT_URL` to the final Vercel URL and redeploy. Create the admin with `npm run create-admin` using the Render shell or a local `.env` pointing at Atlas.

Known limit: Render's free disk is temporary, so uploaded photos vanish on redeploy and the service sleeps when idle. For permanent photos, swap `server/src/middleware/upload.js` to a hosted store such as Cloudinary.

## Contributors
- Suyash Barnawal, B.Tech CSE, BMS Institute of Technology and Management

## Future enhancements
Real-time chat, in-app payments or deposits, email and push notifications, hosted image storage, ID or college-email verification, late-return reminders, rescheduling or extending a loan.
