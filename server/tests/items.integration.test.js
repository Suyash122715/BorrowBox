// Marketplace behaviour against an in-memory MongoDB (needs mongodb-memory-server's binary download).
process.env.JWT_SECRET = 'test-secret';
import request from 'supertest';
import mongoose from 'mongoose';
import { startTestDb, stopTestDb } from './helpers/db.js';
import app from '../src/app.js';
import User from '../src/models/User.js';
import Item from '../src/models/Item.js';

let owner, other, ownerToken, otherToken;
const day = (n) => new Date(Date.now() + n * 864e5);
const mk = (o, extra = {}) => ({ owner: o._id, title: 'Item', description: 'A long enough description', category: 'Books', condition: 'Good', location: 'Library', images: ['/uploads/a.jpg'], availableFrom: day(-1), availableTo: day(30), ...extra });
const login = async (u) => (await request(app).post('/api/auth/login').send({ email: u.email, password: 'Passw0rd1' })).body.data.token;

beforeAll(startTestDb, 120000);
afterAll(stopTestDb);
beforeEach(async () => {
  await Promise.all([User.deleteMany({}), Item.deleteMany({})]);
  owner = await User.create({ name: 'Owner One', email: 'o@x.com', password: 'Passw0rd1', college: 'Alpha College', department: 'CSE', year: 2 });
  other = await User.create({ name: 'Other Two', email: 't@x.com', password: 'Passw0rd1', college: 'Beta College', department: 'ECE', year: 3 });
  ownerToken = await login(owner); otherToken = await login(other);
});

test('search, category, price and condition filters', async () => {
  await Item.create([mk(owner, { title: 'Casio Calculator', category: 'Academic Tools', pricePerDay: 0 }), mk(owner, { title: 'Maths Book', pricePerDay: 5 }), mk(other, { title: 'Racket', category: 'Sports', pricePerDay: 20, condition: 'Fair' })]);
  const get = async (qs) => (await request(app).get(`/api/items?${qs}`)).body;
  expect((await get('q=calc')).data.items).toHaveLength(1);
  expect((await get('category=Sports')).data.items).toHaveLength(1);
  expect((await get('free=true')).data.items).toHaveLength(1);
  expect((await get('minPrice=5&maxPrice=10')).data.items).toHaveLength(1);
  expect((await get('condition=Fair')).data.items[0].title).toBe('Racket');
  expect((await get('q=.*')).data.items).toHaveLength(0); // regex characters are escaped, not executed
});

test('sorting and pagination', async () => {
  await Item.create([5, 1, 9].map((p, i) => mk(owner, { title: `Item ${i}`, pricePerDay: p })));
  const asc = (await request(app).get('/api/items?sort=price_asc')).body.data.items.map((i) => i.pricePerDay);
  expect(asc).toEqual([1, 5, 9]);
  const page = await request(app).get('/api/items?limit=2&page=2');
  expect(page.body.data.items).toHaveLength(1);
  expect(page.body.meta).toMatchObject({ total: 3, pages: 2, page: 2 });
});

test('availability filter hides expired and paused items', async () => {
  await Item.create([mk(owner, { title: 'Live' }), mk(owner, { title: 'Expired', availableTo: day(-1) }), mk(owner, { title: 'Paused', isAvailable: false })]);
  const res = await request(app).get('/api/items?available=true');
  expect(res.body.data.items.map((i) => i.title)).toEqual(['Live']);
});

test('campus filter returns only that college', async () => {
  await Item.create([mk(owner, { title: 'Alpha thing' }), mk(other, { title: 'Beta thing' })]);
  const res = await request(app).get('/api/items?college=Alpha College');
  expect(res.body.data.items.map((i) => i.title)).toEqual(['Alpha thing']);
});

test('removed items vanish from list and detail; owner-only edit/delete', async () => {
  const it = await Item.create(mk(owner));
  expect((await request(app).delete(`/api/items/${it._id}`).set('Authorization', `Bearer ${otherToken}`)).status).toBe(403);
  expect((await request(app).delete(`/api/items/${it._id}`).set('Authorization', `Bearer ${ownerToken}`)).status).toBe(200);
  expect((await request(app).get(`/api/items/${it._id}`)).status).toBe(404);
  expect((await request(app).get('/api/items')).body.data.items).toHaveLength(0);
  expect((await Item.findById(it._id)).status).toBe('removed'); // history preserved
});

test('listing detail increments views and hides owner email', async () => {
  const it = await Item.create(mk(owner));
  const res = await request(app).get(`/api/items/${it._id}`);
  expect(res.body.data.item.views).toBe(1);
  expect(res.body.data.item.owner.email).toBeUndefined();
});

test('create with an image persists and /mine returns it', async () => {
  const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR4nGP4z8DwHwAFAAH/q842iQAAAABJRU5ErkJggg==', 'base64');
  const res = await request(app).post('/api/items').set('Authorization', `Bearer ${ownerToken}`)
    .field({ title: 'New Thing', description: 'Description long enough', category: 'Books', condition: 'Good', lendingType: 'paid', pricePerDay: '10', location: 'Lib', availableFrom: '2026-12-15', availableTo: '2026-12-30' })
    .attach('images', png, { filename: 'p.png', contentType: 'image/png' });
  expect(res.status).toBe(201);
  expect((await request(app).get('/api/items/mine').set('Authorization', `Bearer ${ownerToken}`)).body.data.items).toHaveLength(1);
});

test('listings of suspended members are hidden from the marketplace', async () => {
  await Item.create([mk(owner, { title: 'Visible' }), mk(other, { title: 'Hidden' })]);
  await User.updateOne({ _id: other._id }, { isSuspended: true });
  const res = await request(app).get('/api/items');
  expect(res.body.data.items.map((i) => i.title)).toEqual(['Visible']);
});
