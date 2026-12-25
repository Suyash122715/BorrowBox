// Reviews, wishlist, reports, notifications and admin against a real (in-memory) MongoDB.
process.env.JWT_SECRET = 'test-secret';
import request from 'supertest';
import mongoose from 'mongoose';
import { startTestDb, stopTestDb } from './helpers/db.js';
import app from '../src/app.js';
import User from '../src/models/User.js';
import Item from '../src/models/Item.js';
import BorrowRequest from '../src/models/BorrowRequest.js';
import Review from '../src/models/Review.js';
import Notification from '../src/models/Notification.js';

let owner, alice, bob, admin, item, T = {};
const day = (n) => { const d = new Date(); d.setUTCHours(0, 0, 0, 0); d.setUTCDate(d.getUTCDate() + n); return d; };
const mkUser = (name, email, extra = {}) => User.create({ name, email, password: 'Passw0rd1', college: 'Alpha', department: 'CSE', year: 2, ...extra });
const login = async (u) => (await request(app).post('/api/auth/login').send({ email: u.email, password: 'Passw0rd1' })).body.data.token;
const as = (who) => ({ Authorization: `Bearer ${T[who]}` });

beforeAll(startTestDb, 120000);
afterAll(stopTestDb);
beforeEach(async () => {
  await Promise.all([User, Item, BorrowRequest, Review, Notification, mongoose.model('Wishlist'), mongoose.model('Report')].map((m) => m.deleteMany({})));
  [owner, alice, bob, admin] = await Promise.all([mkUser('Olive', 'o@x.com'), mkUser('Alice', 'a@x.com'), mkUser('Bob', 'b@x.com'), mkUser('Root', 'r@x.com', { role: 'admin' })]);
  T = { owner: await login(owner), alice: await login(alice), bob: await login(bob), admin: await login(admin) };
  item = await Item.create({ owner: owner._id, title: 'Calc', description: 'A long enough description', category: 'Books', condition: 'Good', location: 'Lib', images: ['/uploads/a.jpg'], availableFrom: day(-1), availableTo: day(60) });
});

const completedLoan = async () => {
  const r = (await request(app).post('/api/requests').set(as('alice')).send({ itemId: String(item._id), startDate: day(1).toISOString().slice(0, 10), endDate: day(2).toISOString().slice(0, 10) })).body.data.request;
  for (const [who, action] of [['owner', 'approve'], ['owner', 'handover'], ['alice', 'request_return'], ['owner', 'complete']]) {
    await request(app).patch(`/api/requests/${r._id}/status`).set(as(who)).send({ action });
  }
  return r._id;
};

test('lifecycle creates the expected notifications for both people', async () => {
  await completedLoan();
  const types = async (u) => (await Notification.find({ user: u._id }).sort({ createdAt: 1 })).map((n) => n.type);
  expect(await types(owner)).toEqual(['request_received', 'return_requested', 'completed']);
  expect(await types(alice)).toEqual(['request_approved', 'handed_over', 'completed']);
});

test('reviews: only after completion, once each, ratings average updates, profile shows stats', async () => {
  const id = (await request(app).post('/api/requests').set(as('alice')).send({ itemId: String(item._id), startDate: day(1).toISOString().slice(0, 10), endDate: day(2).toISOString().slice(0, 10) })).body.data.request._id;
  expect((await request(app).post('/api/reviews').set(as('alice')).send({ requestId: id, rating: 5 })).status).toBe(409); // not completed yet
  for (const [who, action] of [['owner', 'approve'], ['owner', 'handover'], ['alice', 'request_return'], ['owner', 'complete']]) await request(app).patch(`/api/requests/${id}/status`).set(as(who)).send({ action });
  expect((await request(app).post('/api/reviews').set(as('bob')).send({ requestId: id, rating: 5 })).status).toBe(403); // stranger
  expect((await request(app).post('/api/reviews').set(as('alice')).send({ requestId: id, rating: 4, comment: 'Good' })).status).toBe(201);
  expect((await request(app).post('/api/reviews').set(as('alice')).send({ requestId: id, rating: 5 })).status).toBe(409); // duplicate
  expect((await request(app).post('/api/reviews').set(as('owner')).send({ requestId: id, rating: 2 })).status).toBe(201); // other side may review once too
  const o = await User.findById(owner._id);
  expect(o).toMatchObject({ ratingAvg: 4, ratingCount: 1 });
  const profile = (await request(app).get(`/api/users/${owner._id}`).set(as('bob'))).body.data;
  expect(profile.stats).toMatchObject({ itemsListed: 1, completedLending: 1 });
  expect(profile.reviews).toHaveLength(1);
  expect(profile.user.email).toBeUndefined();
  const mine = (await request(app).get('/api/requests/outgoing').set(as('alice'))).body.data.requests[0];
  expect(mine.reviewed).toBe(true);
});

