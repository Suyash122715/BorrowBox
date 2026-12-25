import Item from '../models/Item.js';
import BorrowRequest from '../models/BorrowRequest.js';
import ApiError from '../utils/ApiError.js';
import Review from '../models/Review.js';
import asyncHandler from '../utils/asyncHandler.js';
import { notify } from '../utils/notify.js';
import { toDay, today, daysBetween } from '../utils/dateRange.js';
import { BLOCKING, OPEN, nextStatus, overdueInfo, assertExtensionAction } from '../utils/requestWorkflow.js';
import { isBlockedBetween } from '../utils/blocks.js';
import { contactForRequest, CONTACT_VISIBLE_STATUSES } from '../utils/contactPrivacy.js';
import { postSystemMessage } from './conversationController.js';

const POPULATE_ITEM = { path: 'item', select: 'title images category pricePerDay location status' };
const POPULATE_BORROWER = { path: 'borrower', select: 'name avatar college department ratingAvg ratingCount phoneShare +phone' };
const POPULATE_OWNER = { path: 'owner', select: 'name avatar college department ratingAvg ratingCount phoneShare +phone' };

// A booking conflicts with any request on the same item that holds the dates
// (approved, active or return_requested) and overlaps them. `excludeId` skips the request itself.
const conflictFilter = (itemId, start, end, excludeId) => ({
  item: itemId, status: { $in: BLOCKING }, startDate: { $lte: end }, endDate: { $gte: start },
  ...(excludeId && { _id: { $ne: excludeId } }),
});

export const createRequest = asyncHandler(async (req, res) => {
  const { itemId, message } = req.body;
  const start = toDay(req.body.startDate);
  const end = toDay(req.body.endDate);

  const item = await Item.findOne({ _id: itemId, status: 'active' });
  if (!item) throw new ApiError(404, 'Item not found');
  // Rule 1: nobody borrows their own item.
  if (String(item.owner) === String(req.user._id)) throw new ApiError(403, 'You cannot borrow your own item');
  // Rule 3: unavailable items cannot be requested.
  if (!item.isAvailable) throw new ApiError(409, 'The owner has paused this listing');
  // Safety rule: blocked users cannot request each other's items.
  if (await isBlockedBetween(req.user._id, item.owner)) {
    throw new ApiError(403, 'You cannot request this item because one of you has blocked the other');
  }

  const errors = {};
  if (start < today()) errors.startDate = 'Start date cannot be in the past';
  if (end < start) errors.endDate = 'End date must be on or after the start date';
  if (!errors.startDate && start < item.availableFrom) errors.startDate = 'The item is not available that early';
  if (!errors.endDate && end > item.availableTo) errors.endDate = 'The item is not available that late';
  if (Object.keys(errors).length) throw new ApiError(400, 'Please check your dates', errors);

  // Rule 2: the dates must not overlap a booking the owner has already approved.
  if (await BorrowRequest.exists(conflictFilter(item._id, start, end))) {
    throw new ApiError(409, 'Those dates are already booked. Please choose different dates');
  }
  // Rule 4: no duplicate open request from the same person for overlapping dates.
  if (await BorrowRequest.exists({ item: item._id, borrower: req.user._id, status: { $in: OPEN }, startDate: { $lte: end }, endDate: { $gte: start } })) {
    throw new ApiError(409, 'You already have an open request for this item on those dates');
  }

  const request = await BorrowRequest.create({
    item: item._id, itemTitle: item.title, borrower: req.user._id, owner: item.owner, startDate: start, endDate: end,
    message: message || '', pricePerDay: item.pricePerDay,
    history: [{ status: 'pending', by: req.user._id }],
  });
  await Item.updateOne({ _id: item._id }, { $inc: { requestCount: 1 } }); // feeds "most popular" sorting
  await notify(item.owner, 'request_received', `${req.user.name} wants to borrow "${item.title}"`, '/dashboard');
  await postSystemMessage({
    itemId: item._id, userA: req.user._id, userB: item.owner, requestId: request._id,
    text: `${req.user.name} sent a borrow request (${req.body.startDate.slice(0, 10)} to ${req.body.endDate.slice(0, 10)}).`,
  });
  res.status(201).json({ success: true, data: { request } });
});

