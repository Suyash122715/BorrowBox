import fs from 'fs/promises';
import path from 'path';
import User from '../models/User.js';
import ApiError from '../utils/ApiError.js';
import asyncHandler from '../utils/asyncHandler.js';
import Item from '../models/Item.js';
import BorrowRequest from '../models/BorrowRequest.js';
import Review from '../models/Review.js';
import { UPLOAD_DIR } from '../middleware/upload.js';
import { isValidPhone } from '../utils/contactPrivacy.js';
import { isCollegeDomainMatch } from '../utils/trust.js';

// Public profile: no email, phone, or other private data. Includes activity stats and received reviews.
export const getUser = asyncHandler(async (req, res) => {
  const user = await User.findById(req.params.id).select('name email college department year avatar ratingAvg ratingCount createdAt isSuspended');
  if (!user || user.isSuspended) throw new ApiError(404, 'User not found');
  const [itemsListed, itemsBorrowed, completedLending, reviews] = await Promise.all([
    Item.countDocuments({ owner: user._id, status: 'active' }),
    BorrowRequest.countDocuments({ borrower: user._id, status: 'completed' }),
    BorrowRequest.countDocuments({ owner: user._id, status: 'completed' }),
    Review.find({ reviewee: user._id }).sort({ createdAt: -1 }).limit(20).populate('reviewer', 'name avatar').populate('item', 'title'),
  ]);
  const isBlocked = (req.user?.blockedUsers || []).some((id) => String(id) === String(user._id));
  const raw = user.toJSON ? user.toJSON() : { ...user };
  const collegeDomainVerified = isCollegeDomainMatch(raw.email);
  // Explicitly strip email so it is never exposed on public profiles.
  const { email, ...safeUser } = raw;
  res.json({
    success: true,
    data: {
      user: { ...safeUser, collegeDomainVerified },
      stats: { itemsListed, itemsBorrowed, completedLending },
      reviews,
      isBlocked,
    },
  });
});

export const updateMe = asyncHandler(async (req, res) => {
  const { name, college, department, year, phone, phoneShare } = req.body;
  const user = await User.findById(req.user._id).select('+phone');
  if (!user) throw new ApiError(404, 'User not found');
  if (name !== undefined) user.name = name;
  if (college !== undefined) user.college = college;
  if (department !== undefined) user.department = department;
  if (year !== undefined) user.year = Number(year);
  if (phone !== undefined) {
    const cleanPhone = String(phone).trim();
    if (!isValidPhone(cleanPhone)) throw new ApiError(400, 'Enter a valid phone number (7–15 digits, optional leading +)', { phone: 'Enter a valid phone number' });
    user.phone = cleanPhone;
  }
  if (phoneShare !== undefined) {
    if (!['never', 'after_approval'].includes(phoneShare)) {
      throw new ApiError(400, 'Invalid phone sharing preference', { phoneShare: 'Choose never or after approval' });
    }
    user.phoneShare = phoneShare;
  }
  if (req.file) {
    const old = user.avatar;
    user.avatar = `/uploads/${req.file.filename}`;
    // Remove the replaced file so uploads do not pile up. basename() blocks path tricks.
    if (old?.startsWith('/uploads/')) fs.unlink(path.join(UPLOAD_DIR, path.basename(old))).catch(() => {});
  }
  await user.save();
  res.json({ success: true, data: { user: user.toPublic() } });
});

export const listBlockedUsers = asyncHandler(async (req, res) => {
  const user = await User.findById(req.user._id).populate('blockedUsers', 'name avatar college department');
  res.json({ success: true, data: { users: user?.blockedUsers || [] } });
});

export const blockUser = asyncHandler(async (req, res) => {
  if (String(req.params.id) === String(req.user._id)) throw new ApiError(400, 'You cannot block yourself');
  const target = await User.findById(req.params.id).select('_id name');
  if (!target) throw new ApiError(404, 'User not found');
  await User.updateOne({ _id: req.user._id }, { $addToSet: { blockedUsers: target._id } });
  res.json({ success: true, data: { blocked: true, userId: target._id } });
});

export const unblockUser = asyncHandler(async (req, res) => {
  await User.updateOne({ _id: req.user._id }, { $pull: { blockedUsers: req.params.id } });
  res.json({ success: true, data: { blocked: false, userId: req.params.id } });
});
