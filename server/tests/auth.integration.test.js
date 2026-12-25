// Full auth flow against an in-memory MongoDB. Needs mongodb-memory-server to be able to
// download its mongod binary on first run (works on a normal developer machine).
process.env.JWT_SECRET = 'test-secret';
import request from 'supertest';
import mongoose from 'mongoose';
import { startTestDb, stopTestDb } from './helpers/db.js';
import app from '../src/app.js';
import User from '../src/models/User.js';

const valid = { name: 'Test User', email: 'test@college.edu', password: 'Passw0rdX', confirmPassword: 'Passw0rdX', college: 'BMSIT', department: 'CSE', year: 2 };

beforeAll(startTestDb, 120000);
afterAll(stopTestDb);
beforeEach(async () => { await User.deleteMany({}); });

test('register hashes the password and returns a token', async () => {
  const res = await request(app).post('/api/auth/register').send(valid);
  expect(res.status).toBe(201);
  expect(res.body.data.token).toBeDefined();
  expect(res.body.data.user.password).toBeUndefined();
  const stored = await User.findOne({ email: valid.email }).select('+password');
  expect(stored.password).not.toBe(valid.password);
  expect(stored.password.startsWith('$2')).toBe(true);
});

test('role in request body is ignored (no self-made admins)', async () => {
  const res = await request(app).post('/api/auth/register').send({ ...valid, role: 'admin' });
  expect(res.body.data.user.role).toBe('student');
});

test('duplicate email is rejected with 409', async () => {
  await request(app).post('/api/auth/register').send(valid);
  const res = await request(app).post('/api/auth/register').send({ ...valid, email: 'TEST@college.edu' });
  expect(res.status).toBe(409);
});

test('login succeeds, wrong password and unknown email give the same 401', async () => {
  await request(app).post('/api/auth/register').send(valid);
  expect((await request(app).post('/api/auth/login').send({ email: valid.email, password: valid.password })).status).toBe(200);
  const wrong = await request(app).post('/api/auth/login').send({ email: valid.email, password: 'WrongPass1' });
  const unknown = await request(app).post('/api/auth/login').send({ email: 'x@y.com', password: 'WrongPass1' });
  expect(wrong.status).toBe(401);
  expect(unknown.status).toBe(401);
  expect(wrong.body.message).toBe(unknown.body.message);
});

test('/me works with token', async () => {
  const reg = await request(app).post('/api/auth/register').send(valid);
  const res = await request(app).get('/api/auth/me').set('Authorization', `Bearer ${reg.body.data.token}`);
  expect(res.status).toBe(200);
  expect(res.body.data.user.email).toBe(valid.email);
});

test('suspended user cannot log in and existing token stops working', async () => {
  const reg = await request(app).post('/api/auth/register').send(valid);
  await User.updateOne({ email: valid.email }, { isSuspended: true });
  expect((await request(app).post('/api/auth/login').send({ email: valid.email, password: valid.password })).status).toBe(403);
  expect((await request(app).get('/api/auth/me').set('Authorization', `Bearer ${reg.body.data.token}`)).status).toBe(403);
});

test('profile update changes allowed fields only', async () => {
  const reg = await request(app).post('/api/auth/register').send(valid);
  const res = await request(app).put('/api/users/me').set('Authorization', `Bearer ${reg.body.data.token}`)
    .send({ name: 'New Name', year: 3, role: 'admin', email: 'hacker@x.com' });
  expect(res.status).toBe(200);
  expect(res.body.data.user.name).toBe('New Name');
  expect(res.body.data.user.year).toBe(3);
  expect(res.body.data.user.role).toBe('student');
  expect(res.body.data.user.email).toBe(valid.email);
});

test('public profile hides email', async () => {
  const reg = await request(app).post('/api/auth/register').send(valid);
  const res = await request(app).get(`/api/users/${reg.body.data.user._id}`).set('Authorization', `Bearer ${reg.body.data.token}`);
  expect(res.status).toBe(200);
  expect(res.body.data.user.email).toBeUndefined();
});
