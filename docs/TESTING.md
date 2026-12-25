# BorrowBox — Testing

Results are recorded as they are actually run. Anything not run is marked **Not run**.

## Stage 2: Authentication

### Automated, no database (`server/tests/guards.test.js`) — **15/15 passed**
| Area | Case | Expected | Result |
|---|---|---|---|
| Routing | `GET /api/health` | 200 | Pass |
| Routing | Unknown route | JSON 404 | Pass |
| Routing | Malformed JSON body | 400 | Pass |
| Register validation | Invalid email, short password, password without number, mismatch, empty college, bad year, short name (7 cases) | 400 with the field's error | Pass |
| Login validation | Missing password | 400 | Pass |
| Auth guard | No token on `/auth/me` and `PUT /users/me` | 401 | Pass |
| Auth guard | Garbage token, wrong-secret token, expired token | 401 | Pass |

### Automated, with database (`server/tests/auth.integration.test.js`) — **Not run**
Needs `mongodb-memory-server` to download a `mongod` binary, which the build sandbox blocked. Run `cd server && npm test` on a normal machine. Cases: password stored as bcrypt hash; `role: admin` in body ignored; duplicate email (case-insensitive) → 409; wrong password and unknown email return identical 401; `/me` with token; suspended user blocked at login and with an old token (403); profile update ignores `role` and `email`; public profile hides email.

### Browser UI with mocked API (Playwright, Chromium) — **9/10 checks as scripted; the 10th was a wrong expectation (see note)**
| Case | Result |
|---|---|
| `/dashboard` while logged out redirects to `/login` | Pass |
| Empty login shows 2 field errors | Pass |
| Wrong password → error toast, stays on login | Pass |
| Valid login → returns to originally requested `/dashboard` | Pass |
| Navbar shows Log out when authenticated | Pass |
| Profile page renders the user | Pass |
| Empty register submit shows field errors | Pass (6 errors, not the 7 I scripted: empty confirm equals empty password, so no mismatch error) |
| Password mismatch caught client-side | Pass |
| Server 409 shown as toast | Pass |
| No horizontal overflow at 375px (register) | Pass |

These UI checks used mocked API responses. A real end-to-end run (browser → API → MongoDB) is **Not run** yet.

## Stage 3: Marketplace and Listings

### Automated, no database (`server/tests/items.test.js`, with model lookups stubbed) — **23/23 passed** (38/38 across both DB-free suites)
| Area | Case | Result |
|---|---|---|
| Create auth | No token → 401 | Pass |
| Create validation | Short title, short description, unknown category, unknown condition, paid without price, paid with price 0, end date before start, empty location (8 cases) → 400 with the field error | Pass |
| Images | Valid body with no photo → 400 `images` error; non-image upload → 400 | Pass |
| Ownership | Non-owner edit → 403; non-owner delete → 403; owner delete sets `status: removed` (soft delete); admin may remove any listing; missing item → 404 | Pass |
| Model | Valid item passes; end before start fails; 0 or 6 images fail; expired window, paused listing → not available; live listing → available | Pass |

A real bug was caught here: the end-date rule sat in a `pre('validate')` hook that `validateSync` skips. It now lives in the field validator.

### Automated, with database (`server/tests/items.integration.test.js`) — **Not run** (MongoDB binary download blocked in the build sandbox)
Covers search/category/free/price/condition filters (including that regex characters in search are escaped), sorting, pagination metadata, availability filter (hides expired and paused), campus (college) filter, soft-deleted items hidden but kept in the database, view counter, owner email never exposed, and image upload + `/items/mine`. Run `cd server && npm test`.

### Seed script (`npm run seed`) — **Not run** (needs MongoDB). Syntax-checked only.

### Browser UI with mocked API (Playwright) — **18/18 after fixes**
Landing shows live stats and featured items from the API; Explore lists items, category chip updates the URL and API params, clear-all resets, debounced search sends `q` and shows the empty state, list/grid toggle, sort sent to API; details page shows login prompt when logged out, not-found state for a bad id, owner sees "your listing" actions and no borrow panel; Add Listing shows all validation errors including the photo requirement, price field appears only for Paid; Dashboard lists My Listings; no horizontal overflow at 375px on Explore, Details and the form.

Bugs found and fixed by these checks: (1) Explore toolbar overflowed at 375px; (2) the "Filters" button showed on desktop because `.btn` out-ranked `.filter-toggle`; (3) every `container section` page lost its side padding because `.section`'s padding shorthand overrode `.container` (affected Profile, Dashboard, Details, Explore).

Not yet tested in a browser with the real API: creating a listing with real photo uploads, editing/removing photos, and deleting from the UI.

