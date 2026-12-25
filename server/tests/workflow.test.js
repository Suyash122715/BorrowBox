import { nextStatus, ACTIONS, STATUSES } from '../src/utils/requestWorkflow.js';
import { overlaps, daysBetween, toDay } from '../src/utils/dateRange.js';

describe('date ranges (inclusive)', () => {
  const d = (s) => toDay(s);
  test('overlapping ranges', () => expect(overlaps(d('2026-12-10'), d('2026-12-15'), d('2026-12-12'), d('2026-12-20'))).toBe(true));
  test('touching on one shared day counts as overlap', () => expect(overlaps(d('2026-12-10'), d('2026-12-15'), d('2026-12-15'), d('2026-12-20'))).toBe(true));
  test('back-to-back (next day) does not overlap', () => expect(overlaps(d('2026-12-10'), d('2026-12-15'), d('2026-12-16'), d('2026-12-20'))).toBe(false));
  test('one range inside another', () => expect(overlaps(d('2026-12-01'), d('2026-12-31'), d('2026-12-10'), d('2026-12-11'))).toBe(true));
  test('fully separate', () => expect(overlaps(d('2026-12-01'), d('2026-12-02'), d('2026-12-10'), d('2026-12-11'))).toBe(false));
  test('single day counts as 1 day', () => expect(daysBetween(d('2026-12-15'), d('2026-12-15'))).toBe(1));
  test('15th to 17th is 3 days', () => expect(daysBetween(d('2026-12-15'), d('2026-12-17'))).toBe(3));
  test('toDay normalises ISO timestamps to UTC midnight', () => expect(toDay('2026-12-15T18:30:00Z').toISOString()).toBe('2026-12-15T00:00:00.000Z'));
});

describe('status transitions: allowed paths', () => {
  const ok = [
    ['approve', 'pending', 'owner', 'approved'],
    ['reject', 'pending', 'owner', 'rejected'],
    ['cancel', 'pending', 'borrower', 'cancelled'],
    ['cancel', 'approved', 'borrower', 'cancelled'],
    ['cancel', 'approved', 'owner', 'cancelled'],
    ['handover', 'approved', 'owner', 'active'],
    ['request_return', 'active', 'borrower', 'return_requested'],
    ['complete', 'active', 'owner', 'completed'],
    ['complete', 'return_requested', 'owner', 'completed'],
  ];
  test.each(ok)('%s from %s as %s -> %s', (action, from, role, to) => expect(nextStatus(action, from, role)).toBe(to));
});

describe('status transitions: forbidden', () => {
  const wrongPerson = [
    ['approve', 'pending', 'borrower'], ['reject', 'pending', 'borrower'], ['handover', 'approved', 'borrower'],
    ['complete', 'active', 'borrower'], ['request_return', 'active', 'owner'], ['cancel', 'pending', 'owner'], ['approve', 'pending', null],
  ];
  test.each(wrongPerson)('%s on %s by %s -> 403', (action, from, role) => {
    expect(() => nextStatus(action, from, role)).toThrow(expect.objectContaining({ statusCode: 403 }));
  });
  const wrongState = [
    ['approve', 'approved', 'owner'], ['approve', 'rejected', 'owner'], ['approve', 'completed', 'owner'], ['handover', 'pending', 'owner'],
    ['handover', 'active', 'owner'], ['request_return', 'approved', 'borrower'], ['complete', 'pending', 'owner'], ['complete', 'approved', 'owner'],
    ['cancel', 'active', 'borrower'], ['cancel', 'completed', 'borrower'], ['reject', 'approved', 'owner'],
  ];
  test.each(wrongState)('%s on %s by %s -> 409', (action, from, role) => {
    expect(() => nextStatus(action, from, role)).toThrow(expect.objectContaining({ statusCode: 409 }));
  });
  test('unknown action -> 400', () => expect(() => nextStatus('teleport', 'pending', 'owner')).toThrow(expect.objectContaining({ statusCode: 400 })));
});

test('terminal states have no outgoing transitions', () => {
  for (const terminal of ['rejected', 'completed', 'cancelled']) {
    for (const action of Object.keys(ACTIONS)) {
      for (const role of ['owner', 'borrower']) expect(() => nextStatus(action, terminal, role)).toThrow();
    }
  }
});

test('every status the model allows is reachable or initial', () => {
  const reachable = new Set(['pending', ...Object.values(ACTIONS).map((a) => a.to)]);
  expect([...reachable].sort()).toEqual([...STATUSES].sort());
});
