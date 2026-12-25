import User from '../models/User.js';

// Helper that works with both real Mongoose queries and plain stubbed objects in unit tests.
async function loadBlocked(id) {
  const res = User.findById(id);
  if (res && typeof res.select === 'function') return res.select('blockedUsers');
  return res;
}

/**
 * Returns true if either user has blocked the other.
 */
export async function isBlockedBetween(userAId, userBId) {
  const [a, b] = await Promise.all([loadBlocked(userAId), loadBlocked(userBId)]);
  const aBlockedB = (a?.blockedUsers || []).some((id) => String(id) === String(userBId));
  const bBlockedA = (b?.blockedUsers || []).some((id) => String(id) === String(userAId));
  return aBlockedB || bBlockedA;
}

/**
 * Sorts two user IDs as strings so (A, B) and (B, A) always produce the same array.
 */
export function sortParticipants(idA, idB) {
  const a = String(idA);
  const b = String(idB);
  return a < b ? [a, b] : [b, a];
}
