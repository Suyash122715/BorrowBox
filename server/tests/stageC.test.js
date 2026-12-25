// Stage C unit tests: wanted board, college domain trust helper, impact stats.
process.env.JWT_SECRET = 'test-secret';
import request from 'supertest';
import jwt from 'jsonwebtoken';
import { jest } from '@jest/globals';
import app from '../src/app.js';
import User from '../src/models/User.js';
import Item from '../src/models/Item.js';
import BorrowRequest from '../src/models/BorrowRequest.js';
import WantedPost from '../src/models/WantedPost.js';
import { isCollegeDomainMatch } from '../src/utils/trust.js';

const USER = '64b000000000000000000002';
const OTHER = '64b000000000000000000001';
const auth = (id) => ({ Authorization: `Bearer ${jwt.sign({ id }, 'test-secret')}` });
const day = (n) => { const d = new Date(); d.setUTCHours(0, 0, 0, 0); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };

beforeEach(() => {
  jest.spyOn(User, 'findById').mockImplementation(async (id) => ({ _id: id, name: 'Aarav', role: 'student', isSuspended: false, blockedUsers: [] }));
});
afterEach(() => jest.restoreAllMocks());

describe('college domain check', () => {
  const prev = process.env.ALLOWED_EMAIL_DOMAINS;
  afterAll(() => { process.env.ALLOWED_EMAIL_DOMAINS = prev; });

  test('matches configured domains and subdomains', () => {
    process.env.ALLOWED_EMAIL_DOMAINS = 'bmsit.in,edu';
    expect(isCollegeDomainMatch('student@bmsit.in')).toBe(true);
    expect(isCollegeDomainMatch('student@cs.bmsit.in')).toBe(true);
    expect(isCollegeDomainMatch('user@mit.edu')).toBe(true);
    expect(isCollegeDomainMatch('user@gmail.com')).toBe(false);
  });

  test('returns false when allowlist is empty', () => {
    process.env.ALLOWED_EMAIL_DOMAINS = '';
    expect(isCollegeDomainMatch('student@bmsit.in')).toBe(false);
  });
});

describe('Wanted board API', () => {
  test('POST /api/wanted requires login -> 401', async () => {
    const res = await request(app).post('/api/wanted').send({ title: 'Lab coat', category: 'Accessories', neededBy: day(3), campusArea: 'Library' });
    expect(res.status).toBe(401);
  });

  test('POST /api/wanted rejects past neededBy date -> 400', async () => {
    const res = await request(app).post('/api/wanted').set(auth(USER)).send({ title: 'Lab coat', category: 'Accessories', neededBy: day(-2), campusArea: 'Library' });
    expect(res.status).toBe(400);
    expect(res.body.errors.neededBy).toBeDefined();
  });

  test('DELETE /api/wanted/:id rejects non-owner -> 403', async () => {
    jest.spyOn(WantedPost, 'findById').mockResolvedValue({ _id: '64b0000000000000000000e1', requester: OTHER, status: 'open', save: jest.fn() });
    const res = await request(app).delete('/api/wanted/64b0000000000000000000e1').set(auth(USER));
    expect(res.status).toBe(403);
  });
});

describe('Impact stats API', () => {
  test('GET /api/stats computes real loansCompleted and totalDaysLent from DB', async () => {
    jest.spyOn(User, 'countDocuments').mockResolvedValue(12);
    jest.spyOn(Item, 'countDocuments').mockResolvedValue(20);
    jest.spyOn(BorrowRequest, 'find').mockReturnValue({
      select: async () => [
        { startDate: new Date('2026-12-01T00:00:00.000Z'), endDate: new Date('2026-12-03T00:00:00.000Z') }, // 3 days
        { startDate: new Date('2026-12-05T00:00:00.000Z'), endDate: new Date('2026-12-06T00:00:00.000Z') }, // 2 days
      ],
    });
    const res = await request(app).get('/api/stats');
    expect(res.status).toBe(200);
    expect(res.body.data).toMatchObject({ members: 12, activeMembers: 12, listings: 20, loansCompleted: 2, totalDaysLent: 5 });
  });
});
