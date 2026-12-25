import { Router } from 'express';
import { body } from 'express-validator';
import { register, login, me } from '../controllers/authController.js';
import { protect } from '../middleware/auth.js';
import { uploadImage } from '../middleware/upload.js';
import validate from '../middleware/validate.js';

const router = Router();

export const profileRules = [
  body('name').trim().isLength({ min: 2, max: 60 }).withMessage('Name must be 2 to 60 characters'),
  body('college').trim().notEmpty().withMessage('College is required').isLength({ max: 100 }),
  body('department').trim().notEmpty().withMessage('Department is required').isLength({ max: 80 }),
  body('year').isInt({ min: 1, max: 6 }).withMessage('Year must be between 1 and 6'),
];

const registerRules = [
  ...profileRules,
  body('email').trim().isEmail().withMessage('Enter a valid email address').normalizeEmail({ gmail_remove_dots: false }),
  body('password')
    .isLength({ min: 8 }).withMessage('Password must be at least 8 characters')
    .matches(/[A-Za-z]/).withMessage('Password must contain a letter')
    .matches(/\d/).withMessage('Password must contain a number'),
  body('confirmPassword').custom((v, { req }) => v === req.body.password).withMessage('Passwords do not match'),
];

const loginRules = [
  body('email').trim().isEmail().withMessage('Enter a valid email address').normalizeEmail({ gmail_remove_dots: false }),
  body('password').notEmpty().withMessage('Password is required'),
];

// multer runs first so multipart text fields are available to the validators.
router.post('/register', uploadImage.single('avatar'), registerRules, validate, register);
router.post('/login', loginRules, validate, login);
router.get('/me', protect, me);

export default router;
