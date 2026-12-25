// Borrow request endpoint rules, with database calls stubbed.
process.env.JWT_SECRET = 'test-secret';
import request from 'supertest';
import jwt from 'jsonwebtoken';
import { jest } from '@jest/globals';
import app from '../src/app.js';
import User from '../src/models/User.js';
import Item from '../src/models/Item.js';
import BorrowRequest from '../src/models/BorrowRequest.js';
import Notification from '../src/models/Notification.js';
import Conversation from '../src/models/Conversation.js';
import Message from '../src/models/Message.js';

const OWNER = '64b000000000000000000001', BORROWER = '64b000000000000000000002', STRANGER = '64b000000000000000000003';
const ITEM = '64b0000000000000000000a1', REQ = '64b0000000000000000000b1';
const auth = (id) => ({ Authorization: `Bearer ${jwt.sign({ id }, 'test-secret')}` });
const day = (n) => { const d = new Date(); d.setUTCHours(0, 0, 0, 0); d.setUTCDate(d.getUTCDate() + n); return d; };
const iso = (d) => d.toISOString().slice(0, 10);

const liveItem = (extra = {}) => ({ _id: ITEM, owner: OWNER, status: 'active', isAvailable: true, pricePerDay: 10, availableFrom: day(-5), availableTo: day(60), ...extra });
const body = (extra = {}) => ({ itemId: ITEM, startDate: iso(day(5)), endDate: iso(day(8)), message: 'hi', ...extra });

beforeEach(() => {
  jest.spyOn(User, 'findById').mockImplementation(async (id) => ({ _id: id, role: 'student', isSuspended: false, blockedUsers: [] }));
  jest.spyOn(Item, 'updateOne').mockResolvedValue({});
  jest.spyOn(Notification, 'create').mockResolvedValue({});
  jest.spyOn(Conversation, 'findOne').mockResolvedValue({ _id: '64b0000000000000000000c1', request: null, save: jest.fn().mockResolvedValue({}) });
  jest.spyOn(Message, 'create').mockResolvedValue({ _id: '64b0000000000000000000d1', createdAt: new Date() });
});
afterEach(() => jest.restoreAllMocks());

describe('POST /api/requests', () => {
  test('requires login', async () => expect((await request(app).post('/api/requests').send(body())).status).toBe(401));
  test('invalid item id -> 400', async () => expect((await request(app).post('/api/requests').set(auth(BORROWER)).send(body({ itemId: 'abc' }))).status).toBe(400));
  test('item not found -> 404', async () => {
    jest.spyOn(Item, 'findOne').mockResolvedValue(null);
    expect((await request(app).post('/api/requests').set(auth(BORROWER)).send(body())).status).toBe(404);
  });
  test('cannot borrow your own item -> 403', async () => {
    jest.spyOn(Item, 'findOne').mockResolvedValue(liveItem());
    const res = await request(app).post('/api/requests').set(auth(OWNER)).send(body());
    expect(res.status).toBe(403);
    expect(res.body.message).toMatch(/own item/);
  });
  test('paused listing -> 409', async () => {
    jest.spyOn(Item, 'findOne').mockResolvedValue(liveItem({ isAvailable: false }));
    expect((await request(app).post('/api/requests').set(auth(BORROWER)).send(body())).status).toBe(409);
  });
  const badDates = [
    ['start in the past', { startDate: iso(day(-2)), endDate: iso(day(3)) }, 'startDate'],
    ['end before start', { startDate: iso(day(8)), endDate: iso(day(5)) }, 'endDate'],
    ['after availability window', { startDate: iso(day(50)), endDate: iso(day(70)) }, 'endDate'],
  ];
  test.each(badDates)('rejects %s -> 400', async (_l, patch, field) => {
    jest.spyOn(Item, 'findOne').mockResolvedValue(liveItem());
    const res = await request(app).post('/api/requests').set(auth(BORROWER)).send(body(patch));
    expect(res.status).toBe(400);
    expect(res.body.errors[field]).toBeDefined();
  });
  test('start before the owner\'s lending window -> 400', async () => {
    jest.spyOn(Item, 'findOne').mockResolvedValue(liveItem({ availableFrom: day(10) }));
    const res = await request(app).post('/api/requests').set(auth(BORROWER)).send(body()); // starts day 5
    expect(res.status).toBe(400);
    expect(res.body.errors.startDate).toMatch(/not available that early/);
  });
  test('dates overlapping an approved booking -> 409', async () => {
    jest.spyOn(Item, 'findOne').mockResolvedValue(liveItem());
    jest.spyOn(BorrowRequest, 'exists').mockResolvedValueOnce({ _id: 'x' });
    const res = await request(app).post('/api/requests').set(auth(BORROWER)).send(body());
    expect(res.status).toBe(409);
    expect(res.body.message).toMatch(/already booked/);
  });
  test('duplicate open request by same borrower -> 409', async () => {
    jest.spyOn(Item, 'findOne').mockResolvedValue(liveItem());
    jest.spyOn(BorrowRequest, 'exists').mockResolvedValueOnce(null).mockResolvedValueOnce({ _id: 'dupe' });
    const res = await request(app).post('/api/requests').set(auth(BORROWER)).send(body());
    expect(res.status).toBe(409);
    expect(res.body.message).toMatch(/already have an open request/);
  });
  test('valid request is created as pending with history and price snapshot', async () => {
    jest.spyOn(Item, 'findOne').mockResolvedValue(liveItem());
    jest.spyOn(BorrowRequest, 'exists').mockResolvedValue(null);
    const create = jest.spyOn(BorrowRequest, 'create').mockImplementation(async (d) => d);
    const res = await request(app).post('/api/requests').set(auth(BORROWER)).send(body());
    expect(res.status).toBe(201);
    const saved = create.mock.calls[0][0];
    expect(saved).toMatchObject({ borrower: BORROWER, owner: OWNER, pricePerDay: 10 });
    expect(saved.history[0].status).toBe('pending');
    expect(Item.updateOne).toHaveBeenCalled(); // popularity counter
  });
  test('role is not taken from the body: borrower id always comes from the token', async () => {
    jest.spyOn(Item, 'findOne').mockResolvedValue(liveItem());
    jest.spyOn(BorrowRequest, 'exists').mockResolvedValue(null);
    const create = jest.spyOn(BorrowRequest, 'create').mockImplementation(async (d) => d);
    await request(app).post('/api/requests').set(auth(BORROWER)).send(body({ borrower: STRANGER, status: 'approved' }));
    expect(create.mock.calls[0][0].borrower).toBe(BORROWER);
    expect(create.mock.calls[0][0].status).toBeUndefined();
  });
});

