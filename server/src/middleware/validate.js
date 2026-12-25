import { validationResult } from 'express-validator';
import ApiError from '../utils/ApiError.js';

// Run after express-validator chains; returns 400 with per-field messages.
export default function validate(req, res, next) {
  const result = validationResult(req);
  if (result.isEmpty()) return next();
  const errors = {};
  result.array().forEach((e) => { if (!errors[e.path]) errors[e.path] = e.msg; });
  next(new ApiError(400, 'Please fix the highlighted fields', errors));
}
