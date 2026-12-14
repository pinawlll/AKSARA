import { Router } from 'express';

import {
  getPeriodsHandler,
  patchPeriodHandler,
  postActivatePeriodHandler,
  postClosePeriodHandler,
  postPeriodHandler,
} from '../controllers/academicPeriodController.js';
import { authenticate } from '../middleware/authenticate.js';
import { requireRole } from '../middleware/authorize.js';

export const periodsRouter = Router();

periodsRouter.get('/', authenticate, getPeriodsHandler);
periodsRouter.post('/', authenticate, requireRole('KAPRODI'), postPeriodHandler);
periodsRouter.patch('/:id', authenticate, requireRole('KAPRODI'), patchPeriodHandler);
periodsRouter.post(
  '/:id/activate',
  authenticate,
  requireRole('KAPRODI'),
  postActivatePeriodHandler,
);
periodsRouter.post('/:id/close', authenticate, requireRole('KAPRODI'), postClosePeriodHandler);
