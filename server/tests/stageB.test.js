// Stage B unit tests: overdue display state, duplicate-safe reminders, loan extensions, condition checks.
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
import { overdueInfo, assertExtensionAction } from '../src/utils/requestWorkflow.js';
import { classifyReminder, runDueReminders } from '../src/utils/reminders.js';

const OWNER = '64b000000000000000000001';
const BORROWER = '64b000000000000000000002';
const STRANGER = '64b000000000000000000003';
const ITEM = '64b0000000000000000000a1';
const REQ = '64b0000000000000000000b1';
const auth = (id) => ({ Authorization: `Bearer ${jwt.sign({ id }, 'test-secret')}` });
const day = (offset) => { const d = new Date('2026-12-25T00:00:00.000Z'); d.setUTCDate(d.getUTCDate() + offset); return d; };

beforeEach(() => {
  jest.spyOn(User, 'findById').mockImplementation(async (id) => ({ _id: id, name: 'Test', role: 'student', isSuspended: false, blockedUsers: [] }));
  jest.spyOn(Notification, 'create').mockResolvedValue({});
  jest.spyOn(Conversation, 'findOne').mockResolvedValue({ _id: '64b0000000000000000000c1', request: REQ, save: jest.fn().mockResolvedValue({}) });
  jest.spyOn(Message, 'create').mockResolvedValue({ _id: '64b0000000000000000000d1', createdAt: new Date() });
});
afterEach(() => jest.restoreAllMocks());

describe('overdueInfo helper', () => {
  test('computes overdue days only for active or return_requested past end date', () => {
    expect(overdueInfo('active', day(-3), day(0))).toEqual({ isOverdue: true, overdueDays: 3 });
    expect(overdueInfo('return_requested', day(-1), day(0))).toEqual({ isOverdue: true, overdueDays: 1 });
    expect(overdueInfo('active', day(0), day(0))).toEqual({ isOverdue: false, overdueDays: 0 });
    expect(overdueInfo('active', day(2), day(0))).toEqual({ isOverdue: false, overdueDays: 0 });
    expect(overdueInfo('completed', day(-5), day(0))).toEqual({ isOverdue: false, overdueDays: 0 });
  });
});

describe('due reminders & deduplication', () => {
  test('classifies due_tomorrow, due_today, and overdue', () => {
    expect(classifyReminder({ _id: REQ, itemTitle: 'Calc', status: 'active', endDate: day(1) }, day(0)).type).toBe('due_tomorrow');
    expect(classifyReminder({ _id: REQ, itemTitle: 'Calc', status: 'active', endDate: day(0) }, day(0)).type).toBe('due_today');
    expect(classifyReminder({ _id: REQ, itemTitle: 'Calc', status: 'active', endDate: day(-2) }, day(0)).type).toBe('overdue');
    expect(classifyReminder({ _id: REQ, itemTitle: 'Calc', status: 'active', endDate: day(3) }, day(0))).toBeNull();
  });

  test('does not send duplicate reminders when dedupeKey already exists', async () => {
    jest.spyOn(BorrowRequest, 'find').mockReturnValue({
      select: async () => [{ _id: REQ, itemTitle: 'Calc', borrower: BORROWER, owner: OWNER, status: 'active', endDate: day(1) }],
    });
    jest.spyOn(Notification, 'exists').mockResolvedValueOnce({ _id: 'existing' });
    const count = await runDueReminders(day(0));
    expect(count).toBe(0);
    expect(Notification.create).not.toHaveBeenCalled();
  });
});

describe('loan extensions', () => {
  test('assertExtensionAction enforces role and state', () => {
    expect(() => assertExtensionAction('request', 'active', 'none', 'borrower')).not.toThrow();
    expect(() => assertExtensionAction('request', 'active', 'none', 'owner')).toThrow(/Only the borrower/);
    expect(() => assertExtensionAction('request', 'approved', 'none', 'borrower')).toThrow(/active loans/);
    expect(() => assertExtensionAction('request', 'active', 'pending', 'borrower')).toThrow(/already pending/);
    expect(() => assertExtensionAction('approve', 'active', 'pending', 'owner')).not.toThrow();
    expect(() => assertExtensionAction('approve', 'active', 'pending', 'borrower')).toThrow(/Only the owner/);
  });

  test('POST /api/requests/:id/extend rejects conflicting booking -> 409', async () => {
    jest.spyOn(BorrowRequest, 'findById').mockResolvedValue({
      _id: REQ, owner: OWNER, borrower: BORROWER, item: ITEM, itemTitle: 'Calc',
      status: 'active', startDate: day(-2), endDate: day(1), extension: { status: 'none' }, history: [], save: jest.fn(),
    });
    jest.spyOn(Item, 'findOne').mockResolvedValue({ _id: ITEM, status: 'active', availableTo: day(30) });
    jest.spyOn(BorrowRequest, 'exists').mockResolvedValue({ _id: 'conflict' });

    const res = await request(app).post(`/api/requests/${REQ}/extend`).set(auth(BORROWER)).send({ newEndDate: day(4).toISOString().slice(0, 10) });
    expect(res.status).toBe(409);
    expect(res.body.message).toMatch(/overlap/);
  });

  test('PATCH /api/requests/:id/extend approves when no conflict', async () => {
    const reqDoc = {
      _id: REQ, owner: OWNER, borrower: BORROWER, item: ITEM, itemTitle: 'Calc',
      status: 'active', startDate: day(-2), endDate: day(1),
      extension: { status: 'pending', requestedEndDate: day(4) },
      history: [],
      save: jest.fn().mockResolvedValue({}),
      toJSON() { return { ...this }; },
    };
    jest.spyOn(BorrowRequest, 'findById').mockResolvedValue(reqDoc);
    jest.spyOn(BorrowRequest, 'exists').mockResolvedValue(null);

    const res = await request(app).patch(`/api/requests/${REQ}/extend`).set(auth(OWNER)).send({ action: 'approve' });
    expect(res.status).toBe(200);
    expect(reqDoc.extension.status).toBe('approved');
    expect(reqDoc.history[0].status).toBe('extension_approved');
  });

  test('stranger cannot request or approve extension -> 403', async () => {
    jest.spyOn(BorrowRequest, 'findById').mockResolvedValue({
      _id: REQ, owner: OWNER, borrower: BORROWER, item: ITEM, status: 'active', extension: { status: 'pending' },
    });
    expect((await request(app).patch(`/api/requests/${REQ}/extend`).set(auth(STRANGER)).send({ action: 'approve' })).status).toBe(403);
  });
});

describe('condition checks', () => {
  test('saves handover note and rejects stranger', async () => {
    const reqDoc = {
      _id: REQ, owner: OWNER, borrower: BORROWER, item: ITEM, itemTitle: 'Calc',
      status: 'approved', startDate: day(0), endDate: day(2), pricePerDay: 0,
      handoverCheck: { note: '', photos: [] }, returnCheck: { note: '', photos: [] },
      save: jest.fn().mockResolvedValue({}),
      toJSON() { return { ...this }; },
    };
    jest.spyOn(BorrowRequest, 'findById').mockResolvedValue(reqDoc);

    const forbidden = await request(app).post(`/api/requests/${REQ}/condition`).set(auth(STRANGER)).send({ stage: 'handover', note: 'x' });
    expect(forbidden.status).toBe(403);

    const ok = await request(app).post(`/api/requests/${REQ}/condition`).set(auth(OWNER)).send({ stage: 'handover', note: 'No scratches, case included' });
    expect(ok.status).toBe(200);
    expect(reqDoc.handoverCheck.note).toBe('No scratches, case included');
  });
});
