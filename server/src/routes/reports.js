import { Router } from 'express';
import { body } from 'express-validator';
import { createReport } from '../controllers/reportController.js';
import { protect } from '../middleware/auth.js';
import validate from '../middleware/validate.js';
import { REPORT_REASONS } from '../models/Report.js';

const router = Router();
router.post('/', protect, [
  body('itemId').isMongoId().withMessage('Invalid item'),
  body('reason').isIn(REPORT_REASONS).withMessage('Choose a reason'),
  body('details').optional({ values: 'falsy' }).trim().isLength({ max: 500 }).withMessage('Details can be at most 500 characters'),
], validate, createReport);
export default router;
