import { Router } from 'express';
import { body } from 'express-validator';
import { listItems, myItems, getItem, createItem, updateItem, deleteItem } from '../controllers/itemController.js';
import { protect } from '../middleware/auth.js';
import { uploadImage } from '../middleware/upload.js';
import validate from '../middleware/validate.js';
import { CATEGORIES, CONDITIONS } from '../models/Item.js';

const router = Router();

export const itemRules = [
  body('title').trim().isLength({ min: 3, max: 100 }).withMessage('Title must be 3 to 100 characters'),
  body('description').trim().isLength({ min: 10, max: 1000 }).withMessage('Description must be 10 to 1000 characters'),
  body('category').isIn(CATEGORIES).withMessage('Choose a category'),
  body('condition').isIn(CONDITIONS).withMessage('Choose a condition'),
  body('lendingType').isIn(['free', 'paid']).withMessage('Choose Free or Paid'),
  // Price is only required (and must be positive) for paid items.
  body('pricePerDay').if(body('lendingType').equals('paid')).isFloat({ gt: 0, max: 10000 }).withMessage('Enter a price per day between 1 and 10000'),
  body('location').trim().isLength({ min: 2, max: 100 }).withMessage('Enter a campus location'),
  body('availableFrom').isISO8601().withMessage('Enter a valid start date'),
  body('availableTo').isISO8601().withMessage('Enter a valid end date')
    .custom((v, { req }) => new Date(v) >= new Date(req.body.availableFrom)).withMessage('End date must be on or after the start date'),
  body('instructions').optional({ values: 'falsy' }).trim().isLength({ max: 500 }).withMessage('Instructions can be at most 500 characters'),
];

router.get('/', listItems);
router.get('/mine', protect, myItems); // declared before '/:id' so "mine" is not read as an id
router.get('/:id', getItem);
router.post('/', protect, uploadImage.array('images', 5), itemRules, validate, createItem);
router.put('/:id', protect, uploadImage.array('images', 5), itemRules, validate, updateItem);
router.delete('/:id', protect, deleteItem);

export default router;
