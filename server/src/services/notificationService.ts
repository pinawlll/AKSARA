import type { PoolClient } from 'pg';

import { ApiError } from '../errors/ApiError.js';
import type { NotificationListPage } from '../models/notification.js';
import {
  countUnread,
  findNotificationById,
  findLecturerAccountUserIds,
  findUserIdsByRole,
  insertNotification,
  listNotifications,
  markAllNotificationsRead,
  markNotificationRead,
} from '../repositories/notificationRepository.js';

export interface NotificationListInput {
  readonly unreadOnly?: boolean | undefined;
  readonly page: number;
  readonly limit: number;
}

export function getMyNotifications(
  userId: string,
  input: NotificationListInput,
): Promise<NotificationListPage> {
  return listNotifications(userId, input);
}

export function getMyUnreadCount(userId: string): Promise<number> {
  return countUnread(userId);
}

export async function markMyNotificationRead(
  userId: string,
  notificationId: string,
): Promise<void> {
  const existing = await findNotificationById(userId, notificationId);
  if (!existing) {
    throw new ApiError(404, 'NOT_FOUND', 'Notifikasi tidak ditemukan.');
  }
  // Idempotent: membaca notifikasi yang sudah dibaca tetap 200.
  await markNotificationReadWithPool(userId, notificationId);
}

export function markAllMyNotificationsRead(userId: string): Promise<number> {
  return markAllNotificationsReadWithPool(userId);
}

/*
 * Helper penulisan notifikasi di dalam transaksi domain (atomik/outbox).
 * Semua helper menerima PoolClient yang sama dengan mutasi domain.
 */

export async function notifyKaprodiApplicationSubmitted(
  client: PoolClient,
  applicationId: string,
  title: string,
): Promise<void> {
  const recipients = await findUserIdsByRole(client, 'KAPRODI');
  await Promise.all(
    recipients.map((userId) =>
      insertNotification(client, {
        userId,
        type: 'APPLICATION_SUBMITTED',
        title: 'Pengajuan baru',
        message: `Pengajuan "${title}" menunggu validasi.`,
        referenceId: applicationId,
      }),
    ),
  );
}

export async function notifyStudentRevisionRequested(
  client: PoolClient,
  applicationId: string,
  studentId: string,
  reason: string,
): Promise<void> {
  await insertNotification(client, {
    userId: studentId,
    type: 'REVISION_REQUESTED',
    title: 'Revisi proposal diminta',
    message: `Pengajuan Anda membutuhkan revisi: ${reason}`,
    referenceId: applicationId,
  });
}

export async function notifyReviewersDocumentResubmitted(
  client: PoolClient,
  applicationId: string,
  lecturerId: string,
  title: string,
): Promise<void> {
  const [kaprodiIds, lecturerUserIds] = await Promise.all([
    findUserIdsByRole(client, 'KAPRODI'),
    findLecturerAccountUserIds(client, lecturerId),
  ]);
  const recipients = [...new Set([...kaprodiIds, ...lecturerUserIds])];
  await Promise.all(
    recipients.map((userId) =>
      insertNotification(client, {
        userId,
        type: 'DOCUMENT_RESUBMITTED',
        title: 'Revisi proposal dikirim',
        message: `Mahasiswa mengirim versi baru untuk pengajuan "${title}".`,
        referenceId: applicationId,
      }),
    ),
  );
}

export async function notifyStudentApplicationApproved(
  client: PoolClient,
  applicationId: string,
  studentId: string,
): Promise<void> {
  await insertNotification(client, {
    userId: studentId,
    type: 'APPLICATION_APPROVED',
    title: 'Pengajuan disetujui',
    message: 'Pengajuan Anda telah disetujui dan dosen pembimbing ditetapkan.',
    referenceId: applicationId,
  });
}

export async function notifyStudentApplicationRejected(
  client: PoolClient,
  applicationId: string,
  studentId: string,
  reason: string,
): Promise<void> {
  await insertNotification(client, {
    userId: studentId,
    type: 'APPLICATION_REJECTED',
    title: 'Pengajuan ditolak',
    message: `Pengajuan Anda ditolak: ${reason}`,
    referenceId: applicationId,
  });
}

/** Internal: mark-read di luar transaksi memakai helper repository berbasis client. */
async function markNotificationReadWithPool(userId: string, notificationId: string): Promise<void> {
  const { withTransaction } = await import('../db/transaction.js');
  await withTransaction(async (client) => {
    await markNotificationRead(client, notificationId, userId);
  });
}

async function markAllNotificationsReadWithPool(userId: string): Promise<number> {
  const { withTransaction } = await import('../db/transaction.js');
  return withTransaction(async (client) => markAllNotificationsRead(client, userId));
}