describe('PATCH /api/requests/:id/status', () => {
  const stored = (status, extra = {}) => ({ _id: REQ, item: ITEM, owner: OWNER, borrower: BORROWER, status, startDate: day(5), endDate: day(8), pricePerDay: 10, ...extra });
  const patch = (id, action) => request(app).patch(`/api/requests/${REQ}/status`).set(auth(id)).send({ action });

  test('requires login', async () => expect((await request(app).patch(`/api/requests/${REQ}/status`).send({ action: 'approve' })).status).toBe(401));
  test('unknown action -> 400', async () => expect((await patch(OWNER, 'teleport')).status).toBe(400));
  test('missing request -> 404', async () => { jest.spyOn(BorrowRequest, 'findById').mockResolvedValue(null); expect((await patch(OWNER, 'approve')).status).toBe(404); });
  test('a stranger gets 403', async () => { jest.spyOn(BorrowRequest, 'findById').mockResolvedValue(stored('pending')); expect((await patch(STRANGER, 'approve')).status).toBe(403); });
  test('borrower cannot approve their own request -> 403', async () => { jest.spyOn(BorrowRequest, 'findById').mockResolvedValue(stored('pending')); expect((await patch(BORROWER, 'approve')).status).toBe(403); });
  test('owner cannot mark returned before handover -> 409', async () => { jest.spyOn(BorrowRequest, 'findById').mockResolvedValue(stored('approved')); expect((await patch(OWNER, 'complete')).status).toBe(409); });
  test('approve is blocked when dates now overlap another approved booking -> 409', async () => {
    jest.spyOn(BorrowRequest, 'findById').mockResolvedValue(stored('pending'));
    jest.spyOn(Item, 'findOne').mockResolvedValue(liveItem());
    jest.spyOn(BorrowRequest, 'exists').mockResolvedValue({ _id: 'other' });
    const update = jest.spyOn(BorrowRequest, 'findOneAndUpdate');
    const res = await patch(OWNER, 'approve');
    expect(res.status).toBe(409);
    expect(update).not.toHaveBeenCalled(); // nothing was changed
  });
  test('approve succeeds when free, uses a conditional update and records history', async () => {
    jest.spyOn(BorrowRequest, 'findById').mockResolvedValue(stored('pending'));
    jest.spyOn(Item, 'findOne').mockResolvedValue(liveItem());
    jest.spyOn(BorrowRequest, 'exists').mockResolvedValue(null);
    const update = jest.spyOn(BorrowRequest, 'findOneAndUpdate').mockResolvedValue(stored('approved'));
    const res = await patch(OWNER, 'approve');
    expect(res.status).toBe(200);
    expect(update.mock.calls[0][0]).toMatchObject({ _id: REQ, status: 'pending' });
    expect(update.mock.calls[0][1]).toMatchObject({ status: 'approved' });
    expect(res.body.data.request.days).toBe(4);
    expect(res.body.data.request.total).toBe(40);
  });
  test('lost race (status changed in between) -> 409', async () => {
    jest.spyOn(BorrowRequest, 'findById').mockResolvedValue(stored('active'));
    jest.spyOn(BorrowRequest, 'findOneAndUpdate').mockResolvedValue(null);
    expect((await patch(OWNER, 'complete')).status).toBe(409);
  });
  test('approval is rolled back if a conflicting booking appeared meanwhile', async () => {
    jest.spyOn(BorrowRequest, 'findById').mockResolvedValue(stored('pending'));
    jest.spyOn(Item, 'findOne').mockResolvedValue(liveItem());
    jest.spyOn(BorrowRequest, 'exists').mockResolvedValueOnce(null).mockResolvedValueOnce({ _id: 'raced' });
    jest.spyOn(BorrowRequest, 'findOneAndUpdate').mockResolvedValue(stored('approved'));
    const revert = jest.spyOn(BorrowRequest, 'updateOne').mockResolvedValue({});
    const res = await patch(OWNER, 'approve');
    expect(res.status).toBe(409);
    expect(revert).toHaveBeenCalledWith({ _id: REQ, status: 'approved' }, expect.objectContaining({ status: 'pending' }));
  });
});

