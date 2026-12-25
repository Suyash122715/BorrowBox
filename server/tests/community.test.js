// Reviews, wishlist, reports and notifications. Database calls are stubbed.
process.env.JWT_SECRET = 'test-secret';
import request from 'supertest';
import jwt from 'jsonwebtoken';
import { jest } from '@jest/globals';
import app from '../src/app.js';
import User from '../src/models/User.js';
import Item from '../src/models/Item.js';
import BorrowRequest from '../src/models/BorrowRequest.js';
import Review from '../src/models/Review.js';
import Notification from '../src/models/Notification.js';
import Wishlist from '../src/models/Wishlist.js';
import Report from '../src/models/Report.js';

const OWNER = '64b000000000000000000001', BORROWER = '64b000000000000000000002', STRANGER = '64b000000000000000000003';
const REQ = '64b0000000000000000000b1', ITEM = '64b0000000000000000000a1';
const auth = (id) => ({ Authorization: `Bearer ${jwt.sign({ id }, 'test-secret')}` });
const done = (status = 'completed') => ({ _id: REQ, item: ITEM, owner: OWNER, borrower: BORROWER, status });

beforeEach(() => {
  jest.spyOn(User, 'findById').mockImplementation(async (id) => ({ _id: id, role: 'student', isSuspended: false, name: 'Tester' }));
  jest.spyOn(Notification, 'create').mockResolvedValue({});
});
afterEach(() => jest.restoreAllMocks());

describe('reviews', () => {
  const post = (id, body) => request(app).post('/api/reviews').set(auth(id)).send({ requestId: REQ, rating: 5, comment: 'Great', ...body });
  beforeEach(() => {
    jest.spyOn(Review, 'aggregate').mockResolvedValue([{ avg: 4.5, count: 2 }]);
    jest.spyOn(User, 'updateOne').mockResolvedValue({});
  });
  test('requires login', async () => expect((await request(app).post('/api/reviews').send({})).status).toBe(401));
  test.each([[0], [6], [3.5], ['x']])('invalid rating %s -> 400', async (rating) => expect((await post(BORROWER, { rating })).status).toBe(400));
  test('missing transaction -> 404', async () => { jest.spyOn(BorrowRequest, 'findById').mockResolvedValue(null); expect((await post(BORROWER)).status).toBe(404); });
  test('someone outside the transaction -> 403', async () => { jest.spyOn(BorrowRequest, 'findById').mockResolvedValue(done()); expect((await post(STRANGER)).status).toBe(403); });
  test.each(['pending', 'approved', 'active', 'return_requested', 'rejected', 'cancelled'])('cannot review a %s transaction -> 409', async (status) => {
    jest.spyOn(BorrowRequest, 'findById').mockResolvedValue(done(status));
    expect((await post(BORROWER)).status).toBe(409);
  });
  test('borrower reviews the owner; rating is refreshed; reviewee is told', async () => {
    jest.spyOn(BorrowRequest, 'findById').mockResolvedValue(done());
    const create = jest.spyOn(Review, 'create').mockImplementation(async (d) => d);
    const res = await post(BORROWER);
    expect(res.status).toBe(201);
    expect(create.mock.calls[0][0]).toMatchObject({ reviewer: BORROWER, reviewee: OWNER, rating: 5 });
    expect(User.updateOne).toHaveBeenCalledWith({ _id: OWNER }, { ratingAvg: 4.5, ratingCount: 2 });
    expect(Notification.create.mock.calls[0][0]).toMatchObject({ user: OWNER, type: 'review_received' });
  });
  test('owner reviews the borrower', async () => {
    jest.spyOn(BorrowRequest, 'findById').mockResolvedValue(done());
    const create = jest.spyOn(Review, 'create').mockImplementation(async (d) => d);
    await post(OWNER);
    expect(create.mock.calls[0][0]).toMatchObject({ reviewer: OWNER, reviewee: BORROWER });
  });
  test('a second review of the same transaction -> 409 (unique index)', async () => {
    jest.spyOn(BorrowRequest, 'findById').mockResolvedValue(done());
    jest.spyOn(Review, 'create').mockRejectedValue(Object.assign(new Error('dup'), { code: 11000 }));
    const res = await post(BORROWER);
    expect(res.status).toBe(409);
    expect(res.body.message).toMatch(/already reviewed/);
  });
  test('reviewer and reviewee cannot be forged from the body', async () => {
    jest.spyOn(BorrowRequest, 'findById').mockResolvedValue(done());
    const create = jest.spyOn(Review, 'create').mockImplementation(async (d) => d);
    await post(BORROWER, { reviewer: STRANGER, reviewee: STRANGER });
    expect(create.mock.calls[0][0]).toMatchObject({ reviewer: BORROWER, reviewee: OWNER });
  });
});

