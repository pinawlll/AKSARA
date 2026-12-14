import type { PoolClient } from 'pg';

import { pool } from '../db/pool.js';
import type { NotificationItem, NotificationListPage } from '../models/notification.js';

export interface NotificationInput {
  readonly userId: string;
  readonly type: string;
  readonly title: string;
  readonly message: string;
  readonly referenceId?: string | null;
}

export async function insertNotification(
  client: PoolClient,
  input: NotificationInput,
): Promise<string> {
  const result = await client.query<{ id: string }>(
    `insert into notifications (user_id, type, title, message, reference_id)
     values ($1, $2, $3, $4, $5)
     returning id`,
    [
      input.userId,
      input.type,
      input.title,
      input.message,
      input.referenceId ?? null,
    ],
  );
  return result.rows[0]!.id;
}

export interface NotificationListFilters {
  readonly unreadOnly?: boolean | undefined;
  readonly page: number;
  readonly limit: number;
}

export interface NotificationRow {
  id: string;
  user_id: string;
  type: string;
  title: string;
  message: string;
  reference_id: string | null;
  is_read: boolean;
  created_at: Date;
}

export async function findNotificationById(
  userId: string,
  notificationId: string,
): Promise<NotificationRow | null> {
  const result = await pool.query<NotificationRow>(
    `select id, user_id, type, title, message, reference_id, is_read, created_at
     from notifications
     where id = $1 and user_id = $2`,
    [notificationId, userId],
  );
  return result.rows[0] ?? null;
}

export async function listNotifications(
  userId: string,
  filters: NotificationListFilters,
): Promise<NotificationListPage> {
  const conditions: string[] = [];
  const parameters: Array<string | number | boolean> = [userId];
  if (filters.unreadOnly) {
    parameters.push(true);
    conditions.push(`is_read = $${parameters.length}`);
  }
  const whereClause = conditions.length > 0 ? `where ${conditions.join(' and ')}` : 'where user_id = $1';

  const countResult = await pool.query<{ total: number }>(
    `select count(*)::integer as total
     from notifications
     ${whereClause}`,
    parameters,
  );
  const total = countResult.rows[0]?.total ?? 0;
  const limitParameter = parameters.length + 1;
  const offsetParameter = parameters.length + 2;
  const rows = await pool.query<NotificationRow>(
    `select id, user_id, type, title, message, reference_id, is_read, created_at
     from notifications
     ${whereClause}
     order by created_at desc, id desc
     limit $${limitParameter} offset $${offsetParameter}`,
    [...parameters, filters.limit, (filters.page - 1) * filters.limit],
  );

  return {
    data: rows.rows.map((row) => toNotificationItem(row)),
    meta: {
      page: filters.page,
      limit: filters.limit,
      total,
      totalPages: Math.ceil(total / filters.limit),
      unreadCount: await countUnread(userId),
    },
  };
}

export async function countUnread(userId: string): Promise<number> {
  const result = await pool.query<{ count: number }>(
    'select count(*)::integer as count from notifications where user_id = $1 and is_read = false',
    [userId],
  );
  return result.rows[0]?.count ?? 0;
}

export async function markNotificationRead(
  client: PoolClient,
  notificationId: string,
  userId: string,
): Promise<boolean> {
  // Hanya baris milik userId yang boleh diperbarui.
  const result = await client.query(
    'update notifications set is_read = true where id = $1 and user_id = $2',
    [notificationId, userId],
  );
  return (result.rowCount ?? 0) > 0;
}

export async function markAllNotificationsRead(
  client: PoolClient,
  userId: string,
): Promise<number> {
  const result = await client.query(
    'update notifications set is_read = true where user_id = $1 and is_read = false',
    [userId],
  );
  return result.rowCount ?? 0;
}

/** Daftar user aktif berperan pada role tertentu. */
export async function findUserIdsByRole(
  client: PoolClient,
  role: string,
): Promise<string[]> {
  const result = await client.query<{ id: string }>(
    'select id from users where role = $1 and is_active = true order by id',
    [role],
  );
  return result.rows.map((row) => row.id);
}

/** Daftar user LECTURER yang dipetakan ke `lecturerId`. */
export async function findLecturerAccountUserIds(
  client: PoolClient,
  lecturerId: string,
): Promise<string[]> {
  const result = await client.query<{ user_id: string }>(
    'select user_id from lecturer_accounts where lecturer_id = $1 and user_role = \'LECTURER\' order by user_id',
    [lecturerId],
  );
  return result.rows.map((row) => row.user_id);
}

function toNotificationItem(row: NotificationRow): NotificationItem {
  return {
    id: row.id,
    type: row.type as NotificationItem['type'],
    title: row.title,
    message: row.message,
    referenceId: row.reference_id,
    isRead: row.is_read,
    createdAt: row.created_at.toISOString(),
  };
}
