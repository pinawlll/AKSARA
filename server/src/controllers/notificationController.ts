import type { Request, Response } from 'express';
import { z } from 'zod';

import { ApiError } from '../errors/ApiError.js';
import {
  getMyNotifications,
  getMyUnreadCount,
  markAllMyNotificationsRead,
  markMyNotificationRead,
} from '../services/notificationService.js';

const listQuerySchema = z
  .object({
    unreadOnly: z
      .enum(['true', 'false'])
      .optional()
      .transform((value) => value === 'true'),
    page: z.coerce.number().int().min(1).default(1),
    limit: z.coerce.number().int().min(1).max(100).default(20),
  })
  .strict();

const idSchema = z.string().uuid();

function requireUser(request: Request) {
  if (!request.user) {
    throw new ApiError(401, 'UNAUTHORIZED', 'Token autentikasi diperlukan.');
  }
  return request.user;
}

export async function getNotifications(request: Request, response: Response): Promise<void> {
  const user = requireUser(request);
  const parsed = listQuerySchema.safeParse(request.query);
  if (!parsed.success) {
    throw new ApiError(400, 'VALIDATION_ERROR', 'Filter atau pagination notifikasi tidak valid.');
  }

  const page = await getMyNotifications(user.id, parsed.data);
  response.status(200).json({ data: page.data, meta: page.meta });
}

export async function getUnreadNotificationCount(
  request: Request,
  response: Response,
): Promise<void> {
  const user = requireUser(request);
  const count = await getMyUnreadCount(user.id);
  response.status(200).json({ data: { count } });
}

export async function postMarkNotificationRead(
  request: Request,
  response: Response,
): Promise<void> {
  const user = requireUser(request);
  const parsed = idSchema.safeParse(request.params.id);
  if (!parsed.success) {
    throw new ApiError(400, 'VALIDATION_ERROR', 'ID notifikasi tidak valid.');
  }
  await markMyNotificationRead(user.id, parsed.data);
  response.status(200).json({ data: { id: parsed.data, isRead: true } });
}

export async function postMarkAllNotificationsRead(
  request: Request,
  response: Response,
): Promise<void> {
  const user = requireUser(request);
  const updated = await markAllMyNotificationsRead(user.id);
  response.status(200).json({ data: { updated } });
}
