import BorrowRequest from '../models/BorrowRequest.js';
import Review from '../models/Review.js';
import User from '../models/User.js';
import ApiError from '../utils/ApiError.js';
import asyncHandler from '../utils/asyncHandler.js';
import { notify } from '../utils/notify.js';

// Recalculates a user's stored average from their reviews (the source of truth).
export async function refreshRating(userId) {
  const [row] = await Review.aggregate([{ $match: { reviewee: userId } }, { $group: { _id: null, avg: { $avg: '$rating' }, count: { $sum: 1 } } }]);
  await User.updateOne({ _id: userId }, { ratingAvg: row ? Math.round(row.avg * 10) / 10 : 0, ratingCount: row ? row.count : 0 });
}

export const createReview = asyncHandler(async (req, res) => {
  const { requestId, rating, comment } = req.body;
  const request = await BorrowRequest.findById(requestId);
  if (!request) throw new ApiError(404, 'Transaction not found');

  const uid = String(req.user._id);
  const isOwner = String(request.owner) === uid;
  const isBorrower = String(request.borrower) === uid;
  if (!isOwner && !isBorrower) throw new ApiError(403, 'You were not part of this transaction');
  // Only finished transactions can be reviewed: that is what makes a review trustworthy.
  if (request.status !== 'completed') throw new ApiError(409, 'You can review once the item has been returned and confirmed');

  const reviewee = isOwner ? request.borrower : request.owner;
  let review;
  try {
    review = await Review.create({ request: request._id, item: request.item, reviewer: req.user._id, reviewee, rating: Number(rating), comment: comment || '' });
  } catch (err) {
    if (err.code === 11000) throw new ApiError(409, 'You have already reviewed this transaction'); // unique index
    throw err;
  }
  await refreshRating(reviewee);
  await notify(reviewee, 'review_received', `${req.user.name} left you a ${review.rating}-star review`, `/users/${reviewee}`);
  res.status(201).json({ success: true, data: { review } });
});

export const listUserReviews = asyncHandler(async (req, res) => {
  const reviews = await Review.find({ reviewee: req.params.id }).sort({ createdAt: -1 }).limit(30)
    .populate('reviewer', 'name avatar').populate('item', 'title');
  res.json({ success: true, data: { reviews } });
});
