import { Router } from 'express';

import {
  createLogbookController,
  getMyAllocationController,
  getMyLogbooksController,
  getAllocationLogbooksController,
  reviewLogbookController,
  attachDocumentController,
} from '../controllers/bimbinganController.js';
import { authenticate } from '../middleware/authenticate.js';
import { requireRole } from '../middleware/authorize.js';

export const bimbinganRouter = Router();

// Mahasiswa: info alokasi bimbingan aktif saya
bimbinganRouter.get('/my-allocation', authenticate, requireRole('STUDENT'), getMyAllocationController);

// Mahasiswa: buat logbook bimbingan (bisa lampirkan dokumen langsung)
bimbinganRouter.post('/logbooks', authenticate, requireRole('STUDENT'), createLogbookController);

// Mahasiswa: lampirkan dokumen ke logbook
bimbinganRouter.post('/logbooks/:id/document', authenticate, requireRole('STUDENT'), attachDocumentController);

// Mahasiswa: lihat logbook saya
bimbinganRouter.get('/logbooks/me', authenticate, requireRole('STUDENT'), getMyLogbooksController);

// Dosen: lihat logbook per alokasi
bimbinganRouter.get('/allocations/:allocationId/logbooks', authenticate, requireRole('LECTURER'), getAllocationLogbooksController);

// Dosen: review logbook (APPROVED/REJECTED + feedback)
bimbinganRouter.patch('/logbooks/:id/review', authenticate, requireRole('LECTURER'), reviewLogbookController);