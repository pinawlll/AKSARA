import type { Request, Response } from 'express';
import { z } from 'zod';

import { ApiError } from '../errors/ApiError.js';
import {
  createLecturer,
  setLecturerCapacity,
  updateLecturer,
} from '../services/lecturerAdminService.js';

const lecturerIdSchema = z.string().uuid();
const createLecturerSchema = z
  .object({
    lecturerCode: z.string().trim().min(1),
    name: z.string().trim().min(1),
    capacity: z.number().int().min(0).max(1000),
  })
  .strict();
const updateLecturerSchema = z
  .object({
    lecturerCode: z.string().trim().min(1).optional(),
    name: z.string().trim().min(1).optional(),
  })
  .strict()
  .refine((input) => input.lecturerCode !== undefined || input.name !== undefined);
const lecturerQuotaSchema = z.object({ capacity: z.number().int().min(0).max(1000) }).strict();

export async function postLecturer(request: Request, response: Response): Promise<void> {
  const parsed = createLecturerSchema.safeParse(request.body);

  if (!parsed.success) {
    throw new ApiError(400, 'VALIDATION_ERROR', 'Data dosen dan kapasitas tidak valid.');
  }

  const lecturer = await createLecturer(parsed.data);
  response.status(201).json({ data: lecturer });
}

export async function patchLecturer(request: Request, response: Response): Promise<void> {
  const id = lecturerIdSchema.safeParse(request.params.id);
  const parsed = updateLecturerSchema.safeParse(request.body);

  if (!id.success || !parsed.success) {
    throw new ApiError(400, 'VALIDATION_ERROR', 'Data perubahan dosen tidak valid.');
  }

  const lecturer = await updateLecturer(id.data, parsed.data);
  if (!lecturer) {
    throw new ApiError(404, 'NOT_FOUND', 'Dosen tidak ditemukan.');
  }

  response.status(200).json({ data: lecturer });
}

export async function putLecturerQuota(request: Request, response: Response): Promise<void> {
  const id = lecturerIdSchema.safeParse(request.params.id);
  const parsed = lecturerQuotaSchema.safeParse(request.body);

  if (!id.success || !parsed.success) {
    throw new ApiError(400, 'VALIDATION_ERROR', 'Kapasitas harus berupa bilangan bulat 0–1000.');
  }

  const lecturer = await setLecturerCapacity(id.data, parsed.data.capacity);
  if (!lecturer) {
    throw new ApiError(404, 'NOT_FOUND', 'Dosen tidak ditemukan.');
  }

  response.status(200).json({ data: lecturer });
}
