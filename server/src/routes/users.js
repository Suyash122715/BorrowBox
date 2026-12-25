import { Router } from 'express';
import { body } from 'express-validator';
import { getUser, updateMe, listBlockedUsers, blockUser, unblockUser } from '../controllers/userController.js';
import { protect } from '../middleware/auth.js';
import { uploadImage } from '../middleware/upload.js';
import validate from '../middleware/validate.js';
import { profileRules } from './auth.js';

const router = Router();
// Same rules as registration, but every field optional on update.
const updateRules = [
  ...profileRules.map((r) => r.optional()),
  body('phone').optional().trim().isLength({ max: 20 }).withMessage('Phone number is too long'),
  body('phoneShare').optional().isIn(['never', 'after_approval']).withMessage('Choose never or after approval'),
];

router.put('/me', protect, uploadImage.single('avatar'), updateRules, validate, updateMe);
router.get('/me/blocked', protect, listBlockedUsers);
router.post('/:id/block', protect, blockUser);
router.delete('/:id/block', protect, unblockUser);
router.get('/:id', protect, getUser);

export default router;
