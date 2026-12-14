import type { Request, Response } from 'express';
import { z } from 'zod';

import { ApiError } from '../errors/ApiError.js';
import { login, updateProfile, changePassword } from '../services/authService.js';

const loginSchema = z.object({
  identifier: z.string().trim().min(1).max(100),
  password: z.string().min(1).max(200),
});

const profileUpdateSchema = z.object({
  name: z.string().trim().min(2).max(200),
});

const passwordChangeSchema = z.object({
  currentPassword: z.string().min(1).max(200),
  newPassword: z.string().min(8).max(200),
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

export async function patchProfile(request: Request, response: Response): Promise<void> {
  if (!request.user) {
    throw new ApiError(401, 'UNAUTHORIZED', 'Token autentikasi diperlukan.');
  }

  const parsed = profileUpdateSchema.safeParse(request.body);
  if (!parsed.success) {
    throw new ApiError(400, 'VALIDATION_ERROR', 'Nama harus 2–200 karakter.');
  }

  const updated = await updateProfile(request.user.id, parsed.data.name);
  response.status(200).json({ data: updated });
}

export async function postPassword(request: Request, response: Response): Promise<void> {
  if (!request.user) {
    throw new ApiError(401, 'UNAUTHORIZED', 'Token autentikasi diperlukan.');
  }

  const parsed = passwordChangeSchema.safeParse(request.body);
  if (!parsed.success) {
    throw new ApiError(
      400,
      'VALIDATION_ERROR',
      'Kata sandi saat ini dan kata sandi baru (minimal 8 karakter) wajib diisi.',
    );
  }

  await changePassword(request.user.id, parsed.data.currentPassword, parsed.data.newPassword);
  response.status(200).json({ data: { message: 'Kata sandi berhasil diubah.' } });
}
