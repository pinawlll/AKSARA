import { ApiError } from '../errors/ApiError.js';
import type { LecturerQuota } from '../models/lecturer.js';
import {
  deleteEmptyLecturerSlots,
  deleteLecturer as deleteLecturerRepo,
  findLecturerCapacitySnapshot,
  findLecturerQuota,
  insertLecturer,
  insertLecturerSlots,
  lockLecturer,
  updateLecturer as updateLecturerRecord,
} from '../repositories/lecturerAdminRepository.js';
import { withTransaction } from '../db/transaction.js';

export interface CreateLecturerInput {
  readonly lecturerCode: string;
  readonly name: string;
  readonly capacity: number;
}

export interface UpdateLecturerInput {
  readonly lecturerCode?: string | undefined;
  readonly name?: string | undefined;
  readonly expertise?: string[] | undefined;
  readonly bio?: string | null | undefined;
}

export interface DeleteLecturerResult {
  readonly success: boolean;
}

function isLecturerCodeConflict(error: unknown): boolean {
  return (
    typeof error === 'object' &&
    error !== null &&
    'code' in error &&
    error.code === '23505' &&
    'constraint' in error &&
    error.constraint === 'lecturers_lecturer_code_unique'
  );
}

async function mapLecturerCodeConflict<T>(operation: () => Promise<T>): Promise<T> {
  try {
    return await operation();
  } catch (error) {
    if (isLecturerCodeConflict(error)) {
      throw new ApiError(409, 'LECTURER_CODE_EXISTS', 'Kode dosen sudah digunakan.');
    }
    throw error;
  }
}

export async function createLecturer(input: CreateLecturerInput): Promise<LecturerQuota> {
  return mapLecturerCodeConflict(() =>
    withTransaction((client) =>
      insertLecturer(client, input.lecturerCode, input.name, input.capacity),
    ),
  );
}

export async function updateLecturer(
  lecturerId: string,
  input: UpdateLecturerInput,
): Promise<LecturerQuota | null> {
  const normalizedExpertise =
    input.expertise !== undefined
      ? [...new Set(input.expertise.map((item) => item.trim()).filter(Boolean))]
      : undefined;
  return mapLecturerCodeConflict(() =>
    withTransaction((client) =>
      updateLecturerRecord(
        client,
        lecturerId,
        input.lecturerCode,
        input.name,
        normalizedExpertise,
        input.bio,
      ),
    ),
  );
}

export async function setLecturerCapacity(
  lecturerId: string,
  capacity: number,
): Promise<LecturerQuota | null> {
  return withTransaction(async (client) => {
    if (!(await lockLecturer(client, lecturerId))) {
      return null;
    }

    const current = await findLecturerCapacitySnapshot(client, lecturerId);
    if (capacity < current.allocated) {
      throw new ApiError(
        409,
        'QUOTA_BELOW_ALLOCATED',
        'Kapasitas tidak boleh lebih kecil dari jumlah mahasiswa teralokasi.',
      );
    }

    if (capacity > current.capacity) {
      await insertLecturerSlots(
        client,
        lecturerId,
        current.maxSlotNo + 1,
        current.maxSlotNo + (capacity - current.capacity),
      );
    } else if (capacity < current.capacity) {
      const removed = await deleteEmptyLecturerSlots(
        client,
        lecturerId,
        current.capacity - capacity,
      );
      if (removed !== current.capacity - capacity) {
        throw new Error('Could not remove the expected number of empty lecturer slots.');
      }
    }

    const lecturer = await findLecturerQuota(client, lecturerId);
    if (!lecturer || lecturer.capacity !== capacity) {
      throw new Error('Lecturer capacity did not match the requested value after update.');
    }
    return lecturer;
  });
}

export async function deleteLecturer(lecturerId: string): Promise<boolean> {
  return withTransaction((client) => deleteLecturerRepo(client, lecturerId));
}
