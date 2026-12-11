import { Router } from 'express';

import { getLecturers } from '../controllers/lecturerController.js';
import { authenticate } from '../middleware/authenticate.js';

export const lecturersRouter = Router();

lecturersRouter.get('/', authenticate, getLecturers);
