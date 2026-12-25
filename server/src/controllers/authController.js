import User from '../models/User.js';
import ApiError from '../utils/ApiError.js';
import asyncHandler from '../utils/asyncHandler.js';
import { signToken } from '../utils/token.js';

export const register = asyncHandler(async (req, res) => {
  const { name, email, password, college, department, year } = req.body;
  // Only whitelisted fields are copied, so `role` or `isSuspended` in the body are ignored.
  const user = await User.create({
    name, email, password, college, department, year: Number(year),
    avatar: req.file ? `/uploads/${req.file.filename}` : '',
  });
  res.status(201).json({ success: true, data: { token: signToken(user._id), user: user.toPublic() } });
});

export const login = asyncHandler(async (req, res) => {
  const { email, password, remember } = req.body;
  const user = await User.findOne({ email }).select('+password +phone');
  // Same message for unknown email and wrong password, so accounts cannot be enumerated.
  if (!user || !(await user.comparePassword(password))) throw new ApiError(401, 'Invalid email or password');
  if (user.isSuspended) throw new ApiError(403, 'Your account has been suspended');
  res.json({ success: true, data: { token: signToken(user._id, remember === true || remember === 'true'), user: user.toPublic() } });
});

export const me = asyncHandler(async (req, res) => {
  const query = User.findById(req.user._id);
  const full = query && typeof query.select === 'function' ? await query.select('+phone') : await query;
  res.json({ success: true, data: { user: (full?.toPublic ? full : req.user).toPublic() } });
});
