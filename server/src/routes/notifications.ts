import { Router } from 'express';

import {
  getNotifications,
  getUnreadNotificationCount,
  postMarkAllNotificationsRead,
  postMarkNotificationRead,
} from '../controllers/notificationController.js';
import { authenticate } from '../middleware/authenticate.js';

export const notificationsRouter = Router();

notificationsRouter.get('/', authenticate, getNotifications);
notificationsRouter.get('/unread-count', authenticate, getUnreadNotificationCount);
notificationsRouter.post(
  '/read-all',
  authenticate,
  postMarkAllNotificationsRead,
);
notificationsRouter.post('/:id/read', authenticate, postMarkNotificationRead);
