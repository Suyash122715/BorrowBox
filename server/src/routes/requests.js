import { Router } from 'express';
import { body } from 'express-validator';
import { createRequest, listIncoming, listOutgoing, updateStatus, updateMeetup, requestExtension, decideExtension, saveConditionCheck } from '../controllers/requestController.js';
import { protect } from '../middleware/auth.js';
import { uploadImage } from '../middleware/upload.js';
import validate from '../middleware/validate.js';
import { ACTIONS } from '../utils/requestWorkflow.js';

const router = Router();
router.use(protect);

router.post('/', [
  body('itemId').isMongoId().withMessage('Invalid item'),
  body('startDate').isISO8601().withMessage('Choose a start date'),
  body('endDate').isISO8601().withMessage('Choose an end date'),
  body('message').optional({ values: 'falsy' }).trim().isLength({ max: 300 }).withMessage('Message can be at most 300 characters'),
], validate, createRequest);
router.get('/outgoing', listOutgoing);
router.get('/incoming', listIncoming);
router.patch('/:id/status', [body('action').isIn(Object.keys(ACTIONS)).withMessage('Unknown action')], validate, updateStatus);
router.patch('/:id/meetup', [
  body('action').optional().isIn(['propose', 'accept']).withMessage('Invalid meet-up action'),
  body('place').optional({ values: 'falsy' }).trim().isLength({ max: 140 }).withMessage('Place is too long'),
  body('time').optional({ values: 'falsy' }).isISO8601().withMessage('Choose a valid date and time'),
], validate, updateMeetup);
router.post('/:id/extend', [
  body('newEndDate').isISO8601().withMessage('Choose a valid new end date'),
  body('reason').optional({ values: 'falsy' }).trim().isLength({ max: 300 }).withMessage('Reason can be at most 300 characters'),
], validate, requestExtension);
router.patch('/:id/extend', [
  body('action').isIn(['approve', 'decline']).withMessage('Action must be approve or decline'),
], validate, decideExtension);
router.post('/:id/condition', uploadImage.array('photos', 3), saveConditionCheck);

export default router;
