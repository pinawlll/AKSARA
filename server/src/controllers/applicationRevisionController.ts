import type { Request, Response } from 'express';
import { z } from 'zod';

import { ApiError } from '../errors/ApiError.js';
import { ApplicationRevisionService } from '../services/applicationRevisionService.js';

const service = new ApplicationRevisionService();
const applicationIdSchema = z.string().uuid();
const revisionBodySchema = z.object({ reason: z.string().trim().min(3).max(1000) }).strict();

function parseApplicationId(request: Request): string {
  const parsed = applicationIdSchema.safeParse(request.params.id);
  if (!parsed.success) {
    throw new ApiError(400, 'VALIDATION_ERROR', 'ID pengajuan tidak valid.');
  }
  return parsed.data;
}

function requireRawPdf(request: Request): Buffer {
  const buffer: unknown = request.body;
  if (!Buffer.isBuffer(buffer) || buffer.length === 0) {
    throw new ApiError(400, 'INVALID_BODY', 'Body harus berupa berkas PDF biner.');
  }
  return buffer;
}

function requireUser(request: Request) {
  if (!request.user) {
    throw new ApiError(401, 'UNAUTHORIZED', 'Token autentikasi diperlukan.');
  }
  return request.user;
}

/** POST /api/v1/applications/:id/documents — unggah versi proposal (STUDENT). */
export async function postAttachDocument(request: Request, response: Response): Promise<void> {
  const user = requireUser(request);
  const applicationId = parseApplicationId(request);
  const buffer = requireRawPdf(request);
  const filename = request.header('x-filename') ?? '';

  const result = await service.attachProposalPdf(applicationId, user.id, filename, buffer);
  response.status(201).json({ data: result });
}

/** POST /api/v1/applications/:id/resubmit — kirim versi baru setelah revisi (STUDENT). */
export async function postResubmit(request: Request, response: Response): Promise<void> {
  const user = requireUser(request);
  const applicationId = parseApplicationId(request);
  const buffer = requireRawPdf(request);
  const filename = request.header('x-filename') ?? '';

  const result = await service.resubmitRevision(applicationId, user.id, filename, buffer);
  response.status(200).json({ data: result });
}

/** POST /api/v1/applications/:id/revisions — minta revisi (KAPRODI/LECTURER). */
export async function postRequestRevision(request: Request, response: Response): Promise<void> {
  const user = requireUser(request);
  const applicationId = parseApplicationId(request);
  const parsed = revisionBodySchema.safeParse(request.body);
  if (!parsed.success) {
    throw new ApiError(400, 'VALIDATION_ERROR', 'Alasan revisi harus 3-1000 karakter.');
  }

  const result = await service.requestRevision(
    applicationId,
    user.id,
    user.role,
    parsed.data.reason,
  );
  response.status(201).json({ data: result });
}

/** GET /api/v1/applications/:id/documents — seluruh versi dokumen. */
export async function getApplicationDocuments(request: Request, response: Response): Promise<void> {
  const user = requireUser(request);
  const applicationId = parseApplicationId(request);

  const result = await service.listVersions(applicationId, user.id, user.role);
  response.status(200).json({ data: result });
}

/** GET /api/v1/applications/:id/timeline — riwayat status, revisi, dan dokumen. */
export async function getTimeline(request: Request, response: Response): Promise<void> {
  const user = requireUser(request);
  const applicationId = parseApplicationId(request);

  const result = await service.getTimeline(applicationId, user.id, user.role);
  response.status(200).json({ data: result });
}