import type { Request, Response } from 'express';
import { z } from 'zod';

import { pool } from '../db/pool.js';
import { ApiError } from '../errors/ApiError.js';
import {
  createStudentLogbook,
  getStudentLogbooks,
  getAllocationLogbooks,
  reviewLogbook,
  attachLogbookDocument,
} from '../services/bimbinganService.js';

const createLogbookSchema = z
  .object({
    bimbinganDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Format tanggal YYYY-MM-DD'),
    progressStage: z.enum(['BAB_1', 'BAB_2', 'BAB_3', 'BAB_4', 'BAB_5', 'SEMPRO', 'SIDANG']),
    topic: z.string().trim().min(1).max(200),
    notes: z.string().trim().max(2000).nullable().optional(),
    documentId: z.string().uuid().nullable().optional(),
  })
  .strict();

const attachDocumentSchema = z.object({
  documentId: z.string().uuid(),
});

const reviewSchema = z.object({
  status: z.enum(['APPROVED', 'REJECTED', 'SUBMITTED']),
  feedback: z.string().trim().max(2000).nullable().optional(),
});

export async function createLogbookController(request: Request, response: Response): Promise<void> {
  const actor = (request as any).user;
  if (!actor) throw new ApiError(401, 'UNAUTHORIZED', 'Token autentikasi diperlukan.');
  if (actor.role !== 'STUDENT') throw new ApiError(403, 'FORBIDDEN', 'Hanya mahasiswa yang dapat membuat logbook.');

  const parsed = createLogbookSchema.safeParse(request.body);
  if (!parsed.success) throw new ApiError(400, 'VALIDATION_ERROR', 'Data logbook tidak valid.');

  const logbook = await createStudentLogbook(actor.id, {
    studentId: actor.id,
    bimbinganDate: parsed.data.bimbinganDate,
    progressStage: parsed.data.progressStage,
    topic: parsed.data.topic,
    notes: parsed.data.notes,
    documentId: parsed.data.documentId,
  });
  response.status(201).json({ data: logbook });
}

export async function getMyAllocationController(request: Request, response: Response): Promise<void> {
  const actor = request.user;
  if (!actor) throw new ApiError(401, 'UNAUTHORIZED', 'Token autentikasi diperlukan.');
  if (actor.role !== 'STUDENT') throw new ApiError(403, 'FORBIDDEN', 'Akses ditolak.');

  const result = await pool.query<{
    id: string;
    applicationId: string;
    lecturerId: string;
    lecturerCode: string;
    lecturerName: string;
    title: string;
    slotNo: number;
    approvedAt: Date;
  }>(
    `select
       al.id,
       al.application_id as "applicationId",
       al.lecturer_id as "lecturerId",
       l.lecturer_code as "lecturerCode",
       l.name as "lecturerName",
       app.title,
       al.slot_no as "slotNo",
       al.approved_at as "approvedAt"
     from allocations al
     join applications app on app.id = al.application_id
     join lecturers l on l.id = al.lecturer_id
     where al.student_id = $1
     limit 1`,
    [actor.id],
  );
  const row = result.rows[0] ?? null;
  response.status(200).json({
    data: row ? { ...row, approvedAt: row.approvedAt.toISOString() } : null,
  });
}

export async function getMyLogbooksController(request: Request, response: Response): Promise<void> {
  const actor = (request as any).user;
  if (!actor) throw new ApiError(401, 'UNAUTHORIZED', 'Token autentikasi diperlukan.');
  if (actor.role !== 'STUDENT') throw new ApiError(403, 'FORBIDDEN', 'Akses ditolak.');

  const logbooks = await getStudentLogbooks(actor.id);
  response.status(200).json({ data: logbooks });
}

export async function getAllocationLogbooksController(request: Request, response: Response): Promise<void> {
  const actor = (request as any).user;
  if (!actor) throw new ApiError(401, 'UNAUTHORIZED', 'Token autentikasi diperlukan.');
  if (actor.role !== 'LECTURER') throw new ApiError(403, 'FORBIDDEN', 'Hanya dosen yang dapat mengakses.');

  const allocationId = request.params.allocationId;
  if (typeof allocationId !== 'string' || !z.string().uuid().safeParse(allocationId).success) {
    throw new ApiError(400, 'VALIDATION_ERROR', 'ID alokasi tidak valid.');
  }

  const logbooks = await getAllocationLogbooks(actor.id, allocationId);
  response.status(200).json({ data: logbooks });
}

export async function reviewLogbookController(request: Request, response: Response): Promise<void> {
  const actor = (request as any).user;
  if (!actor) throw new ApiError(401, 'UNAUTHORIZED', 'Token autentikasi diperlukan.');
  if (actor.role !== 'LECTURER') throw new ApiError(403, 'FORBIDDEN', 'Hanya dosen yang dapat meninjau logbook.');

  const id = request.params.id;
  if (typeof id !== 'string' || !z.string().uuid().safeParse(id).success) {
    throw new ApiError(400, 'VALIDATION_ERROR', 'ID logbook tidak valid.');
  }

  const parsed = reviewSchema.safeParse(request.body);
  if (!parsed.success) throw new ApiError(400, 'VALIDATION_ERROR', 'Data review tidak valid.');

  const updated = await reviewLogbook(actor.id, id, {
    status: parsed.data.status,
    feedback: parsed.data.feedback ?? null,
  });
  response.status(200).json({ data: updated });
}

// T53: Lampirkan dokumen ke logbook
export async function attachDocumentController(request: Request, response: Response): Promise<void> {
  const actor = (request as any).user;
  if (!actor) throw new ApiError(401, 'UNAUTHORIZED', 'Token autentikasi diperlukan.');
  if (actor.role !== 'STUDENT') throw new ApiError(403, 'FORBIDDEN', 'Hanya mahasiswa yang dapat melampirkan dokumen.');

  const id = request.params.id;
  if (typeof id !== 'string' || !z.string().uuid().safeParse(id).success) {
    throw new ApiError(400, 'VALIDATION_ERROR', 'ID logbook tidak valid.');
  }

  const parsed = attachDocumentSchema.safeParse(request.body);
  if (!parsed.success) throw new ApiError(400, 'VALIDATION_ERROR', 'documentId harus UUID yang valid.');

  const updated = await attachLogbookDocument(actor.id, id, parsed.data.documentId);
  response.status(200).json({ data: updated });
}