import express from 'express';
import { Router } from 'express';

import {
  getApplication,
  getKaprodiApplications,
  getLecturerAssignedApplications,
  getMyApplicationHistory,
  postApproveApplication,
  postApplication,
  postRejectApplication,
} from '../controllers/applicationController.js';
import { getApplicationStatsController } from '../controllers/applicationStatsController.js';
import {
  postAttachDocument,
  postResubmit,
  postRequestRevision,
  getApplicationDocuments,
  getTimeline,
} from '../controllers/applicationRevisionController.js';
import { authenticate } from '../middleware/authenticate.js';
import { requireRole } from '../middleware/authorize.js';

export const applicationsRouter = Router();

applicationsRouter.post('/', authenticate, requireRole('STUDENT'), postApplication);
applicationsRouter.get('/me', authenticate, requireRole('STUDENT'), getMyApplicationHistory);
applicationsRouter.get('/assigned', authenticate, requireRole('LECTURER'), getLecturerAssignedApplications);
applicationsRouter.get('/stats', authenticate, requireRole('KAPRODI'), getApplicationStatsController);
applicationsRouter.get('/', authenticate, requireRole('KAPRODI'), getKaprodiApplications);
applicationsRouter.get('/:id', authenticate, getApplication);
applicationsRouter.post(
  '/:id/approve',
  authenticate,
  requireRole('KAPRODI'),
  postApproveApplication,
);
applicationsRouter.post('/:id/reject', authenticate, requireRole('KAPRODI'), postRejectApplication);

// Dokumen proposal: body mentah (raw PDF) — CONTENT-TYPE client diabaikan; service divalidasi dari signature bytes.
applicationsRouter.post(
  '/:id/documents',
  authenticate,
  requireRole('STUDENT'),
  express.raw({ type: () => true, limit: '10mb' }),
  postAttachDocument,
);
applicationsRouter.post(
  '/:id/resubmit',
  authenticate,
  requireRole('STUDENT'),
  express.raw({ type: () => true, limit: '10mb' }),
  postResubmit,
);
applicationsRouter.post(
  '/:id/revisions',
  authenticate,
  postRequestRevision,
);
applicationsRouter.get('/:id/documents', authenticate, getApplicationDocuments);
applicationsRouter.get('/:id/timeline', authenticate, getTimeline);
