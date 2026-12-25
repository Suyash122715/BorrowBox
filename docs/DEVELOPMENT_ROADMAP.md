# BorrowBox — Development Roadmap

| Stage | Goal | Depends on | Deliverables | Completion criteria |
|---|---|---|---|---|
| 0 | Planning | — | PRD, roadmap, architecture, dev log, .gitignore, env examples | Docs reviewed |
| 1 | Foundation & design system | 0 | client + server scaffolds, design tokens, layout, UI components, landing page | Client builds; landing page responsive and navigable |
| 2 | Auth & users | 1 | Mongo connection, User model, register/login, JWT, protected routes, profile edit | Register/login/logout work; protected routes enforced; suspended users blocked |
| 3 | Marketplace & listings | 2 | Item model, CRUD, image upload, marketplace with search/filters/sort/pagination, details page, seed data | Listings persist; filters work; owners only edit own items |
| 4 | Borrowing workflow | 3 | BorrowRequest model, state machine, conflict checks, dashboard sections | Full lifecycle works; overlap blocked; invalid transitions rejected |
| 5 | Community features | 4 | Reviews, wishlist, notifications, reports, admin panel | Each feature persists and is role-protected |
| 6 | Testing & QA | 5 | API tests (Jest + Supertest), manual test log, bug fixes, responsive check, prod build | Tests pass; docs/TESTING.md filled with real results |
| 7 | Deployment & docs | 6 | Vercel + Render + Atlas deployment, README, API docs | Live URLs work end to end |

## Stage Notes
- **Stage 1:** Vite + React, React Router, CSS variables for tokens (#252B5B, #7565E8, #F7F7FB), Inter font, Lucide icons.
- **Stage 2:** bcrypt (12 rounds), JWT in Authorization header, `protect` and `restrictTo` middleware, express-validator.
- **Stage 3:** Multer disk storage (5MB limit, image mime check); text index for search; seed script with royalty-free images (Unsplash URLs).
- **Stage 4:** Conflict rule: two ranges overlap iff `startA <= endB && startB <= endA` against requests with status approved/active/return_requested. Approval runs the check server-side.
- **Stage 5:** Review unique index (request, reviewer). Notifications created in controller helpers.
- **Stage 6:** Jest + Supertest with mongodb-memory-server.
- **Stage 7:** Needs the user's own MongoDB Atlas, Vercel and Render accounts; I'll prepare configs and instructions, but account-bound steps must be done by the user.

## Risks
- Render free-tier disk is ephemeral, so uploaded images vanish on redeploy; Cloudinary is the documented fix.
- Deployment cannot be completed without the user's credentials.
