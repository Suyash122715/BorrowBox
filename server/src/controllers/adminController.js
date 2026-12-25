import User from '../models/User.js';
import Item from '../models/Item.js';
import BorrowRequest from '../models/BorrowRequest.js';
import Report from '../models/Report.js';
import ApiError from '../utils/ApiError.js';
import asyncHandler from '../utils/asyncHandler.js';
import { notify } from '../utils/notify.js';

const escapeRegex = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const paging = (q) => { const page = Math.max(1, parseInt(q.page, 10) || 1); const limit = Math.min(50, Math.max(1, parseInt(q.limit, 10) || 20)); return { page, limit, skip: (page - 1) * limit }; };
const meta = (page, limit, total) => ({ page, limit, total, pages: Math.ceil(total / limit) });

export const stats = asyncHandler(async (req, res) => {
  const [users, suspended, activeItems, removedItems, openReports, byStatus] = await Promise.all([
    User.countDocuments(), User.countDocuments({ isSuspended: true }),
    Item.countDocuments({ status: 'active' }), Item.countDocuments({ status: 'removed' }),
    Report.countDocuments({ status: 'open' }),
    BorrowRequest.aggregate([{ $group: { _id: '$status', count: { $sum: 1 } } }]),
  ]);
  const requests = Object.fromEntries(byStatus.map((r) => [r._id, r.count]));
  res.json({ success: true, data: { users, suspended, activeItems, removedItems, openReports, requests, totalRequests: Object.values(requests).reduce((a, b) => a + b, 0) } });
});

export const listUsers = asyncHandler(async (req, res) => {
  const { page, limit, skip } = paging(req.query);
  const filter = {};
  if (req.query.q) { const rx = new RegExp(escapeRegex(String(req.query.q).trim()), 'i'); filter.$or = [{ name: rx }, { email: rx }]; }
  if (req.query.suspended === 'true') filter.isSuspended = true;
  const [users, total] = await Promise.all([
    User.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit).select('name email college department year role isSuspended createdAt avatar'),
    User.countDocuments(filter),
  ]);
  res.json({ success: true, data: { users }, meta: meta(page, limit, total) });
});

export const setSuspension = asyncHandler(async (req, res) => {
  const target = await User.findById(req.params.id);
  if (!target) throw new ApiError(404, 'User not found');
  // Guard rails: an admin cannot lock themselves out or suspend another admin.
  if (String(target._id) === String(req.user._id)) throw new ApiError(400, 'You cannot suspend your own account');
  if (target.role === 'admin') throw new ApiError(403, 'Admin accounts cannot be suspended here');
  target.isSuspended = req.body.suspended === true;
  await target.save();
  res.json({ success: true, data: { user: { _id: target._id, isSuspended: target.isSuspended } } });
});

export const listItems = asyncHandler(async (req, res) => {
  const { page, limit, skip } = paging(req.query);
  const filter = {};
  if (req.query.status) filter.status = req.query.status;
  if (req.query.q) filter.title = new RegExp(escapeRegex(String(req.query.q).trim()), 'i');
  const [items, total] = await Promise.all([
    Item.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit).populate('owner', 'name email'),
    Item.countDocuments(filter),
  ]);
  res.json({ success: true, data: { items }, meta: meta(page, limit, total) });
});

// Takes a listing down (soft delete), closes its open reports and tells the owner.
async function removeListing(item, adminId, reason) {
  item.status = 'removed';
  await item.save();
  await Report.updateMany({ item: item._id, status: 'open' }, { status: 'resolved', reviewedBy: adminId, reviewedAt: new Date() });
  await notify(item.owner, 'listing_removed', `Your listing "${item.title}" was removed by an admin${reason ? ` (${reason})` : ''}`, '/dashboard');
}

export const removeItem = asyncHandler(async (req, res) => {
  const item = await Item.findOne({ _id: req.params.id, status: 'active' });
  if (!item) throw new ApiError(404, 'Listing not found');
  await removeListing(item, req.user._id, 'policy violation');
  res.json({ success: true, data: { message: 'Listing removed' } });
});

export const listRequests = asyncHandler(async (req, res) => {
  const { page, limit, skip } = paging(req.query);
  const filter = req.query.status ? { status: req.query.status } : {};
  const [requests, total] = await Promise.all([
    BorrowRequest.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit).populate('item', 'title').populate('borrower', 'name').populate('owner', 'name'),
    BorrowRequest.countDocuments(filter),
  ]);
  res.json({ success: true, data: { requests }, meta: meta(page, limit, total) });
});

export const listReports = asyncHandler(async (req, res) => {
  const { page, limit, skip } = paging(req.query);
  const filter = { status: req.query.status || 'open' };
  const [reports, total] = await Promise.all([
    Report.find(filter)
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit)
      .populate('reporter', 'name')
      .populate({ path: 'item', select: 'title status owner', populate: { path: 'owner', select: 'name' } }),
    Report.countDocuments(filter),
  ]);
  res.json({ success: true, data: { reports }, meta: meta(page, limit, total) });
});

// action "resolve" (optionally removing the listing) or "dismiss" (report was unfounded).
export const reviewReport = asyncHandler(async (req, res) => {
  const report = await Report.findById(req.params.id);
  if (!report) throw new ApiError(404, 'Report not found');
  if (report.status !== 'open') throw new ApiError(409, 'This report was already reviewed');
  const { action, removeListing: remove } = req.body;
  if (action === 'resolve' && remove === true) {
    const item = await Item.findOne({ _id: report.item, status: 'active' });
    if (item) await removeListing(item, req.user._id, 'reported by the community');
  }
  report.status = action === 'dismiss' ? 'dismissed' : 'resolved';
  report.reviewedBy = req.user._id;
  report.reviewedAt = new Date();
  await report.save();
  res.json({ success: true, data: { report } });
});
