// Stage A unit tests: messaging, privacy, blocking, moderation, meetup coordination, conversation reports.
process.env.JWT_SECRET = 'test-secret';
import request from 'supertest';
import jwt from 'jsonwebtoken';
import { jest } from '@jest/globals';
import app from '../src/app.js';
import User from '../src/models/User.js';
import Item from '../src/models/Item.js';
import BorrowRequest from '../src/models/BorrowRequest.js';
import Conversation from '../src/models/Conversation.js';
import Message from '../src/models/Message.js';
import Notification from '../src/models/Notification.js';
import Report from '../src/models/Report.js';
import { checkMessageContent } from '../src/utils/moderation.js';
import { canSharePhone, contactForRequest, isValidPhone } from '../src/utils/contactPrivacy.js';

const OWNER = '64b000000000000000000001';
const BORROWER = '64b000000000000000000002';
const STRANGER = '64b000000000000000000003';
const ITEM = '64b0000000000000000000a1';
const REQ = '64b0000000000000000000b1';
const CONV = '64b0000000000000000000c1';
const auth = (id) => ({ Authorization: `Bearer ${jwt.sign({ id }, 'test-secret')}` });

const mockPopulateChain = (value) => {
  const obj = {
    populate: () => obj,
    then: (res, rej) => Promise.resolve(value).then(res, rej),
  };
  return obj;
};

beforeEach(() => {
  jest.spyOn(User, 'findById').mockImplementation(async (id) => ({
    _id: id,
    name: id === OWNER ? 'Meera' : 'Aarav',
    role: 'student',
    isSuspended: false,
    blockedUsers: [],
  }));
  jest.spyOn(Notification, 'create').mockResolvedValue({});
  jest.spyOn(Notification, 'findOne').mockResolvedValue(null);
});
afterEach(() => jest.restoreAllMocks());

describe('contactPrivacy helper', () => {
  test('never exposes phone when phoneShare is never', () => {
    const u = { phone: '+919876543210', phoneShare: 'never' };
    expect(canSharePhone(u, 'approved')).toBe(false);
    expect(contactForRequest(u, 'approved')).toBeNull();
  });

  test('exposes phone only during approved, active, or return_requested when opted in', () => {
    const u = { phone: '+919876543210', phoneShare: 'after_approval' };
    expect(canSharePhone(u, 'pending')).toBe(false);
    expect(canSharePhone(u, 'approved')).toBe(true);
    expect(canSharePhone(u, 'active')).toBe(true);
    expect(canSharePhone(u, 'return_requested')).toBe(true);
    expect(canSharePhone(u, 'completed')).toBe(false);
    expect(canSharePhone(u, 'cancelled')).toBe(false);
    expect(canSharePhone(u, 'rejected')).toBe(false);
    expect(contactForRequest(u, 'active')).toEqual({ phone: '+919876543210' });
  });

  test('validates phone formats', () => {
    expect(isValidPhone('')).toBe(true);
    expect(isValidPhone('+919876543210')).toBe(true);
    expect(isValidPhone('98765 43210')).toBe(true);
    expect(isValidPhone('abc')).toBe(false);
    expect(isValidPhone('123')).toBe(false);
  });
});

describe('moderation helper', () => {
  test('allows normal campus chat', () => {
    expect(checkMessageContent('Hi! Can I pick this up after my 4 PM lab?')).toEqual({ ok: true });
  });
  test('blocks profanity', () => {
    expect(checkMessageContent('you idiot')).toMatchObject({ ok: false });
  });
  test('blocks spammy multiple links', () => {
    expect(checkMessageContent('https://a.com https://b.com https://c.com')).toMatchObject({ ok: false });
  });
  test('blocks empty message', () => {
    expect(checkMessageContent('   ')).toMatchObject({ ok: false });
  });
});

