import { Router } from 'express';
import { list, unreadCount, markRead, markAllRead } from '../controllers/notificationController.js';
import { protect } from '../middleware/auth.js';

const router = Router();
router.use(protect);
router.get('/', list);
router.get('/unread-count', unreadCount);
router.patch('/read-all', markAllRead); // before '/:id/read' so "read-all" is not read as an id
router.patch('/:id/read', markRead);
export default router;