## Stage 4: Borrowing Workflow

### Automated, no database — **61 new tests, 99/99 across all DB-free suites**
**`tests/workflow.test.js` (pure logic, 36 tests):**
- Inclusive date overlap: overlapping, touching on one shared day (conflict), next-day back-to-back (no conflict), nested, separate; day counting; ISO normalisation.
- Every allowed transition (9): approve, reject, borrower cancel of pending, cancel of approved by either party, handover, request return, complete from active, complete from return_requested.
- Forbidden transitions: wrong person → 403 (7 cases, e.g. borrower approving, owner cancelling a pending request, anyone not on the request); wrong state → 409 (11 cases, e.g. complete before handover, approve twice, cancel an active loan); unknown action → 400.
- Terminal states (rejected, completed, cancelled) accept no action from anyone; the status list in the model matches what the state machine can produce.

**`tests/requests.test.js` (endpoints, database calls stubbed, 25 tests):**
- Create: login required; bad item id 400; missing item 404; own item 403; paused listing 409; start in the past, end before start, end after the lending window, start before the lending window (all 400 with the field error); overlap with an approved booking 409; duplicate open request 409; valid request saved as pending with history and a price snapshot; borrower id always comes from the token, `status` and `borrower` in the body are ignored.
- Status changes: login required; unknown action; missing request 404; stranger 403; borrower cannot approve 403; completing before handover 409; approve blocked when it now overlaps another approved booking (and nothing is written); approve uses a conditional update (`status` must still be `pending`) and records history; a lost race returns 409; an approval is rolled back when a conflicting booking appears right after it.

### Automated, with database (`tests/requests.integration.test.js`) — **Not run**
Needs a real MongoDB; the sandbox could not download one (see note below). Covers the full lifecycle with the exact history trail, the real Mongo overlap query (shared last day conflicts, next day is free), two pending requests where only one can be approved, cancel frees the dates, duplicate-request rule and its release after cancel, owner cannot borrow own item, rejected request cannot be revived, booked ranges expose dates only, loaned items drop out of `available=true`, and incoming/outgoing lists are scoped per user.

### Browser UI with mocked API (Playwright) — **23/23**
Calendar on the item page for non-owners; send button disabled until a range is chosen; booked days disabled; range summary shows days and total price; a range that would cross booked days is refused with a message; the POST carries item, dates and message; redirect to the dashboard; all five dashboard sections and four summary cards render; owners see Approve/Reject (pending), Mark handed over (approved), Mark returned (active); borrowers see Cancel on pending, nothing on rejected, and "I have returned it" on active; completed requests move out of Incoming; a server 409 shows an error toast; no horizontal overflow at 375px on the item page and dashboard. Screenshot reviewed: booked days hatched, past days greyed, selection highlighted.

These UI checks use canned API responses, so they prove the screens and request payloads, not the server logic. Server logic is covered by the tests above, but **has not yet run end to end against MongoDB**.

### Attempt to get a real database in the sandbox
I tried to download a MongoDB-compatible server (FerretDB) from GitHub so the integration tests could run here. An automatic safety check blocked the download, so I stopped and did not try another route. The integration suites (`auth`, `items`, `requests`) are written and need `cd server && npm test` on a machine that can download MongoDB or can reach an Atlas URI.

## Stage 5: Community Features and Admin

### Automated, no database — **71 new tests, 170/170 across 6 DB-free suites**
**`tests/community.test.js` (stubbed database):**
- Reviews: login required; ratings 0, 6, 3.5 and "x" rejected; missing transaction 404; someone outside the transaction 403; a pending, approved, active, return-requested, rejected or cancelled transaction cannot be reviewed (409 each); borrower reviews owner and owner reviews borrower (reviewer is always the token user, never the body); the average is refreshed and the reviewee is notified; a second review of the same transaction returns 409; rating rounds to one decimal and resets to 0 when no reviews remain.
- Wishlist: login required; missing item 404; saving is an upsert scoped to the caller; unsaving only deletes the caller's own entry.
- Reports: login, bad reason, missing item, own listing 403, reporter taken from the token, duplicate report 409.
- Notifications: login required; list is scoped to the caller; marking read is scoped to the owner (anyone else gets 404); read-all only touches the caller's unread items.

**`tests/admin.test.js`:** all 8 admin routes return 401 without a token and 403 for a student; a suspended admin is also locked out; suspension needs a real boolean, 404 for unknown users, an admin cannot suspend themselves (400) or another admin (403), and suspend and reactivate both work; removing a listing is a soft delete that closes its open reports and notifies the owner; report review rejects bad actions, unknown and already-reviewed reports; dismiss keeps the listing; resolve with `removeListing` takes it down.

