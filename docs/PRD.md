# BorrowBox — Product Requirements Document

## 1. Project Overview
BorrowBox is a campus-exclusive peer-to-peer item lending platform. Students list items they own, browse items listed by peers, request to borrow them for specific dates, and track handover and return. It is built with the MERN stack as a Web Technology course project, with the polish of a real marketplace product.

## 2. Problem Statement
Students often need items only briefly (textbooks, calculators, lab gear, sports equipment, electronics). Buying them for occasional use is wasteful and expensive, while many students own items that sit idle. No centralized, trusted place exists within a campus to discover, lend and borrow these resources.

## 3. Proposed Solution
A web application where students can:
- List items with photos, condition, price (free or per day) and availability.
- Discover items via search, filters and categories.
- Send date-based borrow requests; owners approve or reject.
- Track handover and return through a validated status workflow.
- Build trust via ratings and reviews tied to completed transactions.

## 4. Objectives
1. Encourage resource sharing among students.
2. Reduce unnecessary purchases.
3. Make borrowing organized, with conflict-free bookings.
4. Build a trustworthy community through reputation and moderation.
5. Improve utilization of idle items.

## 5. Target Users
- **Borrower:** needs an item for a short time.
- **Lender:** owns idle items; may want to earn a little or help peers.
- **Admin:** moderates users, listings and reports.

## 6. User Personas
| Persona | Description | Goals | Pain points |
|---|---|---|---|
| Aarav, 1st-year CSE | Needs a scientific calculator and lab coat for one semester week | Cheap, quick, nearby | Can't afford new purchases; doesn't know who owns what |
| Meera, 3rd-year ECE | Owns a multimeter, soldering kit, old textbooks | Lend safely, get items back, earn small fee | Fear of items not being returned |
| Rohan, Sports club member | Needs a badminton racket for weekend | Find item by location/date | Group chats are chaotic |
| Dr. Admin / Student moderator | Keeps platform safe | Remove bad listings, suspend abusers | No visibility into reports |

## 7. Functional Requirements
**FR-1 Authentication:** register (name, college email, password, confirm password, college, department, year, optional photo), login, JWT sessions, logout, protected routes, duplicate email prevention. Admin role is never selectable at registration.
**FR-2 Landing page:** hero, how it works, categories, featured items, live stats, demo testimonials, footer.
**FR-3 Marketplace:** search, filters (category, price, condition, availability), sort (newest, price, popularity), grid/list toggle, pagination, skeletons, empty states.
**FR-4 Item details:** gallery, info, owner profile, instructions, unavailable dates, date-range request form; owner cannot request own item.
**FR-5 Listings:** create/edit/delete with validation and image previews; free or paid; availability window.
**FR-6 Borrow requests:** create, view, cancel, approve, reject, mark handed over, request return, confirm return.
**FR-7 Dashboard:** summary cards; my listings, incoming, outgoing, currently borrowed, recently returned.
**FR-8 Profile:** view/edit; stats; reviews.
**FR-9 Admin panel:** users, listings, transactions, reports, suspend/reactivate, remove listings, platform stats.
**FR-10 Reviews:** one review per party per completed transaction; rating 1–5 and comment.
**FR-11 Wishlist:** save/unsave items; saved-items page.
**FR-12 Notifications:** in-app, for request, approval/rejection, handover, return completion; mark read.
**FR-13 Reports:** report listing with reason; admin resolves/dismisses.
**FR-14 Campus discovery:** default view filtered to user's college; department and location filters.

## 8. Non-Functional Requirements
- **Security:** bcrypt hashing, JWT, backend authorization on every protected route, input validation, rate limiting on auth, helmet, CORS allowlist, no secrets in repo.
- **Performance:** paginated queries, indexed fields, images compressed/limited in size.
- **Usability:** responsive from 360px up; accessible labels, focus states, contrast.
- **Reliability:** centralized error handling, consistent JSON responses.
- **Maintainability:** modular folders, clear naming, comments on business logic.
- **Explainability:** simple enough to explain in a viva.

## 9. User Stories
1. As a student, I register with my college email so I can join my campus community.
2. As a borrower, I search and filter items so I can find what I need quickly.
3. As a borrower, I choose dates and send a request so the owner knows when I need the item.
4. As an owner, I accept or reject requests so I control who borrows my items.
5. As an owner, I mark handover and return so the history is accurate.
6. As a user, I get notified of request updates so I don't miss anything.
7. As a user, I review the other party after completion so trust builds.
8. As a user, I save items for later.
9. As a user, I report suspicious listings.
10. As an admin, I suspend abusive users and remove bad listings.

## 10. Use Cases
- **UC-1 Borrow an item:** Browse → open item → select dates → submit → owner approves → handover → borrower returns → owner confirms → both review.
- **UC-2 List an item:** Add listing → validate → upload images → publish.
- **UC-3 Moderate:** Report submitted → admin reviews → removes listing / dismisses.

## 11. Business Rules
1. Users cannot borrow their own items.
2. Approved/active bookings for the same item cannot overlap.
3. Unavailable or removed items cannot be requested; dates must fall inside the item's availability window.
4. A user cannot have two open (pending/approved/active) requests for the same item with overlapping dates.
5. Approving a request auto-rejects nothing automatically, but any later approval that would overlap is blocked; overlapping pending requests are flagged to the owner.
6. Status transitions are validated server-side:
   - pending → approved | rejected (owner) | cancelled (borrower)
   - approved → active (owner, handover) | cancelled (either party)
   - active → return_requested (borrower)
   - active | return_requested → completed (owner)
7. Only the owner may approve, reject, hand over, complete; only the borrower may cancel pending requests or request return.
8. Reviews only after `completed`; one per reviewer per request.
9. Suspended users cannot log in or act.
10. Admin role can only be assigned via seed script or database.
11. Price is required and >0 only for paid items; free items have price 0.

## 12. Feature Prioritization
**Must have:** auth, listings, marketplace + search/filters, item details, borrow workflow with conflict prevention, dashboard, profile, admin basics.
**Should have:** reviews/ratings, wishlist, notifications, reports, campus filter.
**Could have:** grid/list toggle, remember-me, availability calendar visualization, analytics charts (Recharts).

## 13. Scope and Limitations
In scope: items above. Out of scope for v1: real-time chat, payments, deposits, email/SMS, native apps, email verification. College email domain is validated by format only. Images stored via Multer on server disk in development; deployment on Render's ephemeral disk means production should use Cloudinary (documented option).

## 14. Acceptance Criteria
- A new user can register, log in, and reach a protected dashboard; invalid input shows clear errors.
- Listing created by user A appears in marketplace and persists after refresh.
- User B can request dates; user A sees it, approves; overlapping second approval is rejected with 409.
- Invalid status transitions return 400/403.
- Owner cannot request own item (UI and API).
- Review can be submitted once per transaction.
- Admin routes return 403 for non-admins.
- Suspended user cannot log in.
- Production build of client succeeds; app responsive at 360px, 768px, 1280px.
