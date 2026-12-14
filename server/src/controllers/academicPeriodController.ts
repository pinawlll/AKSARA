import type { Request, Response } from 'express';
import { z } from 'zod';

import { ApiError } from '../errors/ApiError.js';
import {
  activatePeriod,
  closePeriod,
  createPeriod,
  getPeriods,
  updatePeriod,
} from '../services/academicPeriodService.js';

function isValidDate(value: string): boolean {
  const parsed = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value;
}

const dateString = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/)
  .refine(isValidDate, {
    message: 'Tanggal harus berformat YYYY-MM-DD dan valid.',
  });

const createPeriodSchema = z
  .object({
    code: z.string().trim().min(1).max(20),
    label: z.string().trim().min(3).max(100),
    startsOn: dateString,
    endsOn: dateString,
  })
  .strict();

const updatePeriodSchema = z
  .object({
    label: z.string().trim().min(3).max(100).optional(),
    startsOn: dateString.optional(),
    endsOn: dateString.optional(),
  })
  .strict()
  .refine(
    (value) =>
      value.label !== undefined || value.startsOn !== undefined || value.endsOn !== undefined,
    {
      message: 'Perubahan minimal satu field.',
    },
  );

function parseUuidParam(request: Request): string {
  const id = z.string().uuid().safeParse(request.params.id);
  if (!id.success) {
    throw new ApiError(400, 'VALIDATION_ERROR', 'ID periode tidak valid.');
  }
  return id.data;
}

export async function getPeriodsHandler(request: Request, response: Response): Promise<void> {
  if (!request.user) {
    throw new ApiError(401, 'UNAUTHORIZED', 'Token autentikasi diperlukan.');
  }
  const periods = await getPeriods();
  response.status(200).json({ data: periods });
}

export async function postPeriodHandler(request: Request, response: Response): Promise<void> {
  if (!request.user) {
    throw new ApiError(401, 'UNAUTHORIZED', 'Token autentikasi diperlukan.');
  }

  const parsed = createPeriodSchema.safeParse(request.body);
  if (!parsed.success) {
    throw new ApiError(400, 'VALIDATION_ERROR', 'Payload periode tidak valid.');
  }

  const period = await createPeriod(parsed.data);
  response.status(201).json({ data: period });
}

export async function patchPeriodHandler(request: Request, response: Response): Promise<void> {
  if (!request.user) {
    throw new ApiError(401, 'UNAUTHORIZED', 'Token autentikasi diperlukan.');
  }

  const id = parseUuidParam(request);
  const parsed = updatePeriodSchema.safeParse(request.body);
  if (!parsed.success) {
    throw new ApiError(400, 'VALIDATION_ERROR', 'Payload perubahan periode tidak valid.');
  }

  const period = await updatePeriod(id, parsed.data);
  response.status(200).json({ data: period });
}

export async function postActivatePeriodHandler(
  request: Request,
  response: Response,
): Promise<void> {
  if (!request.user) {
    throw new ApiError(401, 'UNAUTHORIZED', 'Token autentikasi diperlukan.');
  }

  const id = parseUuidParam(request);
  const period = await activatePeriod(id);
  response.status(200).json({ data: period });
}

export async function postClosePeriodHandler(request: Request, response: Response): Promise<void> {
  if (!request.user) {
    throw new ApiError(401, 'UNAUTHORIZED', 'Token autentikasi diperlukan.');
  }

  const id = parseUuidParam(request);
  const period = await closePeriod(id);
  response.status(200).json({ data: period });
}
