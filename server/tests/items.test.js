// Item controller/validation tests that need no database: model lookups are stubbed.
process.env.JWT_SECRET = 'test-secret';
import request from 'supertest';
import jwt from 'jsonwebtoken';
import { jest } from '@jest/globals';
import app from '../src/app.js';
import User from '../src/models/User.js';
import Item from '../src/models/Item.js';

const fakeUser = (id, role = 'student') => ({ _id: id, role, isSuspended: false });
const tokenFor = (id) => jwt.sign({ id }, 'test-secret');
const A = '64b000000000000000000001'; // owner
const B = '64b000000000000000000002'; // another student
const ADMIN = '64b000000000000000000003';
const auth = (id) => ({ Authorization: `Bearer ${tokenFor(id)}` });

const goodBody = {
  title: 'Scientific Calculator', description: 'Works great, fresh batteries.', category: 'Academic Tools',
  condition: 'Good', lendingType: 'free', location: 'Library', availableFrom: '2026-12-15', availableTo: '2026-12-30',
};

beforeEach(() => {
  jest.spyOn(User, 'findById').mockImplementation(async (id) => ({ [A]: fakeUser(A), [B]: fakeUser(B), [ADMIN]: fakeUser(ADMIN, 'admin') })[id] || null);
});
afterEach(() => jest.restoreAllMocks());

describe('create listing: auth and validation', () => {
  test('requires login', async () => {
    expect((await request(app).post('/api/items').field('title', 'x')).status).toBe(401);
  });
  const bad = [
    ['short title', { title: 'ab' }, 'title'],
    ['short description', { description: 'short' }, 'description'],
    ['unknown category', { category: 'Weapons' }, 'category'],
    ['unknown condition', { condition: 'Broken' }, 'condition'],
    ['paid without price', { lendingType: 'paid' }, 'pricePerDay'],
    ['paid with zero price', { lendingType: 'paid', pricePerDay: '0' }, 'pricePerDay'],
    ['end before start', { availableTo: '2026-12-01' }, 'availableTo'],
    ['missing location', { location: '' }, 'location'],
  ];
  test.each(bad)('rejects %s', async (_l, patch, field) => {
    const req = request(app).post('/api/items').set(auth(A));
    Object.entries({ ...goodBody, ...patch }).forEach(([k, v]) => req.field(k, v));
    const res = await req;
    expect(res.status).toBe(400);
    expect(res.body.errors[field]).toBeDefined();
  });
  test('valid body without photos is rejected with an images error', async () => {
    const req = request(app).post('/api/items').set(auth(A));
    Object.entries(goodBody).forEach(([k, v]) => req.field(k, v));
    const res = await req;
    expect(res.status).toBe(400);
    expect(res.body.errors.images).toBeDefined();
  });
  test('non-image upload is rejected', async () => {
    const req = request(app).post('/api/items').set(auth(A));
    Object.entries(goodBody).forEach(([k, v]) => req.field(k, v));
    const res = await req.attach('images', Buffer.from('not an image'), { filename: 'a.txt', contentType: 'text/plain' });
    expect(res.status).toBe(400);
  });
});

describe('ownership rules', () => {
  const stored = (owner) => ({ _id: 'i1', owner, images: ['/uploads/a.jpg'], status: 'active', save: jest.fn(), set: jest.fn(), populate: jest.fn() });

  test('non-owner cannot edit (403)', async () => {
    jest.spyOn(Item, 'findOne').mockResolvedValue(stored(A));
    const req = request(app).put('/api/items/64b0000000000000000000aa').set(auth(B));
    Object.entries(goodBody).forEach(([k, v]) => req.field(k, v));
    expect((await req).status).toBe(403);
  });
  test('non-owner cannot delete (403)', async () => {
    jest.spyOn(Item, 'findOne').mockResolvedValue(stored(A));
    expect((await request(app).delete('/api/items/64b0000000000000000000aa').set(auth(B))).status).toBe(403);
  });
  test('owner delete is a soft delete', async () => {
    const item = stored(A);
    jest.spyOn(Item, 'findOne').mockResolvedValue(item);
    const res = await request(app).delete('/api/items/64b0000000000000000000aa').set(auth(A));
    expect(res.status).toBe(200);
    expect(item.status).toBe('removed');
    expect(item.save).toHaveBeenCalled();
  });
  test('admin may remove any listing', async () => {
    const item = stored(A);
    jest.spyOn(Item, 'findOne').mockResolvedValue(item);
    expect((await request(app).delete('/api/items/64b0000000000000000000aa').set(auth(ADMIN))).status).toBe(200);
  });
  test('deleting a missing/removed item gives 404', async () => {
    jest.spyOn(Item, 'findOne').mockResolvedValue(null);
    expect((await request(app).delete('/api/items/64b0000000000000000000aa').set(auth(A))).status).toBe(404);
  });
});

describe('Item model rules', () => {
  const base = { owner: A, title: 'Thing', description: 'A long enough description', category: 'Books', condition: 'Good', location: 'X', images: ['/uploads/a.jpg'], availableFrom: new Date('2026-12-10'), availableTo: new Date('2026-12-20') };
  test('valid item passes', () => expect(new Item(base).validateSync()).toBeUndefined());
  test('end before start fails', () => expect(new Item({ ...base, availableTo: new Date('2026-12-01') }).validateSync().errors.availableTo).toBeDefined());
  test('zero images fails', () => expect(new Item({ ...base, images: [] }).validateSync().errors.images).toBeDefined());
  test('six images fails', () => expect(new Item({ ...base, images: Array(6).fill('/uploads/a.jpg') }).validateSync().errors.images).toBeDefined());
  test('expired window is not available', () => expect(new Item({ ...base, availableTo: new Date('2020-01-01') }).available).toBe(false));
  test('paused listing is not available', () => expect(new Item({ ...base, availableTo: new Date('2099-01-01'), isAvailable: false }).available).toBe(false));
  test('live listing is available', () => expect(new Item({ ...base, availableTo: new Date('2099-01-01') }).available).toBe(true));
});
