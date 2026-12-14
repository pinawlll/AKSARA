import type { Request, Response } from 'express';

import { ApiError } from '../errors/ApiError.js';
import { listAllocationsForExport, generateAllocationsPdf, generateAllocationsExcel } from '../services/reportExportService.js';

function requireKaprodi(request: Request) {
  if (!request.user) {
    throw new ApiError(401, 'UNAUTHORIZED', 'Token autentikasi diperlukan.');
  }
  if (request.user.role !== 'KAPRODI') {
    throw new ApiError(403, 'FORBIDDEN', 'Anda tidak berwenang mengekspor laporan.');
  }
  return request.user;
}

export async function exportAllocationsPdf(request: Request, response: Response): Promise<void> {
  requireKaprodi(request);
  const allocations = await listAllocationsForExport();
  const pdf = await generateAllocationsPdf(allocations);
  response.setHeader('Content-Type', 'application/pdf');
  response.setHeader('Content-Disposition', 'attachment; filename="laporan-alokasi.pdf"');
  response.status(200).send(pdf);
}

export async function exportAllocationsExcel(request: Request, response: Response): Promise<void> {
  requireKaprodi(request);
  const allocations = await listAllocationsForExport();
  const excel = await generateAllocationsExcel(allocations);
  response.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
  response.setHeader('Content-Disposition', 'attachment; filename="laporan-alokasi.xlsx"');
  response.status(200).send(excel);
}