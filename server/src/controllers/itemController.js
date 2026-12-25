import fs from 'fs/promises';
import path from 'path';
import Item, { startOfTodayUTC } from '../models/Item.js';
import User from '../models/User.js';
import BorrowRequest from '../models/BorrowRequest.js';
import { BLOCKING } from '../utils/requestWorkflow.js';
import ApiError from '../utils/ApiError.js';
import asyncHandler from '../utils/asyncHandler.js';
import { UPLOAD_DIR } from '../middleware/upload.js';

const OWNER_FIELDS = 'name avatar college department ratingAvg ratingCount createdAt';
const escapeRegex = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const SORTS = {
  newest: { createdAt: -1 },
  price_asc: { pricePerDay: 1, createdAt: -1 },
  price_desc: { pricePerDay: -1, createdAt: -1 },
  popular: { requestCount: -1, views: -1, createdAt: -1 },
};

// An item is "on loan" today if an active (or return-requested) request covers today.
async function onLoanIds(itemIds) {
  const rows = await BorrowRequest.find({ item: { $in: itemIds }, status: { $in: ['active', 'return_requested'] } }).select('item');
  return new Set(rows.map((r) => String(r.item)));
}

const canManage = (item, user) => String(item.owner._id || item.owner) === String(user._id) || user.role === 'admin';

// Turns the filter query string into a MongoDB filter. Only active listings are ever public.
async function buildFilter(q) {
  const filter = { status: 'active' };
  if (q.q) {
    const rx = new RegExp(escapeRegex(String(q.q).trim()), 'i');
    filter.$or = [{ title: rx }, { description: rx }];
  }
  if (q.category) filter.category = q.category;
  if (q.condition) filter.condition = q.condition;
  if (q.location) filter.location = new RegExp(escapeRegex(String(q.location).trim()), 'i');
  if (q.owner) filter.owner = q.owner;
  if (q.free === 'true') filter.pricePerDay = 0;
  else if (q.minPrice || q.maxPrice) {
    filter.pricePerDay = {};
    if (q.minPrice !== undefined && q.minPrice !== '') filter.pricePerDay.$gte = Number(q.minPrice);
    if (q.maxPrice !== undefined && q.maxPrice !== '') filter.pricePerDay.$lte = Number(q.maxPrice);
  }
  if (q.available === 'true') {
    filter.isAvailable = true;
    filter.availableTo = { $gte: startOfTodayUTC() };
  }
  // Campus discovery: restrict to items whose owner belongs to a college and/or department.
  if (q.college || q.department) {
    const ownerQuery = {};
    if (q.college) ownerQuery.college = new RegExp(`^${escapeRegex(String(q.college).trim())}$`, 'i');
    if (q.department) ownerQuery.department = new RegExp(`^${escapeRegex(String(q.department).trim())}$`, 'i');
    filter.owner = { $in: await User.find(ownerQuery).distinct('_id') };
  }
  // Listings of suspended members are hidden from the marketplace.
  const suspended = await User.find({ isSuspended: true }).distinct('_id');
  if (suspended.length) filter.$and = [{ owner: { $nin: suspended } }];
  return filter;
}

export const listItems = asyncHandler(async (req, res) => {
  const page = Math.max(1, parseInt(req.query.page, 10) || 1);
  const limit = Math.min(24, Math.max(1, parseInt(req.query.limit, 10) || 12));
  const filter = await buildFilter(req.query);
  const sort = SORTS[req.query.sort] || SORTS.newest;
  // "Available now" also excludes items that are currently lent out.
  if (req.query.available === 'true') {
    const loaned = await BorrowRequest.find({ status: { $in: ['active', 'return_requested'] } }).distinct('item');
    if (loaned.length) filter._id = { $nin: loaned };
  }
  const [docs, total] = await Promise.all([
    Item.find(filter).sort(sort).skip((page - 1) * limit).limit(limit).populate('owner', OWNER_FIELDS),
    Item.countDocuments(filter),
  ]);
  const loaned = await onLoanIds(docs.map((d) => d._id));
  const items = docs.map((d) => ({ ...d.toJSON(), onLoan: loaned.has(String(d._id)), available: d.available && !loaned.has(String(d._id)) }));
  res.json({ success: true, data: { items }, meta: { page, limit, total, pages: Math.ceil(total / limit) } });
});