describe('rating average is rounded to one decimal and resets to 0 with no reviews', () => {
  test('rounds', async () => {
    const { refreshRating } = await import('../src/controllers/reviewController.js');
    jest.spyOn(Review, 'aggregate').mockResolvedValue([{ avg: 4.3333, count: 3 }]);
    const upd = jest.spyOn(User, 'updateOne').mockResolvedValue({});
    await refreshRating(OWNER);
    expect(upd).toHaveBeenCalledWith({ _id: OWNER }, { ratingAvg: 4.3, ratingCount: 3 });
    Review.aggregate.mockResolvedValue([]);
    await refreshRating(OWNER);
    expect(upd).toHaveBeenLastCalledWith({ _id: OWNER }, { ratingAvg: 0, ratingCount: 0 });
  });
});

describe('wishlist', () => {
  test('requires login', async () => expect((await request(app).get('/api/wishlist')).status).toBe(401));
  test('save a missing item -> 404', async () => { jest.spyOn(Item, 'findOne').mockReturnValue({ select: async () => null }); expect((await request(app).post(`/api/wishlist/${ITEM}`).set(auth(BORROWER))).status).toBe(404); });
  test('save is an upsert for the logged-in user (no duplicates)', async () => {
    jest.spyOn(Item, 'findOne').mockReturnValue({ select: async () => ({ _id: ITEM }) });
    const up = jest.spyOn(Wishlist, 'updateOne').mockResolvedValue({});
    const res = await request(app).post(`/api/wishlist/${ITEM}`).set(auth(BORROWER));
    expect(res.status).toBe(201);
    expect(up.mock.calls[0][0]).toEqual({ user: BORROWER, item: ITEM });
    expect(up.mock.calls[0][2]).toEqual({ upsert: true });
  });
  test('unsave only deletes the caller\'s own entry', async () => {
    const del = jest.spyOn(Wishlist, 'deleteOne').mockResolvedValue({});
    expect((await request(app).delete(`/api/wishlist/${ITEM}`).set(auth(BORROWER))).status).toBe(200);
    expect(del).toHaveBeenCalledWith({ user: BORROWER, item: ITEM });
  });
});

describe('reports', () => {
  const post = (id, body) => request(app).post('/api/reports').set(auth(id)).send({ itemId: ITEM, reason: 'suspicious', details: 'Looks fake', ...body });
  test('requires login', async () => expect((await request(app).post('/api/reports').send({})).status).toBe(401));
  test('bad reason -> 400', async () => expect((await post(BORROWER, { reason: 'because' })).status).toBe(400));
  test('missing item -> 404', async () => { jest.spyOn(Item, 'findOne').mockResolvedValue(null); expect((await post(BORROWER)).status).toBe(404); });
  test('cannot report your own listing -> 403', async () => { jest.spyOn(Item, 'findOne').mockResolvedValue({ _id: ITEM, owner: OWNER }); expect((await post(OWNER)).status).toBe(403); });
  test('creates an open report from the token user', async () => {
    jest.spyOn(Item, 'findOne').mockResolvedValue({ _id: ITEM, owner: OWNER });
    const create = jest.spyOn(Report, 'create').mockImplementation(async (d) => d);
    const res = await post(BORROWER, { reporter: STRANGER, status: 'resolved' });
    expect(res.status).toBe(201);
    expect(create.mock.calls[0][0]).toMatchObject({ reporter: BORROWER, item: ITEM, reason: 'suspicious' });
    expect(create.mock.calls[0][0].status).toBeUndefined();
  });
  test('reporting the same listing twice -> 409', async () => {
    jest.spyOn(Item, 'findOne').mockResolvedValue({ _id: ITEM, owner: OWNER });
    jest.spyOn(Report, 'create').mockRejectedValue(Object.assign(new Error('dup'), { code: 11000 }));
    expect((await post(BORROWER)).status).toBe(409);
  });
});

describe('notifications', () => {
  test('requires login', async () => expect((await request(app).get('/api/notifications')).status).toBe(401));
  test('list returns the caller\'s notifications and unread count', async () => {
    const find = jest.spyOn(Notification, 'find').mockReturnValue({ sort: () => ({ limit: async () => [{ message: 'x' }] }) });
    jest.spyOn(Notification, 'countDocuments').mockResolvedValue(3);
    const res = await request(app).get('/api/notifications').set(auth(BORROWER));
    expect(res.body.data.unread).toBe(3);
    expect(find).toHaveBeenCalledWith({ user: BORROWER });
  });
  test('mark-read is scoped to the owner of the notification (others get 404)', async () => {
    const upd = jest.spyOn(Notification, 'findOneAndUpdate').mockResolvedValue(null);
    const res = await request(app).patch('/api/notifications/64b0000000000000000000c1/read').set(auth(STRANGER));
    expect(res.status).toBe(404);
    expect(upd.mock.calls[0][0]).toMatchObject({ user: STRANGER });
  });
  test('read-all only touches the caller\'s unread notifications', async () => {
    const upd = jest.spyOn(Notification, 'updateMany').mockResolvedValue({});
    expect((await request(app).patch('/api/notifications/read-all').set(auth(BORROWER))).status).toBe(200);
    expect(upd).toHaveBeenCalledWith({ user: BORROWER, read: false }, { read: true });
  });
});
