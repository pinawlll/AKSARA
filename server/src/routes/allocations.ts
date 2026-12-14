import { Router } from 'express';

import { getAllocationList, getBimbinganMonitoring } from '../controllers/allocationController.js';
import { downloadAssignmentLetter } from '../controllers/allocationLetterController.js';
import { exportAllocationsPdf, exportAllocationsExcel } from '../controllers/reportExportController.js';
import { authenticate } from '../middleware/authenticate.js';
import { requireRole } from '../middleware/authorize.js';

export const allocationsRouter = Router();

// Kaprodi: daftar alokasi & monitoring bimbingan
allocationsRouter.get('/', authenticate, requireRole('KAPRODI'), getAllocationList);
allocationsRouter.get('/monitoring', authenticate, requireRole('KAPRODI'), getBimbinganMonitoring);

// Kaprodi: export laporan PDF dan Excel (T50)
allocationsRouter.get('/export.pdf', authenticate, requireRole('KAPRODI'), exportAllocationsPdf);
allocationsRouter.get('/export.xlsx', authenticate, requireRole('KAPRODI'), exportAllocationsExcel);

// Kaprodi: download surat penetapan pembimbing
allocationsRouter.get('/:id/letter', authenticate, downloadAssignmentLetter);

// Kaprodi: transfer dosen pembimbing secara atomik
// POST /api/v1/allocations/:applicationId/transfer
// Body: { newLecturerId: string }
import { transferAllocations } from '../services/allocationTransferService.js';

allocationsRouter.post(
  '/:applicationId/transfer',
  authenticate,
  requireRole('KAPRODI'),
  async (request, response, next) => {
    try {
      if (!request.user) {
        response.status(401).json({ error: { code: 'UNAUTHORIZED', message: 'Token autentikasi diperlukan.' } });
        return;
      }
      const { applicationId } = request.params;
      const { newLecturerId } = request.body as { newLecturerId: string };
      const actor = request.user;

      const result = await transferAllocations(actor.id, applicationId, newLecturerId);
      response.status(200).json({ data: result });
    } catch (error) {
      next(error);
    }
  },
);