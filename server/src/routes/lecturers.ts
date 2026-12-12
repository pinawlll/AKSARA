import { Router } from 'express';

import {
  patchLecturer,
  postLecturer,
  putLecturerQuota,
} from '../controllers/lecturerAdminController.js';
import { getLecturers } from '../controllers/lecturerController.js';
import { authenticate } from '../middleware/authenticate.js';
import { requireRole } from '../middleware/authorize.js';

export const lecturersRouter = Router();

lecturersRouter.get('/', authenticate, getLecturers);
lecturersRouter.post('/', authenticate, requireRole('KAPRODI'), postLecturer);
lecturersRouter.patch('/:id', authenticate, requireRole('KAPRODI'), patchLecturer);
lecturersRouter.put('/:id/quota', authenticate, requireRole('KAPRODI'), putLecturerQuota);
