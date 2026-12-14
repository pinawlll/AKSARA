import { Router } from 'express';

import {
  getAllocationReadinessController,
  getMyReadinessController,
  requestSemproController,
  requestSidangController,
  reviewSemproController,
  reviewSidangController,
} from '../controllers/semproSidangController.js';
import { authenticate } from '../middleware/authenticate.js';
import { requireRole } from '../middleware/authorize.js';

export const semproSidangRouter = Router();

// Mahasiswa: ajukan kesiapan sempro / sidang
semproSidangRouter.post('/sempro/request', authenticate, requireRole('STUDENT'), requestSemproController);
semproSidangRouter.post('/sidang/request', authenticate, requireRole('STUDENT'), requestSidangController);
semproSidangRouter.get('/me', authenticate, requireRole('STUDENT'), getMyReadinessController);

// Dosen pembimbing: nilai kesiapan
semproSidangRouter.post('/sempro/review', authenticate, requireRole('LECTURER'), reviewSemproController);
semproSidangRouter.post('/sidang/review', authenticate, requireRole('LECTURER'), reviewSidangController);

// Dosen / Kaprodi: lihat kesiapan per alokasi
semproSidangRouter.get(
  '/allocations/:allocationId',
  authenticate,
  requireRole('LECTURER', 'KAPRODI'),
  getAllocationReadinessController,
);
