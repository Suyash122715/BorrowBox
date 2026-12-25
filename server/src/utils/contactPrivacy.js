// Single source of truth for when a user's phone number may be exposed.
// Rule: never show a phone number publicly. Show it ONLY to the other participant of a
// borrow request that is approved, active, or return_requested — AND only if that person
// opted in with phoneShare === 'after_approval'.

export const CONTACT_VISIBLE_STATUSES = ['approved', 'active', 'return_requested'];

export function canSharePhone(user, requestStatus) {
  if (!user || !user.phone) return false;
  if (user.phoneShare !== 'after_approval') return false;
  return CONTACT_VISIBLE_STATUSES.includes(requestStatus);
}

/**
 * Returns { phone } when allowed, or null when hidden.
 */
export function contactForRequest(user, requestStatus) {
  return canSharePhone(user, requestStatus) ? { phone: user.phone } : null;
}

/**
 * Normalizes and validates an optional phone number (digits with optional leading +).
 * Returns null if invalid.
 */
export function isValidPhone(value) {
  if (value === '' || value === null || value === undefined) return true;
  const cleaned = String(value).replace(/[\s()-]/g, '');
  return /^\+?[1-9]\d{6,14}$/.test(cleaned);
}
