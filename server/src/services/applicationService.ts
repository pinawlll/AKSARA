import { ApiError } from '../errors/ApiError.js';
import type {
  ApplicationListItem,
  ApplicationListPage,
  ApplicationStatus,
  ApprovedApplication,
  RejectedApplication,
  SubmittedApplication,
} from '../models/application.js';
import type { PublicUser } from '../models/user.js';
import {
  findApplicationById,
  findFirstFreeLecturerSlot,
  insertAllocation,
  insertOpenApplication,
  listApplications as listApplicationRecords,
  lockApplicationForApproval,
  lockApplicationForRejection,
  markApplicationRejected,
} from '../repositories/applicationRepository.js';
import type { ApplicationListFilters } from '../repositories/applicationRepository.js';
import { withTransaction } from '../db/transaction.js';
import { lockLecturer } from '../repositories/lecturerAdminRepository.js';
import { assertCanAccessApplication } from './ownership.js';

export interface SubmitApplicationInput {
  readonly studentId: string;
  readonly lecturerId: string;
  readonly title: string;
  readonly proposalSummary: string;
}

function isConstraintViolation(error: unknown, code: string, constraint: string): boolean {
  return (
    typeof error === 'object' &&
    error !== null &&
    'code' in error &&
    error.code === code &&
    'constraint' in error &&
    error.constraint === constraint
  );
}

export async function submitApplication(
  input: SubmitApplicationInput,
): Promise<SubmittedApplication> {
  try {
    return await insertOpenApplication(input);
  } catch (error) {
    if (isConstraintViolation(error, '23505', 'applications_one_open_per_student')) {
      throw new ApiError(409, 'ACTIVE_APPLICATION_EXISTS', 'Anda masih memiliki pengajuan aktif.');
    }
    if (isConstraintViolation(error, '23503', 'applications_lecturer_fk')) {
      throw new ApiError(404, 'NOT_FOUND', 'Dosen tidak ditemukan.');
    }
    throw error;
  }
}

export interface ApplicationListInput {
  readonly status?: ApplicationStatus | undefined;
  readonly page: number;
  readonly limit: number;
}

export function getMyApplications(
  studentId: string,
  input: ApplicationListInput,
): Promise<ApplicationListPage> {
  const filters: ApplicationListFilters = { ...input, studentId };
  return listApplicationRecords(filters);
}

export function getApplicationsForKaprodi(
  input: ApplicationListInput,
): Promise<ApplicationListPage> {
  return listApplicationRecords(input);
}

export async function getApplicationDetail(
  applicationId: string,
  user: PublicUser,
): Promise<ApplicationListItem> {
  const application = await findApplicationById(applicationId);
  if (!application) {
    throw new ApiError(404, 'NOT_FOUND', 'Pengajuan tidak ditemukan.');
  }

  assertCanAccessApplication(user, application);
  return application;
}

export async function approveApplication(
  applicationId: string,
  approverId: string,
): Promise<ApprovedApplication> {
  try {
    return await withTransaction(async (client) => {
      const application = await lockApplicationForApproval(client, applicationId);
      if (!application) {
        throw new ApiError(404, 'NOT_FOUND', 'Pengajuan tidak ditemukan.');
      }
      if (application.decision !== 'OPEN' || application.hasAllocation) {
        throw new ApiError(
          409,
          'APPLICATION_NOT_PENDING',
          'Hanya pengajuan PENDING yang dapat disetujui.',
        );
      }

      // Stable lock order: application first, then lecturer; reject and quota paths never reverse it.
      if (!(await lockLecturer(client, application.lecturerId))) {
        throw new ApiError(404, 'NOT_FOUND', 'Dosen tidak ditemukan.');
      }
      // READ COMMITTED: find the slot in a new statement after the lecturer lock.
      const freeSlot = await findFirstFreeLecturerSlot(client, application.lecturerId);
      if (freeSlot === null) {
        throw new ApiError(409, 'QUOTA_FULL', 'Kuota dosen sudah penuh.');
      }
      return insertAllocation(
        client,
        applicationId,
        application.studentId,
        application.lecturerId,
        freeSlot,
        approverId,
      );
    });
  } catch (error) {
    if (isConstraintViolation(error, '23505', 'allocations_slot_unique')) {
      throw new ApiError(
        409,
        'SLOT_CONFLICT',
        'Slot baru saja digunakan. Muat ulang lalu coba lagi.',
      );
    }
    if (
      isConstraintViolation(error, '23505', 'allocations_application_id_unique') ||
      isConstraintViolation(error, '23505', 'allocations_student_id_unique')
    ) {
      throw new ApiError(409, 'APPLICATION_NOT_PENDING', 'Pengajuan tidak lagi berstatus PENDING.');
    }
    if (
      typeof error === 'object' &&
      error !== null &&
      'code' in error &&
      (error.code === '57014' || error.code === '55P03')
    ) {
      throw new ApiError(
        503,
        'DATABASE_TIMEOUT',
        'Database sedang sibuk. Silakan muat ulang dan coba lagi.',
      );
    }
    throw error;
  }
}

export function rejectApplication(
  applicationId: string,
  reviewerId: string,
  reason: string,
): Promise<RejectedApplication> {
  return withTransaction(async (client) => {
    const application = await lockApplicationForRejection(client, applicationId);
    if (!application) {
      throw new ApiError(404, 'NOT_FOUND', 'Pengajuan tidak ditemukan.');
    }
    if (application.decision !== 'OPEN' || application.hasAllocation) {
      throw new ApiError(
        409,
        'APPLICATION_NOT_PENDING',
        'Hanya pengajuan PENDING yang dapat ditolak.',
      );
    }

    return markApplicationRejected(client, applicationId, reviewerId, reason);
  });
}