test('wishlist: save twice keeps one row, list returns items, unsave works, removed items skipped', async () => {
  await request(app).post(`/api/wishlist/${item._id}`).set(as('bob'));
  await request(app).post(`/api/wishlist/${item._id}`).set(as('bob'));
  expect((await request(app).get('/api/wishlist').set(as('bob'))).body.data.ids).toHaveLength(1);
  expect((await request(app).get('/api/wishlist').set(as('alice'))).body.data.ids).toHaveLength(0);
  await Item.updateOne({ _id: item._id }, { status: 'removed' });
  expect((await request(app).get('/api/wishlist').set(as('bob'))).body.data.items).toHaveLength(0);
  await Item.updateOne({ _id: item._id }, { status: 'active' });
  await request(app).delete(`/api/wishlist/${item._id}`).set(as('bob'));
  expect((await request(app).get('/api/wishlist').set(as('bob'))).body.data.ids).toHaveLength(0);
});

test('reports: one per person, admin can resolve with removal; listing disappears and owner is told', async () => {
  const send = (who) => request(app).post('/api/reports').set(as(who)).send({ itemId: String(item._id), reason: 'suspicious' });
  expect((await send('bob')).status).toBe(201);
  expect((await send('bob')).status).toBe(409);
  expect((await send('owner')).status).toBe(403);
  const list = (await request(app).get('/api/admin/reports').set(as('admin'))).body.data.reports;
  expect(list).toHaveLength(1);
  expect((await request(app).patch(`/api/admin/reports/${list[0]._id}`).set(as('admin')).send({ action: 'resolve', removeListing: true })).status).toBe(200);
  expect((await request(app).get(`/api/items/${item._id}`)).status).toBe(404);
  expect(await Notification.countDocuments({ user: owner._id, type: 'listing_removed' })).toBe(1);
  expect((await request(app).get('/api/admin/reports').set(as('admin'))).body.data.reports).toHaveLength(0);
});

test('admin: students are refused; suspending blocks login and existing tokens; reactivation restores access', async () => {
  expect((await request(app).get('/api/admin/users').set(as('bob'))).status).toBe(403);
  expect((await request(app).get('/api/admin/users?q=ali').set(as('admin'))).body.data.users.map((u) => u.name)).toEqual(['Alice']);
  expect((await request(app).patch(`/api/admin/users/${alice._id}/suspension`).set(as('admin')).send({ suspended: true })).status).toBe(200);
  expect((await request(app).get('/api/auth/me').set(as('alice'))).status).toBe(403);
  expect((await request(app).post('/api/auth/login').send({ email: 'a@x.com', password: 'Passw0rd1' })).status).toBe(403);
  expect((await request(app).patch(`/api/admin/users/${alice._id}/suspension`).set(as('admin')).send({ suspended: false })).status).toBe(200);
  expect((await request(app).get('/api/auth/me').set(as('alice'))).status).toBe(200);
  const stats = (await request(app).get('/api/admin/stats').set(as('admin'))).body.data;
  expect(stats).toMatchObject({ users: 4, activeItems: 1 });
});

test('notifications are private: others cannot mark yours read', async () => {
  await Notification.create({ user: owner._id, type: 'completed', message: 'x' });
  const n = await Notification.findOne({ user: owner._id });
  expect((await request(app).patch(`/api/notifications/${n._id}/read`).set(as('bob'))).status).toBe(404);
  expect((await request(app).patch(`/api/notifications/${n._id}/read`).set(as('owner'))).status).toBe(200);
  expect((await request(app).get('/api/notifications/unread-count').set(as('owner'))).body.data.unread).toBe(0);
});
