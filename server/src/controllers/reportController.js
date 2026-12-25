import Report from '../models/Report.js';
import Item from '../models/Item.js';
import ApiError from '../utils/ApiError.js';
import asyncHandler from '../utils/asyncHandler.js';

export const createReport = asyncHandler(async (req, res) => {
  const { itemId, reason, details } = req.body;
  const item = await Item.findOne({ _id: itemId, status: 'active' });
  if (!item) throw new ApiError(404, 'Item not found');
  if (String(item.owner) === String(req.user._id)) throw new ApiError(403, 'You cannot report your own listing');
  try {
    const report = await Report.create({ reporter: req.user._id, item: item._id, reason, details: details || '' });
    res.status(201).json({ success: true, data: { report } });
  } catch (err) {
    if (err.code === 11000) throw new ApiError(409, 'You have already reported this listing'); // unique index
    throw err;
  }
});