**`tests/requests.test.js` (extended):** a new request notifies the owner; approve and reject notify the borrower; cancel notifies the other person; request_return notifies the owner; complete notifies both; a refused action sends nothing; a failing notification never fails the action itself.

**Mutation check (does a test actually fail when the rule is broken?).** My first attempt was invalid: the extra file argument was swallowed by `--testPathIgnorePatterns`, so those suites never ran. Redone by calling Jest directly, six deliberate breaks were each caught: removing the admin role guard (8 tests failed), allowing reviews on unfinished transactions (6), always reviewing the owner (1), letting an admin suspend themselves (1), dropping the owner check on mark-read (1), skipping the owner's completion notice (1). All source files were restored afterwards and the full suite re-run (170 pass).

### Automated, with database — **Not run**
`tests/community.integration.test.js` (new) and the earlier integration suites need a real MongoDB, which this sandbox cannot download (see the Stage 4 note). The new suite covers: the exact notification sequence for both people through a full lifecycle; reviews only after completion, stranger blocked, duplicate blocked, average and profile stats updated, `reviewed` flag in request lists; wishlist de-duplication and skipping removed items; one report per person and admin resolution that removes the listing and tells the owner; admin guard, user search, suspend (blocks login and existing tokens) and reactivate; notification privacy. `items.integration.test.js` gained a case that listings of suspended members are hidden.

### Browser UI with mocked API (Playwright) — **30/30**
Logged-out heart goes to login; heart saves and un-saves, the Saved page updates, a failed save reverts with an error toast; no button nested inside the card link; bell shows the unread count; review form needs a rating, sends request id, rating and comment, then shows "Reviewed"; notifications list, mark one read, mark all read; report form needs a reason and sends the right payload; owner name opens a public profile with stats and a "Verified transaction" badge; own profile shows stats and reviews; a student visiting `/admin` is redirected and sees no Admin link; an admin sees the overview, suspends a student (Suspend is hidden for admin accounts) and removes a reported listing; no horizontal overflow at 375px on six pages.

Two mistakes of mine surfaced here and are worth knowing: (1) my fake API matched `/stats` before `/admin/stats`, so the admin page got the wrong payload and crashed; the real server always returns the right shape, but the page now tolerates a missing `requests` field anyway. (2) The first run switched the mock user's role mid-session, which made the failure look like an app bug; I reproduced the page in isolation to prove it worked before fixing the script.

## Stage 6: Quality Assurance

### Automated results
| Suite | Result |
|---|---|
| Server, database-free (6 suites) | 170 / 170 pass |
| Client unit tests (Vitest: validators, dates, request actions) | 25 / 25 pass |
| Browser flows, mocked API (Stage 5 flows) | 30 / 30 pass |
| Responsive and accessibility sweep (60 route x width checks at 360 / 768 / 1280px, axe-core) | 0 layout issues, 0 axe violations after fixes |
| Interactive demo walkthrough (single-file demo build, 18 checks) | 18 / 18 pass, 0 page errors |
| Production builds (normal and demo) | pass; normal bundle ~408 kB (demo code is not included) |

### Not run (read this before trusting the backend)
The four database-backed suites (`auth`, `items`, `requests`, `community` `.integration.test.js`) and the seed script have **not run**. This sandbox cannot download MongoDB (`fastdl.mongodb.org` returns 403). They use `server/tests/helpers/db.js`, which starts an in-memory MongoDB, or uses `TEST_MONGODB_URI` if set (a throwaway `borrowbox_test_xxxx` database is created and dropped). Run `cd server && npm test` on a machine with internet access, or set `TEST_MONGODB_URI` to Atlas or a local mongod.

### Defects found and fixed in this stage
- Colour contrast (axe, serious): white on the accent violet 4.39:1, green and amber badges below 4.5:1, step numbers 1.4:1. Added `--accent-ink`, darker `--success` and `--warning`; now 0 violations.
- Admin Users tab overflowed horizontally at 360px (search input could not shrink).
- Missing photos now show a category-tinted icon panel instead of a blank box.
- "List an item" was only reachable from the dashboard; added it to the navbar.
- A listing out on loan was labelled "Paused or expired"; it now says "On loan".
- Session token storage now survives blocked browser storage (falls back to memory).

### Mutation checks (do the tests catch broken rules?)
Six deliberate breaks (admin guard removed, review before completion allowed, review always allowed for the owner, self-suspend allowed, mark-read ownership dropped, owner completion notice skipped) each made tests fail. All files restored.

### Limits of these checks
Fonts and demo photos could not load in the sandbox, so real item photos have not been seen. Browser tests use a fake API, so they prove screens and the data they send, not server logic.
