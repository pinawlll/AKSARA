import express from 'express';
import { Router } from 'express';

import { uploadDocument, downloadDocument } from '../controllers/documentController.js';
import { authenticate } from '../middleware/authenticate.js';

export const documentsRouter = Router();

// POST /api/v1/documents — upload PDF privat (body mentah + header X-Filename)
// Body mentah diterima apa pun Content-Type yang diklaim client; tipe sebenarnya
// ditentukan dari signature bytes di service (MIME client tidak dipercaya).
documentsRouter.post(
  '/',
  authenticate,
  express.raw({ type: () => true, limit: '10mb' }),
  uploadDocument,
);

// GET /api/v1/documents/:id — unduh dokumen (hanya pemilik atau KAPRODI)
documentsRouter.get('/:id', authenticate, downloadDocument);
