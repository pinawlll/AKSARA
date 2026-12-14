import { Router } from 'express';

import {
  createStudentController,
  listStudentsController,
  getStudentController,
  updateStudentController,
} from '../controllers/studentAdminController.js';
import { authenticate } from '../middleware/authenticate.js';
import { requireRole } from '../middleware/authorize.js';

export const studentsRouter = Router();

// Kaprodi: buat akun mahasiswa baru
studentsRouter.post('/', authenticate, requireRole('KAPRODI'), createStudentController);

// Kaprodi: daftar semua mahasiswa, pencarian, filter status
studentsRouter.get('/', authenticate, requireRole('KAPRODI'), listStudentsController);

// Kaprodi: detail satu mahasiswa (bisa mengakses siapa saja)
studentsRouter.get('/:id', authenticate, requireRole('KAPRODI'), getStudentController);

// Kaprodi: update akun mahasiswa (nonaktifkan/aktifkan, ganti nama)
studentsRouter.patch('/:id', authenticate, requireRole('KAPRODI'), updateStudentController);