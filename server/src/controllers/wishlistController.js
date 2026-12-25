import Wishlist from '../models/Wishlist.js';
import Item from '../models/Item.js';
import ApiError from '../utils/ApiError.js';
import asyncHandler from '../utils/asyncHandler.js';

export const listSaved = asyncHandler(async (req, res) => {
  const rows = await Wishlist.find({ user: req.user._id }).sort({ createdAt: -1 }).populate({ path: 'item', populate: { path: 'owner', select: 'name avatar college department' } });
  // Items removed since saving are skipped rather than shown broken.
  const items = rows.map((r) => r.item).filter((i) => i && i.status === 'active').map((i) => i.toJSON());
  res.json({ success: true, data: { items, ids: items.map((i) => String(i._id)) } });
});

export const save = asyncHandler(async (req, res) => {
  const item = await Item.findOne({ _id: req.params.itemId, status: 'active' }).select('_id');
  if (!item) throw new ApiError(404, 'Item not found');
  // Upsert: saving an already-saved item succeeds without creating a duplicate.
  await Wishlist.updateOne({ user: req.user._id, item: item._id }, { $setOnInsert: { user: req.user._id, item: item._id } }, { upsert: true });
  res.status(201).json({ success: true, data: { saved: true } });
});

export const unsave = asyncHandler(async (req, res) => {
  await Wishlist.deleteOne({ user: req.user._id, item: req.params.itemId });
  res.json({ success: true, data: { saved: false } });
});