// Strip private phone from nested user objects and attach consented `otherContact` only when allowed.
function stripPrivateContact(userObj) {
  if (!userObj || typeof userObj !== 'object') return userObj;
  const { phone, ...rest } = userObj;
  return rest;
}

// Adds computed fields (days, total, otherContact, isOverdue, overdueDays) for display.
const present = (r, viewerRole = null) => {
  const o = r.toJSON ? r.toJSON() : { ...r };
  const days = daysBetween(new Date(o.startDate), new Date(o.endDate));
  const otherRaw = viewerRole === 'owner' ? o.borrower : viewerRole === 'borrower' ? o.owner : null;
  const otherContact = viewerRole ? contactForRequest(otherRaw, o.status) : null;
  const { isOverdue, overdueDays } = overdueInfo(o.status, o.endDate);
  return {
    ...o,
    ...(o.owner && typeof o.owner === 'object' ? { owner: stripPrivateContact(o.owner) } : {}),
    ...(o.borrower && typeof o.borrower === 'object' ? { borrower: stripPrivateContact(o.borrower) } : {}),
    otherContact,
    isOverdue,
    overdueDays,
    days,
    total: o.pricePerDay * days,
  };
};

// Marks which requests the viewer has already reviewed, so the UI can hide the review button.
async function withReviewFlag(requests, userId, viewerRole = null) {
  const done = new Set((await Review.find({ request: { $in: requests.map((r) => r._id) }, reviewer: userId }).select('request')).map((r) => String(r.request)));
  return requests.map((r) => ({ ...present(r, viewerRole), reviewed: done.has(String(r._id)) }));
}

export const listOutgoing = asyncHandler(async (req, res) => {
  const requests = await BorrowRequest.find({ borrower: req.user._id }).sort({ createdAt: -1 }).limit(200).populate(POPULATE_ITEM).populate(POPULATE_OWNER);
  res.json({ success: true, data: { requests: await withReviewFlag(requests, req.user._id, 'borrower') } });
});

export const listIncoming = asyncHandler(async (req, res) => {
  const requests = await BorrowRequest.find({ owner: req.user._id }).sort({ createdAt: -1 }).limit(200).populate(POPULATE_ITEM).populate(POPULATE_BORROWER);
  res.json({ success: true, data: { requests: await withReviewFlag(requests, req.user._id, 'owner') } });
});

// Who to tell, and what to say, for each action. `by` is the person who acted.
const NOTICES = {
  approve: (t, by) => ['borrower', 'request_approved', `${by} approved your request for "${t}"`],
  reject: (t, by) => ['borrower', 'request_rejected', `${by} declined your request for "${t}"`],
  handover: (t, by) => ['borrower', 'handed_over', `"${t}" was marked as handed over to you`],
  request_return: (t, by) => ['owner', 'return_requested', `${by} says "${t}" has been returned. Please confirm`],
};

