import { Router } from 'express';
import { body } from 'express-validator';
import { createReview, listUserReviews } from '../controllers/reviewController.js';
import { protect } from '../middleware/auth.js';
import validate from '../middleware/validate.js';

const router = Router();
router.use(protect);
router.post('/', [
  body('requestId').isMongoId().withMessage('Invalid transaction'),
  body('rating').isInt({ min: 1, max: 5 }).withMessage('Choose a rating from 1 to 5'),
  body('comment').optional({ values: 'falsy' }).trim().isLength({ max: 500 }).withMessage('Comment can be at most 500 characters'),
], validate, createReview);
router.get('/user/:id', listUserReviews);
export default router;
