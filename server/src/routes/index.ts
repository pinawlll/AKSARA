import { Router } from 'express';

import { applicationsRouter } from './applications.js';
import { allocationsRouter } from './allocations.js';
import { authRouter } from './auth.js';
import { bimbinganRouter } from './bimbingan.js';
import { healthRouter } from './health.js';
import { lecturersRouter } from './lecturers.js';
import { periodsRouter } from './periods.js';
import { semproSidangRouter } from './semproSidang.js';
import { documentsRouter } from './documents.js';
import { notificationsRouter } from './notifications.js';
import { studentsRouter } from './students.js';

export const apiRouter = Router();

apiRouter.use('/health', healthRouter);
apiRouter.use('/auth', authRouter);
apiRouter.use('/bimbingan', bimbinganRouter);
apiRouter.use('/lecturers', lecturersRouter);
apiRouter.use('/applications', applicationsRouter);
apiRouter.use('/allocations', allocationsRouter);
apiRouter.use('/periods', periodsRouter);
apiRouter.use('/sempro-sidang', semproSidangRouter);
apiRouter.use('/documents', documentsRouter);
apiRouter.use('/notifications', notificationsRouter);
apiRouter.use('/students', studentsRouter);
