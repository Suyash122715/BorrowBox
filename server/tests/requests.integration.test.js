// Full borrowing lifecycle and overlap rules against a real (in-memory) MongoDB.
process.env.JWT_SECRET = 'test-secret';
import request from 'supertest';
import mongoose from 'mongoose';
import { startTestDb, stopTestDb } from './helpers/db.js';
import app from '../src/app.js';
import User from '../src/models/User.js';
import Item from '../src/models/Item.js';
import BorrowRequest from '../src/models/BorrowRequest.js';

let owner, alice, bob, item, T = {};
const day = (n) => { const d = new Date(); d.setUTCHours(0, 0, 0, 0); d.setUTCDate(d.getUTCDate() + n); return d; };
const iso = (n) => day(n).toISOString().slice(0, 10);
const login = async (u) => (await request(app).post('/api/auth/login').send({ email: u.email, password: 'Passw0rd1' })).body.data.token;
const mkUser = (name, email) => User.create({ name, email, password: 'Passw0rd1', college: 'Alpha', department: 'CSE', year: 2 });
const ask = (who, s, e) => request(app).post('/api/requests').set('Authorization', `Bearer ${T[who]}`).send({ itemId: String(item._id), startDate: iso(s), endDate: iso(e) });
const act = (who, id, action) => request(app).patch(`/api/requests/${id}/status`).set('Authorization', `Bearer ${T[who]}`).send({ action });

beforeAll(startTestDb, 120000);
afterAll(stopTestDb);
beforeEach(async () => {
  await Promise.all([User.deleteMany({}), Item.deleteMany({}), BorrowRequest.deleteMany({})]);
  [owner, alice, bob] = await Promise.all([mkUser('Olive Owner', 'o@x.com'), mkUser('Alice A', 'a@x.com'), mkUser('Bob B', 'b@x.com')]);
  T = { owner: await login(owner), alice: await login(alice), bob: await login(bob) };
  item = await Item.create({ owner: owner._id, title: 'Calculator', description: 'A long enough description', category: 'Books', condition: 'Good', location: 'Lib', images: ['/uploads/a.jpg'], availableFrom: day(-1), availableTo: day(60), pricePerDay: 10 });
});

test('full lifecycle: request -> approve -> handover -> return requested -> completed, with history', async () => {
  const r = (await ask('alice', 5, 7)).body.data.request;
  expect((await act('owner', r._id, 'approve')).body.data.request.status).toBe('approved');
  expect((await act('owner', r._id, 'handover')).body.data.request.status).toBe('active');
  expect((await act('alice', r._id, 'request_return')).body.data.request.status).toBe('return_requested');
  const done = (await act('owner', r._id, 'complete')).body.data.request;
  expect(done.status).toBe('completed');
  expect(done.history.map((h) => h.status)).toEqual(['pending', 'approved', 'active', 'return_requested', 'completed']);
  expect(done.total).toBe(30);
});

test('a second borrower cannot request dates that are already approved', async () => {
  const r = (await ask('alice', 5, 8)).body.data.request;
  await act('owner', r._id, 'approve');
  expect((await ask('bob', 7, 10)).status).toBe(409);
  expect((await ask('bob', 8, 8)).status).toBe(409); // shares the last day
  expect((await ask('bob', 9, 10)).status).toBe(201); // day after is fine
});

test('two pending requests may overlap, but only one can be approved', async () => {
  const a = (await ask('alice', 5, 8)).body.data.request;
  const b = (await ask('bob', 7, 9)).body.data.request;
  expect((await act('owner', a._id, 'approve')).status).toBe(200);
  const second = await act('owner', b._id, 'approve');
  expect(second.status).toBe(409);
  expect((await BorrowRequest.findById(b._id)).status).toBe('pending');
});

test('cancelling an approved booking frees the dates', async () => {
  const a = (await ask('alice', 5, 8)).body.data.request;
  await act('owner', a._id, 'approve');
  await act('alice', a._id, 'cancel');
  expect((await ask('bob', 5, 8)).status).toBe(201);
});

test('duplicate open request by the same borrower is blocked; allowed after cancel', async () => {
  const a = (await ask('alice', 5, 8)).body.data.request;
  expect((await ask('alice', 6, 7)).status).toBe(409);
  await act('alice', a._id, 'cancel');
  expect((await ask('alice', 6, 7)).status).toBe(201);
});

test('owner cannot borrow own item; rejected request frees nothing and cannot be revived', async () => {
  expect((await ask('owner', 5, 6)).status).toBe(403);
  const a = (await ask('alice', 5, 6)).body.data.request;
  await act('owner', a._id, 'reject');
  expect((await act('owner', a._id, 'approve')).status).toBe(409);
});

test('item detail exposes booked ranges (no names) and loan state; list hides loaned items from "available"', async () => {
  const a = (await ask('alice', 0, 3)).body.data.request;
  await act('owner', a._id, 'approve');
  await act('owner', a._id, 'handover');
  const detail = (await request(app).get(`/api/items/${item._id}`)).body.data.item;
  expect(detail.bookedRanges).toHaveLength(1);
  expect(detail.bookedRanges[0].borrower).toBeUndefined();
  expect(detail.onLoan).toBe(true);
  expect(detail.available).toBe(false);
  expect((await request(app).get('/api/items?available=true')).body.data.items).toHaveLength(0);
});

test('incoming and outgoing lists are scoped to the right user', async () => {
  await ask('alice', 5, 6);
  const out = (await request(app).get('/api/requests/outgoing').set('Authorization', `Bearer ${T.alice}`)).body.data.requests;
  const inc = (await request(app).get('/api/requests/incoming').set('Authorization', `Bearer ${T.owner}`)).body.data.requests;
  const bobOut = (await request(app).get('/api/requests/outgoing').set('Authorization', `Bearer ${T.bob}`)).body.data.requests;
  expect(out).toHaveLength(1); expect(inc).toHaveLength(1); expect(bobOut).toHaveLength(0);
  expect(inc[0].borrower.email).toBeUndefined();
});
