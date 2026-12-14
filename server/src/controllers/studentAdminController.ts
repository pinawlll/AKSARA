import type { Request, Response } from 'express';
import { z } from 'zod';

import { ApiError } from '../errors/ApiError.js';
import {
  createStudent,
  getStudents,
  getStudentById,
  updateStudent,
} from '../services/studentAdminService.js';
import type { StudentPatch } from '../services/studentAdminService.js';

const idSchema = z.string().uuid();

const listQuerySchema = z
  .object({
    search: z.string().trim().optional(),
    isActive: z
      .enum(['true', 'false'])
      .optional()
      .transform((value) => (value === 'true' ? true : value === 'false' ? false : undefined)),
    page: z.coerce.number().int().min(1).default(1),
    limit: z.coerce.number().int().min(1).max(100).default(20),
  })
  .strict();

const patchSchema = z
  .object({
    name: z.string().trim().min(1).max(100).optional(),
    identifier: z.string().trim().min(3).max(50).optional(),
    isActive: z.boolean().optional(),
  })
  .strict()
  .refine((data) => Object.keys(data).length > 0, {
    message: 'Setidaknya satu field harus diubah.',
  });

const createStudentSchema = z
  .object({
    identifier: z.string().trim().min(3).max(50),
    name: z.string().trim().min(2).max(100),
    password: z.string().min(8).max(72),
  })
  .strict();

export async function createStudentController(request: Request, response: Response): Promise<void> {
  if (!request.user) {
    throw new ApiError(401, 'UNAUTHORIZED', 'Token autentikasi diperlukan.');
  }
  const parsed = createStudentSchema.safeParse(request.body);
  if (!parsed.success) {
    throw new ApiError(
      400,
      'VALIDATION_ERROR',
      'NIM (3–50 karakter), nama (2–100 karakter), dan kata sandi (minimal 8 karakter) wajib diisi.',
    );
  }
  const created = await createStudent(request.user.id, parsed.data);
  response.status(201).json({ data: created });
}

export async function listStudentsController(request: Request, response: Response): Promise<void> {
  const parsed = listQuerySchema.safeParse(request.query);
  if (!parsed.success) {
    throw new ApiError(400, 'VALIDATION_ERROR', 'Filter atau pagination tidak valid.');
  }
  const students = await getStudents(parsed.data);
  response.status(200).json({ data: students.data, meta: students.meta });
}

export async function getStudentController(request: Request, response: Response): Promise<void> {
  const actor = (request as any).user;
  if (!actor) {
    throw new ApiError(401, 'UNAUTHORIZED', 'Token autentikasi diperlukan.');
  }
  if (actor.role !== 'KAPRODI') {
    throw new ApiError(403, 'FORBIDDEN', 'Anda tidak berwenang mengakses detail akun mahasiswa.');
  }

  const parsed = idSchema.safeParse(request.params.id);
  if (!parsed.success) {
    throw new ApiError(400, 'VALIDATION_ERROR', 'ID mahasiswa tidak valid.');
  }

  const student = await getStudentById(parsed.data);
  response.status(200).json({ data: student });
}

export async function updateStudentController(request: Request, response: Response): Promise<void> {
  const actor = (request as any).user;
  if (!actor) {
    throw new ApiError(401, 'UNAUTHORIZED', 'Token autentikasi diperlukan.');
  }
  if (actor.role !== 'KAPRODI') {
    throw new ApiError(403, 'FORBIDDEN', 'Anda tidak berwenang mengubah akun mahasiswa.');
  }

  const idParsed = idSchema.safeParse(request.params.id);
  const payloadParsed = patchSchema.safeParse(request.body);

  if (!idParsed.success || !payloadParsed.success) {
    throw new ApiError(400, 'VALIDATION_ERROR', 'ID mahasiswa atau payload tidak valid.');
  }

  const updated = await updateStudent(actor.id, idParsed.data, payloadParsed.data as StudentPatch);
  response.status(200).json({ data: updated });
}