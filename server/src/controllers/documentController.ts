import type { Request, Response } from 'express';

import { ApiError } from '../errors/ApiError.js';
import type { DocumentMetadata } from '../models/document.js';
import { DocumentService } from '../services/documentService.js';

const documentService = new DocumentService();

/** Metadata aman untuk klien: `storageKey` tidak pernah diungkap. */
function toPublicDocument(document: DocumentMetadata) {
  const {
    id,
    ownerUserId,
    originalFilename,
    mimeType,
    sizeBytes,
    sha256,
    status,
    createdAt,
    updatedAt,
  } = document;
  return {
    id,
    ownerUserId,
    originalFilename,
    mimeType,
    sizeBytes,
    sha256,
    status,
    createdAt,
    updatedAt,
  };
}

export async function uploadDocument(request: Request, response: Response): Promise<void> {
  if (!request.user) {
    throw new ApiError(401, 'UNAUTHORIZED', 'Token autentikasi diperlukan.');
  }

  const filename = request.header('x-filename') ?? '';
  const buffer = request.body;
  if (!Buffer.isBuffer(buffer)) {
    throw new ApiError(400, 'INVALID_BODY', 'Body harus berupa stream biner PDF.');
  }

  // MIME dari client diabaikan; service menentukan MIME dari signature bytes.
  const document = await documentService.uploadDocument(request.user.id, filename, buffer);
  response.status(201).json({ data: toPublicDocument(document) });
}

export async function downloadDocument(request: Request, response: Response): Promise<void> {
  if (!request.user) {
    throw new ApiError(401, 'UNAUTHORIZED', 'Token autentikasi diperlukan.');
  }

  const id = Array.isArray(request.params.id) ? request.params.id[0] : request.params.id;
  if (!id) {
    throw new ApiError(400, 'VALIDATION_ERROR', 'ID dokumen tidak valid.');
  }

  const { buffer, metadata } = await documentService.downloadDocument(
    request.user.id,
    request.user.role,
    id,
  );

  response.setHeader('Content-Type', metadata.mimeType);
  response.setHeader(
    'Content-Disposition',
    `attachment; filename="${encodeURIComponent(metadata.originalFilename)}"`,
  );
  response.status(200).send(buffer);
}