describe('Conversations API security rules', () => {
  test('cannot start conversation with yourself -> 400', async () => {
    jest.spyOn(Item, 'findOne').mockResolvedValue({ _id: ITEM, owner: OWNER, status: 'active' });
    const res = await request(app).post('/api/conversations').set(auth(OWNER)).send({ itemId: ITEM });
    expect(res.status).toBe(400);
    expect(res.body.message).toMatch(/yourself/);
  });

  test('blocked user cannot start conversation -> 403', async () => {
    jest.spyOn(Item, 'findOne').mockResolvedValue({ _id: ITEM, owner: OWNER, status: 'active' });
    jest.spyOn(User, 'findById').mockImplementation(async (id) => ({
      _id: id,
      role: 'student',
      isSuspended: false,
      blockedUsers: String(id) === OWNER ? [BORROWER] : [],
    }));
    const res = await request(app).post('/api/conversations').set(auth(BORROWER)).send({ itemId: ITEM });
    expect(res.status).toBe(403);
    expect(res.body.message).toMatch(/blocked/);
  });

  test('stranger cannot read messages -> 403', async () => {
    jest.spyOn(Conversation, 'findById').mockReturnValue(mockPopulateChain({
      _id: CONV,
      participants: [{ _id: OWNER, name: 'Meera' }, { _id: BORROWER, name: 'Aarav' }],
      item: { _id: ITEM, title: 'Calc' },
      request: null,
    }));
    const res = await request(app).get(`/api/conversations/${CONV}/messages`).set(auth(STRANGER));
    expect(res.status).toBe(403);
  });

  test('getMessages strips phone from participants and hides when request not approved', async () => {
    jest.spyOn(Conversation, 'findById').mockReturnValue(mockPopulateChain({
      _id: CONV,
      participants: [
        { _id: OWNER, name: 'Meera', phone: '+919876543210', phoneShare: 'after_approval' },
        { _id: BORROWER, name: 'Aarav', phone: '+919876500000', phoneShare: 'after_approval' },
      ],
      item: { _id: ITEM, title: 'Calc' },
      request: { _id: REQ, status: 'completed' },
      toJSON() { return { ...this }; },
    }));
    jest.spyOn(Message, 'find').mockReturnValue({ sort: () => ({ limit: async () => [] }) });

    const res = await request(app).get(`/api/conversations/${CONV}/messages`).set(auth(BORROWER));
    expect(res.status).toBe(200);
    expect(res.body.data.conversation.otherContact).toBeNull();
    expect(res.body.data.conversation.otherUser.phone).toBeUndefined();
    expect(res.body.data.conversation.participants.every((p) => p.phone === undefined)).toBe(true);
    expect(res.body.data.conversation.readOnly).toBe(true);
  });

  test('cannot send message in read-only closed request -> 409', async () => {
    jest.spyOn(Conversation, 'findById').mockReturnValue(mockPopulateChain({
      _id: CONV,
      participants: [OWNER, BORROWER],
      item: { _id: ITEM, title: 'Calc' },
      request: { _id: REQ, status: 'completed' },
    }));
    const res = await request(app).post(`/api/conversations/${CONV}/messages`).set(auth(BORROWER)).send({ text: 'Hello?' });
    expect(res.status).toBe(409);
    expect(res.body.message).toMatch(/read-only/);
  });

  test('sending message groups unread notifications instead of spamming', async () => {
    const save = jest.fn().mockResolvedValue({});
    const existingNotif = { message: 'old', createdAt: new Date(0), save };
    jest.spyOn(Notification, 'findOne').mockResolvedValue(existingNotif);
    jest.spyOn(Conversation, 'findById').mockReturnValue(mockPopulateChain({
      _id: CONV,
      participants: [OWNER, BORROWER],
      item: { _id: ITEM, title: 'Calc' },
      request: { _id: REQ, status: 'active' },
      save: jest.fn().mockResolvedValue({}),
    }));
    jest.spyOn(Message, 'create').mockResolvedValue({ _id: 'm1', text: 'Second msg', createdAt: new Date() });

    const res = await request(app).post(`/api/conversations/${CONV}/messages`).set(auth(BORROWER)).send({ text: 'Second msg' });
    expect(res.status).toBe(201);
    expect(Notification.create).not.toHaveBeenCalled();
    expect(save).toHaveBeenCalled();
    expect(existingNotif.message).toMatch(/New messages/);
  });

  test('reporting a conversation attaches last 20 messages as evidence', async () => {
    jest.spyOn(Conversation, 'findById').mockReturnValue(mockPopulateChain({
      _id: CONV,
      participants: [{ _id: OWNER, name: 'Meera' }, { _id: BORROWER, name: 'Aarav' }],
      item: ITEM,
    }));
    jest.spyOn(Message, 'find').mockReturnValue({
      sort: () => ({
        limit: async () => [{ sender: OWNER, text: 'hello', kind: 'user', createdAt: new Date() }],
      }),
    });
    const createReport = jest.spyOn(Report, 'create').mockImplementation(async (d) => d);

    const res = await request(app).post(`/api/conversations/${CONV}/report`).set(auth(BORROWER)).send({ reason: 'harassment', details: 'Rude' });
    expect(res.status).toBe(201);
    expect(createReport.mock.calls[0][0].targetType).toBe('conversation');
    expect(createReport.mock.calls[0][0].evidence).toHaveLength(1);
    expect(createReport.mock.calls[0][0].evidence[0].senderName).toBe('Meera');
  });
});

describe('Meet-up coordination validation', () => {
  const start = new Date('2026-12-26T00:00:00.000Z');
  const end = new Date('2026-12-29T00:00:00.000Z');

  test('rejects meet-up date outside loan window -> 400', async () => {
    jest.spyOn(BorrowRequest, 'findById').mockResolvedValue({
      _id: REQ, owner: OWNER, borrower: BORROWER, item: ITEM, itemTitle: 'Calc',
      status: 'approved', startDate: start, endDate: end, save: jest.fn(),
    });
    const res = await request(app).patch(`/api/requests/${REQ}/meetup`).set(auth(BORROWER)).send({
      action: 'propose', place: 'Main Library', time: '2027-01-05T10:00:00.000Z',
    });
    expect(res.status).toBe(400);
    expect(res.body.errors.time).toBeDefined();
  });

  test('proposer cannot accept their own meet-up -> 403', async () => {
    jest.spyOn(BorrowRequest, 'findById').mockResolvedValue({
      _id: REQ, owner: OWNER, borrower: BORROWER, item: ITEM, itemTitle: 'Calc',
      status: 'approved', startDate: start, endDate: end,
      meetup: { place: 'Library', time: start, proposedBy: BORROWER, status: 'proposed' },
      save: jest.fn(),
    });
    const res = await request(app).patch(`/api/requests/${REQ}/meetup`).set(auth(BORROWER)).send({ action: 'accept' });
    expect(res.status).toBe(403);
  });
});
