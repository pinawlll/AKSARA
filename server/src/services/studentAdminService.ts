import bcrypt from 'bcrypt';

import { withTransaction } from '../db/transaction.js';
import { ApiError } from '../errors/ApiError.js';
import type { StudentAccountItem, StudentAccountListPage } from '../models/student.js';
import {
  findStudentById,
  insertStudentAccount,
  listStudents,
  lockStudentForUpdate,
  updateStudentAccount,
} from '../repositories/studentAdminRepository.js';
import type { StudentListFilters, StudentPatch } from '../repositories/studentAdminRepository.js';
import { logAuditEvent } from './auditService.js';

export type { StudentListFilters, StudentPatch };

export function getStudents(filters: StudentListFilters): Promise<StudentAccountListPage> {
  return listStudents(filters);
}

export async function getStudentById(studentId: string): Promise<StudentAccountItem> {
  const student = await findStudentById(studentId);
  if (!student) {
    throw new ApiError(404, 'NOT_FOUND', 'Akun mahasiswa tidak ditemukan.');
  }
  return student;
}

function isIdentifierConflict(error: unknown): boolean {
  return (
    typeof error === 'object' &&
    error !== null &&
    'code' in error &&
    (error as { code?: string }).code === '23505' &&
    'constraint' in error &&
    (error as { constraint?: string }).constraint === 'users_identifier_unique'
  );
}

/**
 * Perbarui akun mahasiswa (hanya Kaprodi yang mencapai service ini lewat route guard).
 * Perubahan dicatat ke audit log dalam transaksi yang sama.
 */
export async function updateStudent(
  actorId: string,
  studentId: string,
  patch: StudentPatch,
): Promise<StudentAccountItem> {
  try {
    return await withTransaction(async (client) => {
      const locked = await lockStudentForUpdate(client, studentId);
      if (!locked) {
        throw new ApiError(404, 'NOT_FOUND', 'Akun mahasiswa tidak ditemukan.');
      }

      const changedFields = Object.keys(patch).filter(
        (field) => patch[field as keyof StudentPatch] !== undefined,
      );
      if (changedFields.length === 0) {
        throw new ApiError(400, 'VALIDATION_ERROR', 'Tidak ada perubahan yang diberikan.');
      }

      const updated = await updateStudentAccount(client, studentId, patch, locked.is_active);

      await logAuditEvent(client, {
        actorId,
        action: 'STUDENT_ACCOUNT_UPDATED',
        resourceType: 'USER',
        resourceId: studentId,
        correlationId: studentId,
        details: { changedFields, isActive: updated.isActive },
      });

      return updated;
    });
  } catch (error) {
    if (isIdentifierConflict(error)) {
      throw new ApiError(409, 'IDENTIFIER_TAKEN', 'Identifier sudah digunakan oleh akun lain.');
    }
    throw error;
  }
}

export async function createStudent(
  actorId: string,
  input: { readonly identifier: string; readonly name: string; readonly password: string },
): Promise<StudentAccountItem> {
  const passwordHash = await bcrypt.hash(input.password, 12);
  try {
    return await withTransaction(async (client) => {
      const created = await insertStudentAccount(client, input.identifier, input.name, passwordHash);
      await logAuditEvent(client, {
        actorId,
        action: 'STUDENT_ACCOUNT_UPDATED',
        resourceType: 'USER',
        resourceId: created.id,
        correlationId: created.id,
        details: { changedFields: ['created'], isActive: true },
      });
      return created;
    });
  } catch (error) {
    if (isIdentifierConflict(error)) {
      throw new ApiError(409, 'IDENTIFIER_TAKEN', 'NIM/Identifier sudah digunakan oleh akun lain.');
    }
    throw error;
  }
}
