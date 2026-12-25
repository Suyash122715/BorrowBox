// The borrow request state machine. Kept free of database code so it is easy to read and test.
import ApiError from './ApiError.js';

export const STATUSES = ['pending', 'approved', 'rejected', 'active', 'return_requested', 'completed', 'cancelled'];

// Requests in these states hold the item for their dates, so no other booking may overlap them.
export const BLOCKING = ['approved', 'active', 'return_requested'];
// "Open" requests: used to stop one borrower from sending duplicates for the same dates.
export const OPEN = ['pending', ...BLOCKING];

// action -> { from: allowed current statuses, to: new status, by: who may do it }
export const ACTIONS = {
  approve: { from: ['pending'], to: 'approved', by: ['owner'] },
  reject: { from: ['pending'], to: 'rejected', by: ['owner'] },
  cancel: { from: ['pending', 'approved'], to: 'cancelled', by: ['borrower', 'owner'] },
  handover: { from: ['approved'], to: 'active', by: ['owner'] },
  request_return: { from: ['active'], to: 'return_requested', by: ['borrower'] },
  complete: { from: ['active', 'return_requested'], to: 'completed', by: ['owner'] },
};

// Extra rule: only the borrower may cancel a pending request; the owner uses "reject" for that.
function actorAllowed(action, status, role) {
  if (action === 'cancel' && status === 'pending') return role === 'borrower';
  return ACTIONS[action].by.includes(role);
}

// Returns the next status, or throws: 400 unknown action, 403 wrong person, 409 wrong state.
export function nextStatus(action, currentStatus, role) {
  const rule = ACTIONS[action];
  if (!rule) throw new ApiError(400, `Unknown action: ${action}`);
  if (!role) throw new ApiError(403, 'You are not part of this request');
  if (!actorAllowed(action, currentStatus, role)) throw new ApiError(403, 'You are not allowed to do this on this request');
  if (!rule.from.includes(currentStatus)) throw new ApiError(409, `A ${currentStatus.replace('_', ' ')} request cannot be changed this way`);
  return rule.to;
}

/**
 * Computes overdue display state (never stored as a status).
 * Returns { isOverdue: boolean, overdueDays: number }.
 */
export function overdueInfo(status, endDate, nowDate = new Date()) {
  if (!['active', 'return_requested'].includes(status) || !endDate) {
    return { isOverdue: false, overdueDays: 0 };
  }
  const end = new Date(endDate);
  end.setUTCHours(0, 0, 0, 0);
  const now = new Date(nowDate);
  now.setUTCHours(0, 0, 0, 0);
  const diffDays = Math.floor((now - end) / 864e5);
  return diffDays > 0 ? { isOverdue: true, overdueDays: diffDays } : { isOverdue: false, overdueDays: 0 };
}

/**
 * Validates whether a loan extension can be requested or decided.
 */
export function assertExtensionAction(action, currentStatus, extensionStatus, role) {
  if (!role) throw new ApiError(403, 'You are not part of this request');
  if (action === 'request') {
    if (role !== 'borrower') throw new ApiError(403, 'Only the borrower can request an extension');
    if (currentStatus !== 'active') throw new ApiError(409, 'Only active loans can be extended');
    if (extensionStatus === 'pending') throw new ApiError(409, 'An extension request is already pending');
    return;
  }
  if (action === 'approve' || action === 'decline') {
    if (role !== 'owner') throw new ApiError(403, 'Only the owner can approve or decline an extension');
    if (currentStatus !== 'active') throw new ApiError(409, 'Only active loans can be extended');
    if (extensionStatus !== 'pending') throw new ApiError(409, 'There is no pending extension request');
    return;
  }
  throw new ApiError(400, `Unknown extension action: ${action}`);
}
