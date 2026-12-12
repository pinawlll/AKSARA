import type { Request, Response } from 'express';
import { z } from 'zod';

import { ApiError } from '../errors/ApiError.js';
import { getAllocations } from '../services/allocationService.js';

const querySchema = z
  .object({
    page: z.coerce.number().int().min(1).default(1),
    limit: z.coerce.number().int().min(1).max(100).default(20),
  })
  .strict();

export async function getAllocationList(request: Request, response: Response): Promise<void> {
  const parsed = querySchema.safeParse(request.query);
  if (!parsed.success) {
    throw new ApiError(400, 'VALIDATION_ERROR', 'Pagination alokasi tidak valid.');
  }
  const page = await getAllocations(parsed.data);
  response.status(200).json({ data: page.data, meta: page.meta });
}
