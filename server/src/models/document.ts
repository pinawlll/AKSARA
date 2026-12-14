import type { DocumentRow } from '../repositories/documentRepository.js';

export interface DocumentMetadata {
  readonly id: string;
  readonly ownerUserId: string;
  readonly originalFilename: string;
  readonly mimeType: string;
  readonly sizeBytes: number;
  readonly sha256: string;
  readonly storageKey: string;
  readonly status: DocumentStatus;
  readonly createdAt: Date;
  readonly updatedAt: Date;
}

export enum DocumentStatus {
  STAGED = 'STAGED',
  ACTIVE = 'ACTIVE',
  FAILED = 'FAILED',
}

export function toDocumentMetadata(row: DocumentRow): DocumentMetadata {
  return {
    id: row.id,
    ownerUserId: row.owner_user_id,
    originalFilename: row.original_filename,
    mimeType: row.mime_type,
    sizeBytes: row.size_bytes,
    sha256: row.sha256,
    storageKey: row.storage_key,
    status: row.status as DocumentStatus,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}
