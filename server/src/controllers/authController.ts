import type { Request, Response } from 'express';
import { z } from 'zod';

import { ApiError } from '../errors/ApiError.js';
import { login } from '../services/authService.js';

const loginSchema = z.object({
  identifier: z.string().trim().min(1).max(100),
  password: z.string().min(1).max(200),
});

export async function postLogin(request: Request, response: Response): Promise<void> {
  const parsed = loginSchema.safeParse(request.body);

  if (!parsed.success) {
    throw new ApiError(
      400,
      'VALIDATION_ERROR',
      'Identifier dan password wajib diisi dengan benar.',
    );
  }

  const result = await login(parsed.data.identifier, parsed.data.password);
  response.status(200).json({ data: result });
}

export function getMe(request: Request, response: Response): void {
  if (!request.user) {
    throw new ApiError(401, 'UNAUTHORIZED', 'Token autentikasi diperlukan.');
  }

  response.status(200).json({ data: request.user });
}
