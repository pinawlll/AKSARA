import { Router } from 'express';

import { getAllocationList } from '../controllers/allocationController.js';
import { authenticate } from '../middleware/authenticate.js';
import { requireRole } from '../middleware/authorize.js';

export const allocationsRouter = Router();
allocationsRouter.get('/', authenticate, requireRole('KAPRODI'), getAllocationList);
