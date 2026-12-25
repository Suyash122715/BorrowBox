import { Router } from 'express';
import { body } from 'express-validator';
import rateLimit from 'express-rate-limit';
import {
  listConversations,
  unreadMessagesCount,
  startConversation,
  getMessages,
  sendMessage,
  markConversationRead,
  reportConversation,
} from '../controllers/conversationController.js';
import { protect } from '../middleware/auth.js';
import validate from '../middleware/validate.js';
import { REPORT_REASONS } from '../models/Report.js';

const router = Router();
router.use(protect);

// Rate-limit message sending (30 messages per minute per IP/user). Disabled under test.
const messageLimiter = rateLimit({
  windowMs: 60 * 1000,
  limit: 30,
  standardHeaders: true,
  legacyHeaders: false,
  skip: () => process.env.NODE_ENV === 'test',
  message: { success: false, message: 'You are sending messages too quickly. Please wait a moment.' },
});

router.get('/', listConversations);
router.get('/unread-count', unreadMessagesCount);

router.post('/', [
  body('itemId').isMongoId().withMessage('Invalid item'),
  body('requestId').optional({ values: 'falsy' }).isMongoId().withMessage('Invalid request'),
], validate, startConversation);

router.get('/:id/messages', getMessages);

router.post('/:id/messages', messageLimiter, [
  body('text').trim().notEmpty().withMessage('Message cannot be empty').isLength({ max: 1000 }).withMessage('Message can be at most 1000 characters'),
], validate, sendMessage);

router.patch('/:id/read', markConversationRead);

router.post('/:id/report', [
  body('reason').isIn(REPORT_REASONS).withMessage('Choose a reason'),
  body('details').optional({ values: 'falsy' }).trim().isLength({ max: 500 }).withMessage('Details can be at most 500 characters'),
], validate, reportConversation);

export default router;
