# BorrowBox API Documentation

Base URL (local): `http://localhost:5000/api` · All bodies are JSON unless noted (`multipart/form-data` for image uploads).
Auth: send `Authorization: Bearer <token>` (token comes from login or register).

## Response format
```json
{ "success": true, "data": { }, "meta": { "page": 1, "limit": 12, "total": 40, "pages": 4 } }
{ "success": false, "message": "Email is already registered", "errors": { "email": "Email is already registered" } }
```
`meta` appears only on paginated lists. `errors` appears only on validation failures (400).

## Status codes
200 OK · 201 Created · 400 validation failed · 401 not logged in or bad token · 403 not allowed (wrong owner, role, or suspended) · 404 not found · 409 conflict (overlapping dates, wrong request state, duplicate review or report) · 429 too many login attempts · 500 server error.

## Auth
| Method | Path | Auth | Purpose |
|---|---|---|---|
| POST | `/auth/register` | public | Create a student account. multipart: `name, email, password, confirmPassword, college, department, year, avatar?`. Any `role` sent is ignored. Returns `{ token, user }` (201) |
| POST | `/auth/login` | public | `{ email, password, remember? }` returns `{ token, user }`. Token lasts 7 days (30 with `remember`). Suspended accounts get 403 |
| GET | `/auth/me` | user | Current user |

Passwords need 8+ characters. Admin accounts are created only with `npm run create-admin`.

## Users
| Method | Path | Auth | Purpose |
|---|---|---|---|
| PUT | `/users/me` | user | Edit own profile (multipart, optional `avatar`) |
| GET | `/users/:id` | user | Public profile: `{ user, stats: { itemsListed, itemsBorrowed, completedLending }, reviews }` (email hidden) |

## Items
| Method | Path | Auth | Purpose |
|---|---|---|---|
| GET | `/items` | public | List. Query: `q, category, condition, free, minPrice, maxPrice, available, location, college, sort (newest, price_asc, price_desc, popular), page, limit` |
| GET | `/items/mine` | user | The caller's own listings |
| GET | `/items/:id` | public | One item with `owner`, `available`, `onLoan`, `bookedRanges` (dates only) |
| POST | `/items` | user | Create (multipart, up to 5 images `images`). Fields: `title, description, category, condition, lendingType (free/paid), pricePerDay (paid only), location, availableFrom, availableTo, instructions?` |
| PUT | `/items/:id` | owner or admin | Edit; send `keepImages` for images to keep |
| DELETE | `/items/:id` | owner or admin | Soft delete (history is preserved) |

Categories: Books, Electronics, Academic Tools, Sports, Accessories, Other. Suspended members' listings are hidden.

## Borrow requests
| Method | Path | Auth | Purpose |
|---|---|---|---|
| POST | `/requests` | user | `{ itemId, startDate, endDate, message? }`. Rejects own item (403/400), unavailable item, dates outside the availability window, overlap with an approved booking (409) and duplicate open requests (409) |
| GET | `/requests/outgoing` | user | Requests I made |
| GET | `/requests/incoming` | user | Requests for my items |
| PATCH | `/requests/:id/status` | participant | `{ action }`, see below |

### Status workflow
| Action | From | To | Who |
|---|---|---|---|
| `approve` | pending | approved | owner (re-checks overlaps; 409 if now conflicting) |
| `reject` | pending | rejected | owner |
| `cancel` | pending | cancelled | borrower |
| `cancel` | approved | cancelled | borrower or owner |
| `handover` | approved | active | owner |
| `request_return` | active | return_requested | borrower |
| `complete` | active or return_requested | completed | owner |

Anything else returns 403 (wrong person) or 409 (wrong state). Dates are whole days, inclusive at both ends, stored as UTC midnight. Approved, active and return-requested requests block their dates.

## Reviews
| Method | Path | Auth | Purpose |
|---|---|---|---|
| POST | `/reviews` | participant | `{ requestId, rating 1-5, comment? }`. Only after the request is `completed`; one review per person per transaction (409) |
| GET | `/reviews/user/:id` | user | Reviews received by a user |

## Wishlist
`GET /wishlist` returns `{ items, ids }` · `POST /wishlist/:itemId` saves (idempotent) · `DELETE /wishlist/:itemId` removes.

## Notifications
`GET /notifications` · `GET /notifications/unread-count` · `PATCH /notifications/read-all` · `PATCH /notifications/:id/read` (own notifications only).
Created when: a request arrives, is approved or rejected, a return is completed, or a review is received.

## Reports
`POST /reports` with `{ itemId, reason, details? }`. You cannot report your own item; one report per user per item (409).

## Stats (public)
`GET /stats` returns `{ members, listings, availableNow }`, used on the landing page.

## Admin (role `admin` only; 403 for everyone else)
| Method | Path | Purpose |
|---|---|---|
| GET | `/admin/stats` | Platform totals |
| GET | `/admin/users` | Paginated users (`q`) |
| PATCH | `/admin/users/:id/suspension` | `{ suspended: true/false }`. Cannot suspend yourself or another admin |
| GET | `/admin/items` | All listings |
| DELETE | `/admin/items/:id` | Remove a listing |
| GET | `/admin/requests` | All transactions |
| GET | `/admin/reports` | Reports queue |
| PATCH | `/admin/reports/:id` | `{ action: "resolve" or "dismiss", removeListing?: true }`. Resolving with `removeListing` removes the listing |

## Health
`GET /api/health` returns `{ "success": true, "data": { "status": "ok" } }`.
