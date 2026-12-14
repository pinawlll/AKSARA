import type { Request, Response } from 'express';
import { z } from 'zod';

import { ApiError } from '../errors/ApiError.js';
import { getLecturerQuotas } from '../services/lecturerService.js';

const lecturerListQuerySchema = z
  .object({
    search: z.string().trim().optional(),
    expertise: z.string().trim().optional(),
    page: z.coerce.number().int().min(1).default(1),
    limit: z.coerce.number().int().min(1).max(100).default(20),
  })
  .strict();

export async function getLecturers(request: Request, response: Response): Promise<void> {
  if (!request.user) {
    throw new ApiError(401, 'UNAUTHORIZED', 'Token autentikasi diperlukan.');
  }

  const parsed = lecturerListQuerySchema.safeParse(request.query);
  if (!parsed.success) {
    throw new ApiError(400, 'VALIDATION_ERROR', 'Parameter pencarian tidak valid.');
  }

  const page = parsed.data.page;
  const limit = parsed.data.limit;
  const search = parsed.data.search;
  const expertise = parsed.data.expertise;

  const result = await getLecturerQuotas(request.user, {
    search,
    expertise,
    page,
    limit,
  });

  response.status(200).json({
    data: result.data,
    meta: result.meta,
  });
}
