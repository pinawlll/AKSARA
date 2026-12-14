import type { Request, Response } from 'express';
import { z } from 'zod';

import { ApiError } from '../errors/ApiError.js';
import {
  getAllocationReadiness,
  getMyReadiness,
  requestSempro,
  requestSidang,
  reviewSempro,
  reviewSidang,
} from '../services/semproSidangService.js';

const uuid = z.string().uuid();
const notes = z.string().trim().max(2000).nullable().optional();

const requestSchema = z.object({ allocationId: uuid, notes }).strict();
const reviewSchema = z.object({ allocationId: uuid, decision: z.enum(['READY', 'NOT_READY']), notes }).strict();

function idParam(request: Request, name: string): string {
  const value = request.params[name];
  if (typeof value !== 'string' || !uuid.safeParse(value).success) {
    throw new ApiError(400, 'VALIDATION_ERROR', 'ID tidak valid.');
  }
  return value;
}

export async function requestSemproController(request: Request, response: Response): Promise<void> {
  const parsed = requestSchema.safeParse(request.body);
  if (!parsed.success) throw new ApiError(400, 'VALIDATION_ERROR', 'allocationId harus UUID.');
  const item = await requestSempro(request.user!.id, parsed.data.allocationId, parsed.data.notes ?? null);
  response.status(201).json({ data: item });
}

export async function requestSidangController(request: Request, response: Response): Promise<void> {
  const parsed = requestSchema.safeParse(request.body);
  if (!parsed.success) throw new ApiError(400, 'VALIDATION_ERROR', 'allocationId harus UUID.');
  const item = await requestSidang(request.user!.id, parsed.data.allocationId, parsed.data.notes ?? null);
  response.status(201).json({ data: item });
}

export async function getMyReadinessController(request: Request, response: Response): Promise<void> {
  const item = await getMyReadiness(request.user!.id);
  response.status(200).json({ data: item });
}

export async function getAllocationReadinessController(request: Request, response: Response): Promise<void> {
  const item = await getAllocationReadiness(request.user!.id, request.user!.role, idParam(request, 'allocationId'));
  response.status(200).json({ data: item });
}

async function review(
  request: Request,
  response: Response,
  fn: typeof reviewSempro,
): Promise<void> {
  const parsed = reviewSchema.safeParse(request.body);
  if (!parsed.success) throw new ApiError(400, 'VALIDATION_ERROR', 'Data review tidak valid.');
  const item = await fn(request.user!.id, parsed.data.allocationId, parsed.data.decision, parsed.data.notes ?? null);
  response.status(200).json({ data: item });
}

export function reviewSemproController(request: Request, response: Response): Promise<void> {
  return review(request, response, reviewSempro);
}

export function reviewSidangController(request: Request, response: Response): Promise<void> {
  return review(request, response, reviewSidang);
}
