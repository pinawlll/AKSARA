import type { Request, Response } from 'express';
import { z } from 'zod';

import { ApiError } from '../errors/ApiError.js';
import {
  getApplicationDetail,
  getApplicationsForKaprodi,
  getApplicationsForLecturer,
  getMyApplications,
  approveApplication,
  rejectApplication,
  submitApplication,
} from '../services/applicationService.js';

const applicationIdSchema = z.string().uuid();
const applicationListQuerySchema = z
  .object({
    status: z.enum(['PENDING', 'REVISION', 'APPROVED', 'REJECTED']).optional(),
    search: z.string().trim().optional(),
    page: z.coerce.number().int().min(1).default(1),
    limit: z.coerce.number().int().min(1).max(100).default(20),
  })
  .strict();

const submitApplicationSchema = z
  .object({
    title: z.string().trim().min(5).max(200),
    proposalSummary: z.string().trim().min(20).max(5000),
    lecturerId: z.string().uuid(),
  })
  .strict();

const rejectApplicationSchema = z.object({ reason: z.string().trim().min(3).max(500) }).strict();

export async function postApplication(request: Request, response: Response): Promise<void> {
  if (!request.user) {
    throw new ApiError(401, 'UNAUTHORIZED', 'Token autentikasi diperlukan.');
  }
  const parsed = submitApplicationSchema.safeParse(request.body);
  if (!parsed.success) {
    throw new ApiError(400, 'VALIDATION_ERROR', 'Judul, ringkasan proposal, atau dosen yang dipilih tidak valid.');
  }
  const application = await submitApplication({
    studentId: request.user.id,
    ...parsed.data,
  });
  response.status(201).json({ data: application });
}

function parseApplicationListQuery(request: Request) {
  const parsed = applicationListQuerySchema.safeParse(request.query);
  if (!parsed.success) {
    throw new ApiError(400, 'VALIDATION_ERROR', 'Filter atau pagination pengajuan tidak valid.');
  }
  return parsed.data;
}

export async function getMyApplicationHistory(request: Request, response: Response): Promise<void> {
  if (!request.user) {
    throw new ApiError(401, 'UNAUTHORIZED', 'Token autentikasi diperlukan.');
  }
  const page = await getMyApplications(request.user.id, parseApplicationListQuery(request));
  response.status(200).json({ data: page.data, meta: page.meta });
}

export async function getKaprodiApplications(request: Request, response: Response): Promise<void> {
  const page = await getApplicationsForKaprodi(parseApplicationListQuery(request));
  response.status(200).json({ data: page.data, meta: page.meta });
}

export async function getLecturerAssignedApplications(
  request: Request,
  response: Response,
): Promise<void> {
  if (!request.user) {
    throw new ApiError(401, 'UNAUTHORIZED', 'Token autentikasi diperlukan.');
  }
  const page = await getApplicationsForLecturer(request.user.id, parseApplicationListQuery(request));
  response.status(200).json({ data: page.data, meta: page.meta });
}

export async function getApplication(request: Request, response: Response): Promise<void> {
  if (!request.user) {
    throw new ApiError(401, 'UNAUTHORIZED', 'Token autentikasi diperlukan.');
  }
  const id = applicationIdSchema.safeParse(request.params.id);
  if (!id.success) {
    throw new ApiError(400, 'VALIDATION_ERROR', 'ID pengajuan tidak valid.');
  }
  const application = await getApplicationDetail(id.data, request.user);
  response.status(200).json({ data: application });
}

export async function postApproveApplication(request: Request, response: Response): Promise<void> {
  if (!request.user) {
    throw new ApiError(401, 'UNAUTHORIZED', 'Token autentikasi diperlukan.');
  }
  const id = applicationIdSchema.safeParse(request.params.id);
  if (!id.success) {
    throw new ApiError(400, 'VALIDATION_ERROR', 'ID pengajuan tidak valid.');
  }
  const result = await approveApplication(id.data, request.user.id);
  response.status(200).json({ data: result });
}

export async function postRejectApplication(request: Request, response: Response): Promise<void> {
  if (!request.user) {
    throw new ApiError(401, 'UNAUTHORIZED', 'Token autentikasi diperlukan.');
  }
  const id = applicationIdSchema.safeParse(request.params.id);
  const parsed = rejectApplicationSchema.safeParse(request.body);
  if (!id.success || !parsed.success) {
    throw new ApiError(400, 'VALIDATION_ERROR', 'ID pengajuan atau alasan penolakan tidak valid.');
  }
  const result = await rejectApplication(id.data, request.user.id, parsed.data.reason);
  response.status(200).json({ data: result });
}