export const myItems = asyncHandler(async (req, res) => {
  const docs = await Item.find({ owner: req.user._id, status: 'active' }).sort({ createdAt: -1 }).populate('owner', OWNER_FIELDS);
  const loaned = await onLoanIds(docs.map((d) => d._id));
  const items = docs.map((d) => ({ ...d.toJSON(), onLoan: loaned.has(String(d._id)), available: d.available && !loaned.has(String(d._id)) }));
  res.json({ success: true, data: { items } });
});

export const getItem = asyncHandler(async (req, res) => {
  const item = await Item.findOneAndUpdate({ _id: req.params.id, status: 'active' }, { $inc: { views: 1 } }, { new: true }).populate('owner', OWNER_FIELDS);
  if (!item) throw new ApiError(404, 'Item not found');
  // Dates only (no names): the calendar greys these out so borrowers do not pick taken days.
  const booked = await BorrowRequest.find({ item: item._id, status: { $in: BLOCKING }, endDate: { $gte: new Date() } }).select('startDate endDate -_id').sort({ startDate: 1 });
  const loaned = await onLoanIds([item._id]);
  res.json({ success: true, data: { item: { ...item.toJSON(), onLoan: loaned.has(String(item._id)), available: item.available && !loaned.has(String(item._id)), bookedRanges: booked } } });
});

// Builds the final images array: kept existing images (a subset of what is stored) + new uploads.
function resolveImages(existing, body, files) {
  let keep = existing;
  if (body.keepImages !== undefined) {
    const wanted = [].concat(body.keepImages);
    keep = existing.filter((img) => wanted.includes(img)); // can only keep what already belongs to the item
  }
  const added = files.map((f) => `/uploads/${f.filename}`);
  return { images: [...keep, ...added], removed: existing.filter((i) => !keep.includes(i)), added: files };
}

const unlinkUploads = (paths) =>
  Promise.all(paths.filter((p) => p.startsWith('/uploads/')).map((p) => fs.unlink(path.join(UPLOAD_DIR, path.basename(p))).catch(() => {})));

function fieldsFromBody(b) {
  const paid = b.lendingType === 'paid';
  return {
    title: b.title, description: b.description, category: b.category, condition: b.condition,
    pricePerDay: paid ? Number(b.pricePerDay) : 0, location: b.location,
    availableFrom: b.availableFrom, availableTo: b.availableTo, instructions: b.instructions || '',
    ...(b.isAvailable !== undefined && { isAvailable: b.isAvailable === true || b.isAvailable === 'true' }),
  };
}

export const createItem = asyncHandler(async (req, res) => {
  const { images } = resolveImages([], {}, req.files || []);
  if (images.length < 1) throw new ApiError(400, 'Please fix the highlighted fields', { images: 'Add at least one photo' });
  const item = await Item.create({ ...fieldsFromBody(req.body), images, owner: req.user._id });
  await item.populate('owner', OWNER_FIELDS);
  res.status(201).json({ success: true, data: { item } });
});

export const updateItem = asyncHandler(async (req, res) => {
  const item = await Item.findOne({ _id: req.params.id, status: 'active' });
  if (!item) throw new ApiError(404, 'Item not found');
  if (!canManage(item, req.user)) throw new ApiError(403, 'You can only edit your own listings');

  const { images, removed } = resolveImages(item.images, req.body, req.files || []);
  if (images.length < 1) throw new ApiError(400, 'Please fix the highlighted fields', { images: 'Add at least one photo' });
  if (images.length > 5) throw new ApiError(400, 'Please fix the highlighted fields', { images: 'A listing can have at most 5 photos' });

  item.set({ ...fieldsFromBody(req.body), images });
  await item.save();
  await unlinkUploads(removed); // delete dropped files only after the save succeeded
  await item.populate('owner', OWNER_FIELDS);
  res.json({ success: true, data: { item } });
});

// Soft delete: the listing disappears from the marketplace but borrowing history stays intact.
export const deleteItem = asyncHandler(async (req, res) => {
  const item = await Item.findOne({ _id: req.params.id, status: 'active' });
  if (!item) throw new ApiError(404, 'Item not found');
  if (!canManage(item, req.user)) throw new ApiError(403, 'You can only delete your own listings');
  item.status = 'removed';
  await item.save();
  res.json({ success: true, data: { message: 'Listing removed' } });
});
