import { describe, expect, test } from 'vitest';
import { actionsFor } from './RequestCard.jsx';

const names = (role, status) => actionsFor(role, status).map(([a]) => a);

// The buttons must mirror the server's transition table, or users would see actions the API refuses.
describe('which buttons each person sees', () => {
  test('owner', () => {
    expect(names('owner', 'pending')).toEqual(['approve', 'reject']);
    expect(names('owner', 'approved')).toEqual(['handover', 'cancel']);
    expect(names('owner', 'active')).toEqual(['complete']);
    expect(names('owner', 'return_requested')).toEqual(['complete']);
  });
  test('borrower', () => {
    expect(names('borrower', 'pending')).toEqual(['cancel']);
    expect(names('borrower', 'approved')).toEqual(['cancel']);
    expect(names('borrower', 'active')).toEqual(['request_return']);
    expect(names('borrower', 'return_requested')).toEqual([]);
  });
  test.each(['rejected', 'completed', 'cancelled'])('nobody can act on a %s request', (status) => {
    expect(names('owner', status)).toEqual([]);
    expect(names('borrower', status)).toEqual([]);
  });
});
