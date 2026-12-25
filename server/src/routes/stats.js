import { Router } from 'express';
import User from '../models/User.js';
import Item, { startOfTodayUTC } from '../models/Item.js';
import BorrowRequest from '../models/BorrowRequest.js';
import asyncHandler from '../utils/asyncHandler.js';

const router = Router();

// Public, aggregate-only numbers computed directly from the database (no invented figures).
router.get('/', asyncHandler(async (req, res) => {
  const [members, listings, availableNow, completed] = await Promise.all([
    User.countDocuments({ isSuspended: false }),
    Item.countDocuments({ status: 'active' }),
    Item.countDocuments({ status: 'active', isAvailable: true, availableTo: { $gte: startOfTodayUTC() } }),
    BorrowRequest.find({ status: 'completed' }).select('startDate endDate'),
  ]);

  const loansCompleted = completed.length;
  const totalDaysLent = completed.reduce((sum, r) => {
    const days = Math.max(1, Math.round((new Date(r.endDate) - new Date(r.startDate)) / 864e5) + 1);
    return sum + days;
  }, 0);

  res.json({
    success: true,
    data: { members, activeMembers: members, listings, availableNow, loansCompleted, totalDaysLent },
  });
}));

export default router;