export const updateStatus = asyncHandler(async (req, res) => {
  const { action } = req.body;
  const request = await BorrowRequest.findById(req.params.id);
  if (!request) throw new ApiError(404, 'Request not found');

  const uid = String(req.user._id);
  const role = String(request.owner) === uid ? 'owner' : String(request.borrower) === uid ? 'borrower' : null;
  // Validate the transition on the server: right person, right current state.
  const to = nextStatus(action, request.status, role);
  const from = request.status;

  if (action === 'approve') {
    const item = await Item.findOne({ _id: request.item, status: 'active' });
    if (!item) throw new ApiError(409, 'This listing has been removed');
    // Re-check at approval time: another request may have been approved since this one was made.
    if (await BorrowRequest.exists(conflictFilter(request.item, request.startDate, request.endDate, request._id))) {
      throw new ApiError(409, 'These dates overlap another approved booking');
    }
  }

  // Conditional update: it only applies if the status is still `from`, so two simultaneous
  // clicks cannot both succeed.
  const updated = await BorrowRequest.findOneAndUpdate(
    { _id: request._id, status: from },
    { status: to, $push: { history: { status: to, by: req.user._id, at: new Date() } } },
    { new: true }
  );
  if (!updated) throw new ApiError(409, 'This request was just changed. Please refresh');

  // Safety net for two owners-clicks racing on overlapping requests: if another blocking
  // booking now overlaps, undo this approval. Worst case both retry; neither double-books.
  if (action === 'approve' && (await BorrowRequest.exists(conflictFilter(request.item, request.startDate, request.endDate, request._id)))) {
    await BorrowRequest.updateOne({ _id: request._id, status: 'approved' }, { status: 'pending', $pop: { history: 1 } });
    throw new ApiError(409, 'These dates overlap another approved booking');
  }

  // In-app notifications (never block the response if one fails).
  const title = request.itemTitle || 'an item';
  const me = req.user.name;
  const ids = { owner: request.owner, borrower: request.borrower };
  if (NOTICES[action]) {
    const [who, type, text] = NOTICES[action](title, me);
    await notify(ids[who], type, text);
  } else if (action === 'cancel') {
    await notify(role === 'owner' ? ids.borrower : ids.owner, 'request_cancelled', `${me} cancelled the request for "${title}"`);
  } else if (action === 'complete') { // both parties hear about a finished transaction
    await notify(ids.borrower, 'completed', `Return of "${title}" confirmed. You can now review the owner`);
    await notify(ids.owner, 'completed', `Transaction for "${title}" is complete. You can now review the borrower`);
  }

  const SYSTEM_LABELS = {
    approve: 'Request approved',
    reject: 'Request declined',
    cancel: `Request cancelled by ${me}`,
    handover: 'Item marked as handed over',
    request_return: `${me} marked the item as returned`,
    complete: 'Return confirmed. Request completed',
  };
  if (SYSTEM_LABELS[action]) {
    await postSystemMessage({
      itemId: request.item, userA: request.borrower, userB: request.owner, requestId: request._id,
      text: SYSTEM_LABELS[action],
    });
  }
  res.json({ success: true, data: { request: present(updated) } });
});

// Pickup / return meet-up coordination on an approved, active, or return_requested request.
export const updateMeetup = asyncHandler(async (req, res) => {
  const request = await BorrowRequest.findById(req.params.id);
  if (!request) throw new ApiError(404, 'Request not found');

  const uid = String(req.user._id);
  const role = String(request.owner) === uid ? 'owner' : String(request.borrower) === uid ? 'borrower' : null;
  if (!role) throw new ApiError(403, 'You are not part of this request');

  if (!CONTACT_VISIBLE_STATUSES.includes(request.status)) {
    throw new ApiError(409, 'Meet-up details can only be updated while the request is approved or active');
  }

  const otherId = role === 'owner' ? request.borrower : request.owner;
  const title = request.itemTitle || 'an item';
  const action = req.body.action || 'propose';

  if (action === 'accept') {
    if (!request.meetup || request.meetup.status !== 'proposed') {
      throw new ApiError(409, 'There is no proposed meet-up to accept');
    }
    if (String(request.meetup.proposedBy) === uid) {
      throw new ApiError(403, 'You cannot accept your own proposal');
    }
    request.meetup.status = 'accepted';
    request.meetup.acceptedBy = req.user._id;
    request.meetup.updatedAt = new Date();
    await request.save();
    await notify(otherId, 'meetup_accepted', `${req.user.name} accepted the meet-up for "${title}"`, '/dashboard');
    await postSystemMessage({
      itemId: request.item, userA: request.borrower, userB: request.owner, requestId: request._id,
      text: `Meet-up accepted: ${request.meetup.place} on ${request.meetup.time.toISOString().slice(0, 10)}`,
    });
    return res.json({ success: true, data: { request: present(request) } });
  }

  // Propose or counter-propose a place and time within the loan dates.
  const place = String(req.body.place || '').trim();
  const time = new Date(req.body.time);
  if (!place) throw new ApiError(400, 'Enter a meet-up place', { place: 'Enter a meet-up place' });
  if (Number.isNaN(time.getTime())) throw new ApiError(400, 'Choose a valid meet-up date and time', { time: 'Choose a valid date and time' });

  const timeDay = toDay(time.toISOString());
  const startDay = toDay(new Date(request.startDate).toISOString());
  const endDay = toDay(new Date(request.endDate).toISOString());
  if (timeDay < startDay || timeDay > endDay) {
    throw new ApiError(400, 'Meet-up date must fall within the loan dates', { time: 'Must fall within the loan dates' });
  }

  request.meetup = {
    place,
    time,
    proposedBy: req.user._id,
    acceptedBy: null,
    status: 'proposed',
    updatedAt: new Date(),
  };
  await request.save();
  await notify(otherId, 'meetup_proposed', `${req.user.name} proposed a meet-up at "${place}" for "${title}"`, '/dashboard');
  await postSystemMessage({
    itemId: request.item, userA: request.borrower, userB: request.owner, requestId: request._id,
    text: `${req.user.name} proposed a meet-up: ${place} (${time.toISOString().slice(0, 16).replace('T', ' ')} UTC)`,
  });
  res.json({ success: true, data: { request: present(request) } });
});

