// Tests that never reach the database: validation, auth guards, error handling.
process.env.JWT_SECRET = 'test-secret';
import request from 'supertest';
import jwt from 'jsonwebtoken';
import app from '../src/app.js';

const valid = { name: 'Test User', email: 'test@college.edu', password: 'Passw0rdX', confirmPassword: 'Passw0rdX', college: 'BMSIT', department: 'CSE', year: 2 };

describe('health and routing', () => {
  test('health check returns 200', async () => {
    const res = await request(app).get('/api/health');
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
  });
  test('unknown route returns JSON 404', async () => {
    const res = await request(app).get('/api/nope');
    expect(res.status).toBe(404);
    expect(res.body.success).toBe(false);
  });
  test('malformed JSON returns 400', async () => {
    const res = await request(app).post('/api/auth/login').set('Content-Type', 'application/json').send('{bad');
    expect(res.status).toBe(400);
  });
});

describe('registration validation (server-side)', () => {
  const cases = [
    ['invalid email', { email: 'not-an-email' }, 'email'],
    ['short password', { password: 'a1', confirmPassword: 'a1' }, 'password'],
    ['password without number', { password: 'abcdefgh', confirmPassword: 'abcdefgh' }, 'password'],
    ['password mismatch', { confirmPassword: 'Different1' }, 'confirmPassword'],
    ['missing college', { college: '' }, 'college'],
    ['bad year', { year: 9 }, 'year'],
    ['short name', { name: 'A' }, 'name'],
  ];
  test.each(cases)('rejects %s', async (_label, patch, field) => {
    const res = await request(app).post('/api/auth/register').send({ ...valid, ...patch });
    expect(res.status).toBe(400);
    expect(res.body.errors[field]).toBeDefined();
  });
});

describe('login validation', () => {
  test('rejects missing password', async () => {
    const res = await request(app).post('/api/auth/login').send({ email: 'a@b.com' });
    expect(res.status).toBe(400);
    expect(res.body.errors.password).toBeDefined();
  });
});

describe('protected routes without valid credentials', () => {
  test('no token -> 401', async () => {
    expect((await request(app).get('/api/auth/me')).status).toBe(401);
    expect((await request(app).put('/api/users/me').send({ name: 'X Y' })).status).toBe(401);
  });
  test('garbage token -> 401', async () => {
    const res = await request(app).get('/api/auth/me').set('Authorization', 'Bearer garbage');
    expect(res.status).toBe(401);
  });
  test('token signed with wrong secret -> 401', async () => {
    const bad = jwt.sign({ id: '64b000000000000000000000' }, 'other-secret');
    expect((await request(app).get('/api/auth/me').set('Authorization', `Bearer ${bad}`)).status).toBe(401);
  });
  test('expired token -> 401', async () => {
    const old = jwt.sign({ id: '64b000000000000000000000' }, 'test-secret', { expiresIn: -10 });
    expect((await request(app).get('/api/auth/me').set('Authorization', `Bearer ${old}`)).status).toBe(401);
  });
});
