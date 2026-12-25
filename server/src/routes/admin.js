import { Router } from 'express';
import { body } from 'express-validator';
import * as admin from '../controllers/adminController.js';
import { protect, restrictTo } from '../middleware/auth.js';
import validate from '../middleware/validate.js';

const router = Router();
// Every admin route requires a valid login AND the admin role, enforced here on the server.
router.use(protect, restrictTo('admin'));

router.get('/stats', admin.stats);
router.get('/users', admin.listUsers);
router.patch('/users/:id/suspension', [body('suspended').isBoolean({ strict: true }).withMessage('suspended must be true or false')], validate, admin.setSuspension);
router.get('/items', admin.listItems);
router.delete('/items/:id', admin.removeItem);
router.get('/requests', admin.listRequests);
router.get('/reports', admin.listReports);
router.patch('/reports/:id', [
  body('action').isIn(['resolve', 'dismiss']).withMessage('Action must be resolve or dismiss'),
  body('removeListing').optional().isBoolean({ strict: true }),
], validate, admin.reviewReport);

export default router;
