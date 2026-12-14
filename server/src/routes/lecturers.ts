import { Router } from 'express';

import {
  deleteLecturer,
  patchLecturer,
  postLecturer,
  putLecturerQuota,
} from '../controllers/lecturerAdminController.js';
import { getLecturers } from '../controllers/lecturerController.js';
import { authenticate } from '../middleware/authenticate.js';
import { requireRole } from '../middleware/authorize.js';

import { getMyStudentsController } from '../controllers/lecturerBimbinganController.js';
import { getMyProgressBabController } from '../controllers/progressBabController.js';

export const lecturersRouter = Router();

lecturersRouter.get('/my/students', authenticate, requireRole('LECTURER'), getMyStudentsController);
lecturersRouter.get('/my/progress-bab', authenticate, requireRole('LECTURER'), getMyProgressBabController);
lecturersRouter.get('/', authenticate, getLecturers);
lecturersRouter.post('/', authenticate, requireRole('KAPRODI'), postLecturer);
lecturersRouter.patch('/:id', authenticate, requireRole('KAPRODI'), patchLecturer);
lecturersRouter.put('/:id/quota', authenticate, requireRole('KAPRODI'), putLecturerQuota);
lecturersRouter.delete('/:id', authenticate, requireRole('KAPRODI'), deleteLecturer);
