import { Router } from 'express';
import { getSummary } from '../controllers/dashboardController.js';
import { validateFor } from '../middleware/validate.js';

const router = Router();
router.get('/summary', validateFor('dashboard')({}), getSummary);
export default router;
