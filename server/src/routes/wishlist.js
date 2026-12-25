import { Router } from 'express';
import { listSaved, save, unsave } from '../controllers/wishlistController.js';
import { protect } from '../middleware/auth.js';

const router = Router();
router.use(protect);
router.get('/', listSaved);
router.post('/:itemId', save);
router.delete('/:itemId', unsave);
export default router;
