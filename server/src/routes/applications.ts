import { Router } from 'express';

import {
  getApplication,
  getKaprodiApplications,
  getMyApplicationHistory,
  postApproveApplication,
  postApplication,
  postRejectApplication,
} from '../controllers/applicationController.js';
import { authenticate } from '../middleware/authenticate.js';
import { requireRole } from '../middleware/authorize.js';

export const applicationsRouter = Router();

applicationsRouter.post('/', authenticate, requireRole('STUDENT'), postApplication);
applicationsRouter.get('/me', authenticate, requireRole('STUDENT'), getMyApplicationHistory);
applicationsRouter.get('/', authenticate, requireRole('KAPRODI'), getKaprodiApplications);
applicationsRouter.get('/:id', authenticate, getApplication);
applicationsRouter.post(
  '/:id/approve',
  authenticate,
  requireRole('KAPRODI'),
  postApproveApplication,
);
applicationsRouter.post('/:id/reject', authenticate, requireRole('KAPRODI'), postRejectApplication);
