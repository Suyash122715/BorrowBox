import { Router } from 'express';
import { body } from 'express-validator';
import { listWanted, createWanted, closeWanted, respondToWanted } from '../controllers/wantedController.js';
import { protect } from '../middleware/auth.js';
import validate from '../middleware/validate.js';
import { CATEGORIES } from '../models/Item.js';

const router = Router();

router.get('/', listWanted);

router.post('/', protect, [
  body('title').trim().isLength({ min: 3, max: 100 }).withMessage('Title must be 3 to 100 characters'),
  body('category').isIn(CATEGORIES).withMessage('Choose a category'),
  body('neededBy').isISO8601().withMessage('Choose a needed-by date'),
  body('campusArea').trim().notEmpty().withMessage('Campus area is required').isLength({ max: 100 }),
  body('notes').optional({ values: 'falsy' }).trim().isLength({ max: 300 }),
], validate, createWanted);

router.delete('/:id', protect, closeWanted);

router.post('/:id/respond', protect, [
  body('itemId').optional({ values: 'falsy' }).isMongoId().withMessage('Invalid listing'),
], validate, respondToWanted);

export default router;