describe('notifications from the workflow', () => {
  const stored = (status) => ({ _id: REQ, item: ITEM, itemTitle: 'Calculator', owner: OWNER, borrower: BORROWER, status, startDate: day(5), endDate: day(8), pricePerDay: 10 });
  const run = async (who, action, from, to) => {
    jest.spyOn(BorrowRequest, 'findById').mockResolvedValue(stored(from));
    jest.spyOn(Item, 'findOne').mockResolvedValue(liveItem());
    jest.spyOn(BorrowRequest, 'exists').mockResolvedValue(null);
    jest.spyOn(BorrowRequest, 'findOneAndUpdate').mockResolvedValue(stored(to));
    return request(app).patch(`/api/requests/${REQ}/status`).set(auth(who)).send({ action });
  };
  const sent = () => Notification.create.mock.calls.map((c) => ({ user: String(c[0].user), type: c[0].type }));

  test('new request notifies the owner', async () => {
    jest.spyOn(Item, 'findOne').mockResolvedValue(liveItem({ title: 'Calculator' }));
    jest.spyOn(BorrowRequest, 'exists').mockResolvedValue(null);
    jest.spyOn(BorrowRequest, 'create').mockImplementation(async (d) => d);
    await request(app).post('/api/requests').set(auth(BORROWER)).send(body());
    expect(sent()).toEqual([{ user: OWNER, type: 'request_received' }]);
  });
  test('approve notifies the borrower', async () => { await run(OWNER, 'approve', 'pending', 'approved'); expect(sent()).toEqual([{ user: BORROWER, type: 'request_approved' }]); });
  test('reject notifies the borrower', async () => { await run(OWNER, 'reject', 'pending', 'rejected'); expect(sent()).toEqual([{ user: BORROWER, type: 'request_rejected' }]); });
  test('borrower cancel notifies the owner', async () => { await run(BORROWER, 'cancel', 'pending', 'cancelled'); expect(sent()).toEqual([{ user: OWNER, type: 'request_cancelled' }]); });
  test('owner cancel notifies the borrower', async () => { await run(OWNER, 'cancel', 'approved', 'cancelled'); expect(sent()).toEqual([{ user: BORROWER, type: 'request_cancelled' }]); });
  test('request_return notifies the owner', async () => { await run(BORROWER, 'request_return', 'active', 'return_requested'); expect(sent()).toEqual([{ user: OWNER, type: 'return_requested' }]); });
  test('complete notifies BOTH parties', async () => {
    await run(OWNER, 'complete', 'return_requested', 'completed');
    expect(sent().map((n) => n.user).sort()).toEqual([BORROWER, OWNER].sort());
  });
  test('a rejected action sends no notification', async () => { await run(BORROWER, 'approve', 'pending', 'approved'); expect(Notification.create).not.toHaveBeenCalled(); });
  test('a failing notification does not fail the action', async () => {
    Notification.create.mockRejectedValue(new Error('db down'));
    expect((await run(OWNER, 'approve', 'pending', 'approved')).status).toBe(200);
  });
});
