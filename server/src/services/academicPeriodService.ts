import { withTransaction } from '../db/transaction.js';
import { ApiError } from '../errors/ApiError.js';
import type { AcademicPeriod } from '../models/academicPeriod.js';
import {
  activatePeriodTx,
  checkOverlap,
  closePeriodTx,
  findPeriodById,
  insertPeriod,
  listPeriods as listPeriodRecords,
  updatePeriod as updatePeriodRecord,
} from '../repositories/academicPeriodRepository.js';

const LEGACY_CODE = 'LEGACY';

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

function assertValidRange(startsOn: string, endsOn: string): void {
  if (startsOn > endsOn) {
    throw new ApiError(
      400,
      'VALIDATION_ERROR',
      'Tanggal mulai periode tidak boleh melewati tanggal selesai.',
    );
  }
}

export function getPeriods(): Promise<readonly AcademicPeriod[]> {
  return listPeriodRecords();
}

export interface CreatePeriodInput {
  readonly code: string;
  readonly label: string;
  readonly startsOn: string;
  readonly endsOn: string;
}

export async function createPeriod(input: CreatePeriodInput): Promise<AcademicPeriod> {
  assertValidRange(input.startsOn, input.endsOn);

  if (await checkOverlap(input.startsOn, input.endsOn)) {
    throw new ApiError(
      409,
      'PERIOD_OVERLAP',
      'Rentang tanggal periode tumpang tindih dengan periode lain.',
    );
  }

  try {
    return await insertPeriod(input.code, input.label, input.startsOn, input.endsOn);
  } catch (error) {
    if (isConstraintViolation(error, '23505', 'academic_periods_code_key')) {
      throw new ApiError(409, 'PERIOD_CODE_EXISTS', 'Kode periode sudah digunakan.');
    }
    throw error;
  }
}

export interface UpdatePeriodInput {
  readonly label?: string | undefined;
  readonly startsOn?: string | undefined;
  readonly endsOn?: string | undefined;
}

export async function updatePeriod(id: string, input: UpdatePeriodInput): Promise<AcademicPeriod> {
  const existing = await findPeriodById(id);
  if (!existing) {
    throw new ApiError(404, 'NOT_FOUND', 'Periode akademik tidak ditemukan.');
  }
  if (existing.code === LEGACY_CODE) {
    throw new ApiError(409, 'PERIOD_IMMUTABLE', 'Periode LEGACY tidak dapat diubah.');
  }

  const label = input.label ?? existing.label;
  const startsOn = input.startsOn ?? existing.startsOn;
  const endsOn = input.endsOn ?? existing.endsOn;

  if (startsOn === null || endsOn === null) {
    throw new ApiError(400, 'VALIDATION_ERROR', 'Tanggal periode wajib diisi.');
  }
  assertValidRange(startsOn, endsOn);

  if (await checkOverlap(startsOn, endsOn, id)) {
    throw new ApiError(
      409,
      'PERIOD_OVERLAP',
      'Rentang tanggal periode tumpang tindih dengan periode lain.',
    );
  }

  const updated = await updatePeriodRecord(id, label, startsOn, endsOn);
  if (!updated) {
    throw new ApiError(404, 'NOT_FOUND', 'Periode akademik tidak ditemukan.');
  }
  return updated;
}

export async function activatePeriod(id: string): Promise<AcademicPeriod> {
  const existing = await findPeriodById(id);
  if (!existing) {
    throw new ApiError(404, 'NOT_FOUND', 'Periode akademik tidak ditemukan.');
  }
  if (existing.code === LEGACY_CODE) {
    throw new ApiError(409, 'PERIOD_IMMUTABLE', 'Periode LEGACY tidak dapat diaktifkan.');
  }

  try {
    return await withTransaction((client) => activatePeriodTx(client, id));
  } catch (error) {
    if (isConstraintViolation(error, '23505', 'academic_periods_one_active')) {
      throw new ApiError(
        409,
        'PERIOD_ALREADY_ACTIVE',
        'Periode lain baru saja diaktifkan. Muat ulang lalu coba lagi.',
      );
    }
    throw error;
  }
}

export async function closePeriod(id: string): Promise<AcademicPeriod> {
  const existing = await findPeriodById(id);
  if (!existing) {
    throw new ApiError(404, 'NOT_FOUND', 'Periode akademik tidak ditemukan.');
  }
  if (existing.code === LEGACY_CODE) {
    throw new ApiError(409, 'PERIOD_IMMUTABLE', 'Periode LEGACY tidak dapat ditutup.');
  }

  return withTransaction((client) => closePeriodTx(client, id));
}
