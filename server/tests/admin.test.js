// Admin authorization and moderation rules. Database calls are stubbed.
process.env.JWT_SECRET = 'test-secret';
import request from 'supertest';
import jwt from 'jsonwebtoken';
import { jest } from '@jest/globals';
import app from '../src/app.js';
import User from '../src/models/User.js';
import Item from '../src/models/Item.js';
import Report from '../src/models/Report.js';
import Notification from '../src/models/Notification.js';

const ADMIN = '64b000000000000000000010', STUDENT = '64b000000000000000000011', OTHER_ADMIN = '64b000000000000000000012', TARGET = '64b000000000000000000013';
const auth = (id) => ({ Authorization: `Bearer ${jwt.sign({ id }, 'test-secret')}` });
let target;

beforeEach(() => {
  target = { _id: TARGET, role: 'student', isSuspended: false, save: jest.fn() };
  const people = { [ADMIN]: { _id: ADMIN, role: 'admin', isSuspended: false, name: 'Admin' }, [STUDENT]: { _id: STUDENT, role: 'student', isSuspended: false }, [OTHER_ADMIN]: { _id: OTHER_ADMIN, role: 'admin', isSuspended: false, save: jest.fn() }, [TARGET]: target };
  jest.spyOn(User, 'findById').mockImplementation(async (id) => people[id] || null);
  jest.spyOn(Notification, 'create').mockResolvedValue({});
});
afterEach(() => jest.restoreAllMocks());

const routes = [
  ['get', '/api/admin/stats'], ['get', '/api/admin/users'], ['patch', `/api/admin/users/${TARGET}/suspension`], ['get', '/api/admin/items'],
  ['delete', '/api/admin/items/64b0000000000000000000a1'], ['get', '/api/admin/requests'], ['get', '/api/admin/reports'], ['patch', '/api/admin/reports/64b0000000000000000000d1'],
];

describe('every admin route is protected on the server', () => {
  test.each(routes)('%s %s without a token -> 401', async (method, url) => expect((await request(app)[method](url)).status).toBe(401));
  test.each(routes)('%s %s as a student -> 403', async (method, url) => expect((await request(app)[method](url).set(auth(STUDENT)).send({})).status).toBe(403));
  test('a suspended admin is locked out too', async () => {
    User.findById.mockImplementation(async (id) => ({ _id: id, role: 'admin', isSuspended: true }));
    expect((await request(app).get('/api/admin/stats').set(auth(ADMIN))).status).toBe(403);
  });
});

describe('suspension', () => {
  const patch = (id, body) => request(app).patch(`/api/admin/users/${id}/suspension`).set(auth(ADMIN)).send(body);
  test('requires a real boolean', async () => expect((await patch(TARGET, { suspended: 'yes' })).status).toBe(400));
  test('unknown user -> 404', async () => expect((await patch('64b0000000000000000000ff', { suspended: true })).status).toBe(404));
  test('admin cannot suspend themselves -> 400', async () => expect((await patch(ADMIN, { suspended: true })).status).toBe(400));
  test('admin cannot suspend another admin -> 403', async () => expect((await patch(OTHER_ADMIN, { suspended: true })).status).toBe(403));
  test('suspends a student', async () => {
    const res = await patch(TARGET, { suspended: true });
    expect(res.status).toBe(200);
    expect(target.isSuspended).toBe(true);
    expect(target.save).toHaveBeenCalled();
  });
  test('reactivates a student', async () => {
    target.isSuspended = true;
    expect((await patch(TARGET, { suspended: false })).status).toBe(200);
    expect(target.isSuspended).toBe(false);
  });
});

describe('listing removal and reports', () => {
  const liveItem = () => ({ _id: 'i1', owner: STUDENT, title: 'Calc', status: 'active', save: jest.fn() });
  test('admin removes a listing: soft delete, open reports closed, owner told', async () => {
    const item = liveItem();
    jest.spyOn(Item, 'findOne').mockResolvedValue(item);
    const close = jest.spyOn(Report, 'updateMany').mockResolvedValue({});
    const res = await request(app).delete('/api/admin/items/64b0000000000000000000a1').set(auth(ADMIN));
    expect(res.status).toBe(200);
    expect(item.status).toBe('removed');
    expect(close.mock.calls[0][0]).toMatchObject({ item: 'i1', status: 'open' });
    expect(Notification.create.mock.calls[0][0]).toMatchObject({ user: STUDENT, type: 'listing_removed' });
  });
  test('removing a missing listing -> 404', async () => {
    jest.spyOn(Item, 'findOne').mockResolvedValue(null);
    expect((await request(app).delete('/api/admin/items/64b0000000000000000000a1').set(auth(ADMIN))).status).toBe(404);
  });
  const review = (body) => request(app).patch('/api/admin/reports/64b0000000000000000000d1').set(auth(ADMIN)).send(body);
  test('invalid action -> 400', async () => expect((await review({ action: 'ban' })).status).toBe(400));
  test('unknown report -> 404', async () => { jest.spyOn(Report, 'findById').mockResolvedValue(null); expect((await review({ action: 'dismiss' })).status).toBe(404); });
  test('already reviewed report -> 409', async () => { jest.spyOn(Report, 'findById').mockResolvedValue({ status: 'resolved' }); expect((await review({ action: 'dismiss' })).status).toBe(409); });
  test('dismiss keeps the listing and records who reviewed', async () => {
    const report = { status: 'open', item: 'i1', save: jest.fn() };
    jest.spyOn(Report, 'findById').mockResolvedValue(report);
    const find = jest.spyOn(Item, 'findOne');
    expect((await review({ action: 'dismiss' })).status).toBe(200);
    expect(report).toMatchObject({ status: 'dismissed', reviewedBy: ADMIN });
    expect(find).not.toHaveBeenCalled();
  });
  test('resolve with removeListing takes the listing down', async () => {
    const report = { status: 'open', item: 'i1', save: jest.fn() };
    const item = liveItem();
    jest.spyOn(Report, 'findById').mockResolvedValue(report);
    jest.spyOn(Item, 'findOne').mockResolvedValue(item);
    jest.spyOn(Report, 'updateMany').mockResolvedValue({});
    expect((await review({ action: 'resolve', removeListing: true })).status).toBe(200);
    expect(item.status).toBe('removed');
    expect(report.status).toBe('resolved');
  });
});