// Borrower requests an extension of an active loan's end date.
export const requestExtension = asyncHandler(async (req, res) => {
  const request = await BorrowRequest.findById(req.params.id);
  if (!request) throw new ApiError(404, 'Request not found');
  const uid = String(req.user._id);
  const role = String(request.owner) === uid ? 'owner' : String(request.borrower) === uid ? 'borrower' : null;
  assertExtensionAction('request', request.status, request.extension?.status || 'none', role);

  const newEnd = toDay(req.body.newEndDate);
  const currentEnd = toDay(new Date(request.endDate).toISOString());
  if (newEnd <= currentEnd) {
    throw new ApiError(400, 'New end date must be after the current end date', { newEndDate: 'Choose a later date' });
  }

  const item = await Item.findOne({ _id: request.item, status: 'active' });
  if (!item) throw new ApiError(409, 'This listing is no longer active');
  if (item.availableTo && newEnd > toDay(new Date(item.availableTo).toISOString())) {
    throw new ApiError(400, 'The item is not available that late', { newEndDate: 'Beyond the listing availability window' });
  }

  // Re-run overlap check against other approved/active/return_requested bookings.
  const extraStart = new Date(currentEnd.getTime() + 864e5);
  if (await BorrowRequest.exists(conflictFilter(request.item, extraStart, newEnd, request._id))) {
    throw new ApiError(409, 'Those extra dates overlap another approved booking');
  }

  request.extension = {
    requestedEndDate: newEnd,
    reason: String(req.body.reason || '').trim(),
    status: 'pending',
    requestedAt: new Date(),
    decidedBy: null,
    decidedAt: null,
  };
  request.history.push({ status: 'extension_requested', by: req.user._id, at: new Date() });
  await request.save();

  const title = request.itemTitle || 'an item';
  await notify(request.owner, 'extension_requested', `${req.user.name} asked to extend "${title}" until ${newEnd.toISOString().slice(0, 10)}`, '/dashboard');
  await postSystemMessage({
    itemId: request.item, userA: request.borrower, userB: request.owner, requestId: request._id,
    text: `${req.user.name} requested an extension until ${newEnd.toISOString().slice(0, 10)}`,
  });
  res.json({ success: true, data: { request: present(request, role) } });
});

