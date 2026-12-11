import { Router } from 'express';

import { authRouter } from './auth.js';
import { healthRouter } from './health.js';
import { lecturersRouter } from './lecturers.js';

export const apiRouter = Router();

apiRouter.use('/health', healthRouter);
apiRouter.use('/auth', authRouter);
apiRouter.use('/lecturers', lecturersRouter);
