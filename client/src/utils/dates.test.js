import { describe, expect, test } from 'vitest';
import { addDays, daysBetween, dayStr, fmtDay } from './dates.js';

describe('day helpers (UTC days as YYYY-MM-DD)', () => {
  test('addDays crosses month and year ends', () => {
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01');
    expect(addDays('2026-03-01', -1)).toBe('2026-02-28');
  });
  test('inclusive day count', () => { expect(daysBetween('2026-12-15', '2026-12-15')).toBe(1); expect(daysBetween('2026-12-15', '2026-12-17')).toBe(3); });
  test('dayStr normalises timestamps', () => expect(dayStr('2026-12-15T23:59:59Z')).toBe('2026-12-15'));
  test('string order equals calendar order', () => expect('2026-02-09' < '2026-10-01').toBe(true));
  test('fmtDay does not shift the day across time zones', () => expect(fmtDay('2026-12-15')).toMatch(/15/));
});
