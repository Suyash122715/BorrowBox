# How to run BorrowBox

## Fastest: see it with no setup
Double-click `BorrowBox-preview.html`. It runs the whole interface on sample data (Visitor / Student / Admin buttons at the bottom). Nothing is saved.

## Run the real app (needs Node 20+ and a MongoDB database)

### 1. Get a free database
MongoDB Atlas: create a free cluster, add a database user, under Network Access allow your IP (or 0.0.0.0/0), then Connect > Drivers and copy the connection string. Put your user and password in it. (A local MongoDB also works: `mongodb://127.0.0.1:27017/borrowbox`.)

### 2. Backend
```bash
cd server
cp .env.example .env        # Windows: copy .env.example .env
```
Open `server/.env` and set:
- `MONGODB_URI` = your connection string
- `JWT_SECRET` = any long random text (20+ characters)
- leave the rest as they are

```bash
npm install
npm run seed                # demo students and listings
npm run dev                 # API on http://localhost:5000
```
Check http://localhost:5000/api/health shows `"status":"ok"`.

### 3. Frontend (second terminal)
```bash
cd client
cp .env.example .env        # Windows: copy .env.example .env
npm install
npm run dev                 # open http://localhost:5173
```

### 4. Log in
Demo student: `aarav@demo.borrowbox.test` / `Demo@1234` (also meera, rohan, priya, kabir with the same password).
Admin (create once, in `server/`):
```bash
ADMIN_EMAIL=admin@example.com ADMIN_PASSWORD='Choose#AStrongOne1' npm run create-admin
```
Windows PowerShell: `$env:ADMIN_EMAIL="admin@example.com"; $env:ADMIN_PASSWORD="Choose#AStrongOne1"; npm run create-admin`

### Try the borrowing flow
Log in as Aarav, open an item owned by someone else, pick dates, send a request. Log out, log in as that owner (for example meera), open Dashboard, approve, mark handed over, then mark returned. Both sides can then leave a review.

### Tests
```bash
cd server && npm run test:unit    # no database needed
cd server && npm test             # includes database tests
cd client && npm test
```

### Common problems
- **"Cannot reach the server"**: backend is not running, or `VITE_API_URL` in `client/.env` is wrong.
- **MongoDB connection error**: wrong password in the string, or your IP is not allowed in Atlas Network Access.
- **CORS error**: `CLIENT_URL` in `server/.env` must match the address in your browser exactly.
- **Photos missing**: seed photos load from the internet; item pages fall back to an icon panel when offline.

Deployment (Vercel, Render, Atlas) is in `README.md`.
