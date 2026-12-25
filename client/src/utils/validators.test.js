import { describe, expect, test } from 'vitest';
import { validateProfile, validateRegister, validateImage } from './validators.js';

const good = { name: 'Aarav Shah', email: 'a@college.edu', password: 'Passw0rd1', confirmPassword: 'Passw0rd1', college: 'BMSIT', department: 'CSE', year: '2' };

describe('registration validation', () => {
  test('accepts a valid form', () => expect(validateRegister(good)).toEqual({}));
  test.each([
    ['short name', { name: 'A' }, 'name'], ['bad email', { email: 'nope' }, 'email'], ['short password', { password: 'a1', confirmPassword: 'a1' }, 'password'],
    ['password with no digit', { password: 'abcdefgh', confirmPassword: 'abcdefgh' }, 'password'], ['password with no letter', { password: '12345678', confirmPassword: '12345678' }, 'password'],
    ['mismatch', { confirmPassword: 'Other1234' }, 'confirmPassword'], ['no college', { college: '  ' }, 'college'], ['no year', { year: '' }, 'year'], ['year 7', { year: '7' }, 'year'],
  ])('rejects %s', (_l, patch, field) => expect(validateRegister({ ...good, ...patch })[field]).toBeDefined());
  test('profile edit does not need email or password', () => expect(validateProfile({ name: 'Aa', college: 'X', department: 'Y', year: 1 })).toEqual({}));
});

describe('image validation', () => {
  test('no file is fine (optional)', () => expect(validateImage(undefined)).toBe(''));
  test('png under 2MB is fine', () => expect(validateImage({ type: 'image/png', size: 1000 })).toBe(''));
  test('gif rejected', () => expect(validateImage({ type: 'image/gif', size: 1000 })).toMatch(/JPG, PNG or WebP/));
  test('3MB rejected', () => expect(validateImage({ type: 'image/jpeg', size: 3 * 1024 * 1024 })).toMatch(/under 2 MB/));
});
