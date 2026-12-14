import type { Request, Response } from 'express';
import { ApiError } from '../errors/ApiError.js';
import { getAssignmentLetter } from '../services/allocationLetterService.js';

export async function downloadAssignmentLetter(request: Request, response: Response): Promise<void> {
  const allocationId = request.params.id;
  if (typeof allocationId !== 'string' || allocationId === '') {
    throw new ApiError(400, 'VALIDATION_ERROR', 'ID alokasi tidak valid.');
  }

  const user = (request as any).user;
  if (!user) {
    throw new ApiError(401, 'UNAUTHORIZED', 'Token autentikasi diperlukan.');
  }

  const pdfBuffer = await getAssignmentLetter(allocationId, user);

  response.set({
    'Content-Type': 'application/pdf',
    'Content-Disposition': `attachment; filename="surat-penetapan-${allocationId}.pdf"`,
    'Content-Length': pdfBuffer.length,
  });

  response.send(pdfBuffer);
}