// Owner approves or declines a pending loan extension.
export const decideExtension = asyncHandler(async (req, res) => {
  const { action } = req.body;
  const request = await BorrowRequest.findById(req.params.id);
  if (!request) throw new ApiError(404, 'Request not found');
  const uid = String(req.user._id);
  const role = String(request.owner) === uid ? 'owner' : String(request.borrower) === uid ? 'borrower' : null;
  assertExtensionAction(action, request.status, request.extension?.status || 'none', role);

  const title = request.itemTitle || 'an item';
  const newEnd = request.extension.requestedEndDate;

  if (action === 'approve') {
    const currentEnd = toDay(new Date(request.endDate).toISOString());
    const extraStart = new Date(currentEnd.getTime() + 864e5);
    if (await BorrowRequest.exists(conflictFilter(request.item, extraStart, newEnd, request._id))) {
      throw new ApiError(409, 'Those extra dates now overlap another approved booking');
    }
    request.endDate = newEnd;
    request.extension.status = 'approved';
    request.extension.decidedBy = req.user._id;
    request.extension.decidedAt = new Date();
    request.history.push({ status: 'extension_approved', by: req.user._id, at: new Date() });
    await request.save();
    await notify(request.borrower, 'extension_approved', `${req.user.name} approved your extension for "${title}" until ${new Date(newEnd).toISOString().slice(0, 10)}`, '/dashboard');
    await postSystemMessage({
      itemId: request.item, userA: request.borrower, userB: request.owner, requestId: request._id,
      text: `Extension approved. New end date: ${new Date(newEnd).toISOString().slice(0, 10)}`,
    });
  } else {
    request.extension.status = 'declined';
    request.extension.decidedBy = req.user._id;
    request.extension.decidedAt = new Date();
    request.history.push({ status: 'extension_declined', by: req.user._id, at: new Date() });
    await request.save();
    await notify(request.borrower, 'extension_declined', `${req.user.name} declined your extension request for "${title}"`, '/dashboard');
    await postSystemMessage({
      itemId: request.item, userA: request.borrower, userB: request.owner, requestId: request._id,
      text: 'Extension request declined',
    });
  }

  res.json({ success: true, data: { request: present(request, role) } });
});

// Handover or return condition check: short note + up to 3 photos (JPG, PNG, WebP, 2 MB).
export const saveConditionCheck = asyncHandler(async (req, res) => {
  const { stage } = req.body;
  if (!['handover', 'return'].includes(stage)) {
    throw new ApiError(400, 'Stage must be handover or return', { stage: 'Invalid stage' });
  }
  const request = await BorrowRequest.findById(req.params.id);
  if (!request) throw new ApiError(404, 'Request not found');
  const uid = String(req.user._id);
  const role = String(request.owner) === uid ? 'owner' : String(request.borrower) === uid ? 'borrower' : null;
  if (!role) throw new ApiError(403, 'You are not part of this request');

  if (!['approved', 'active', 'return_requested', 'completed'].includes(request.status)) {
    throw new ApiError(409, 'Condition notes are only allowed after approval');
  }

  const note = String(req.body.note || '').trim().slice(0, 400);
  const files = (req.files || []).slice(0, 3);
  const addedPhotos = files.map((f) => `/uploads/${f.filename}`);
  const field = stage === 'handover' ? 'handoverCheck' : 'returnCheck';
  const existing = request[field]?.photos || [];
  if (existing.length + addedPhotos.length > 3) {
    throw new ApiError(400, 'You can upload at most 3 photos per condition check', { photos: 'Max 3 photos' });
  }
  if (!note && addedPhotos.length === 0 && existing.length === 0) {
    throw new ApiError(400, 'Add a condition note or at least one photo');
  }

  request[field] = {
    note: note || request[field]?.note || '',
    photos: [...existing, ...addedPhotos],
    by: req.user._id,
    at: new Date(),
  };
  await request.save();

  const otherId = role === 'owner' ? request.borrower : request.owner;
  await notify(otherId, 'condition_logged', `${req.user.name} added a ${stage} condition check for "${request.itemTitle || 'an item'}"`, '/dashboard');
  res.json({ success: true, data: { request: present(request, role) } });
});
