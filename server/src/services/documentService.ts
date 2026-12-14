import { createHash } from 'node:crypto';

import { pool } from '../db/pool.js';
import { withTransaction } from '../db/transaction.js';
import { ApiError } from '../errors/ApiError.js';
import { DocumentStatus, toDocumentMetadata, type DocumentMetadata } from '../models/document.js';
import {
  findDocumentById,
  insertDocument,
  markDocumentFailed,
  updateDocumentStatus,
} from '../repositories/documentRepository.js';
import { isValidStorageKey } from '../storage/adapter.js';
import { documentStorage } from '../storage/documentStorage.js';
import { validateDocumentBuffer } from '../storage/validator.js';
import { logAuditEvent } from './auditService.js';

export class DocumentService {
  async uploadDocument(
    userId: string,
    originalFilename: string,
    buffer: Buffer,
  ): Promise<DocumentMetadata> {
    // 1. Validasi bytes & nama berkas (.pdf atau .docx).
    const { sha256, size, mimeType } = validateDocumentBuffer(buffer, originalFilename);

    // 2. Berkas ditulis ke staging dulu agar kegagalan DB tidak meninggalkan file final.
    const storageKey = await documentStorage.uploadStaging(buffer);

    try {
      let documentId: string;
      await withTransaction(async (client) => {
        // 4. Metadata dibuat sebagai STAGED; berkas belum dianggap tersedia.
        const row = await insertDocument(
          client,
          userId,
          originalFilename,
          mimeType,
          size,
          sha256,
          storageKey,
        );
        documentId = row.id;

        // 5. Finalisasi filesystem lalu tandai ACTIVE dalam transaksi yang sama.
        await documentStorage.finalizeStaging(storageKey);
        await updateDocumentStatus(client, row.id, DocumentStatus.ACTIVE);
        await logAuditEvent(client, {
          actorId: userId,
          action: 'DOCUMENT_UPLOADED',
          resourceType: 'DOCUMENT',
          resourceId: row.id,
          details: { filename: originalFilename, sizeBytes: size, sha256 },
        });
      });

      // 6. Baca ulang metadata hasil commit (bukan objek konstruktif).
      const stored = await findDocumentById(documentId!);
      if (!stored) {
        throw new Error('Metadata dokumen tidak ditemukan setelah commit.');
      }
      return toDocumentMetadata(stored);
    } catch (error) {
      // Kompensasi lintas filesystem/DB: tidak boleh ada file atau record parsial.
      await documentStorage.cleanupStaging(storageKey).catch(() => undefined);
      await documentStorage.remove(storageKey).catch(() => undefined);
      throw error;
    }
  }

  async downloadDocument(
    userId: string,
    userRole: string,
    documentId: string,
  ): Promise<{ buffer: Buffer; metadata: DocumentMetadata }> {
    const metadata = await findDocumentById(documentId);
    if (!metadata) {
      throw new ApiError(404, 'DOCUMENT_NOT_FOUND', 'Dokumen tidak ditemukan.');
    }

    // Otorisasi dilakukan ulang di sini, bukan hanya saat upload.
    const isOwnerOrKaprodi = metadata.owner_user_id === userId || userRole === 'KAPRODI';
    const isAssignedLecturer =
      userRole === 'LECTURER' ? await isLecturerAuthorizedForDocument(userId, documentId) : false;
    if (!isOwnerOrKaprodi && !isAssignedLecturer) {
      throw new ApiError(403, 'FORBIDDEN', 'Anda tidak berwenang mengakses dokumen ini.');
    }

    if (metadata.status !== DocumentStatus.ACTIVE) {
      throw new ApiError(409, 'DOCUMENT_UNAVAILABLE', 'Dokumen tidak tersedia untuk diunduh.');
    }

    // storage_key berasal dari DB; validasi ulang agar data rusak/dimanipulasi tidak traversal.
    if (!isValidStorageKey(metadata.storage_key)) {
      await this.markUnavailable(metadata.id);
      throw new ApiError(
        409,
        'DOCUMENT_UNAVAILABLE',
        'Berkas fisik tidak ditemukan atau tidak valid. Dilaporkan untuk rekonsiliasi.',
      );
    }

    let buffer: Buffer;
    try {
      buffer = await documentStorage.download(metadata.storage_key);
    } catch (error) {
      if (error instanceof ApiError && error.code === 'FILE_NOT_FOUND') {
        await this.markUnavailable(metadata.id);
        throw new ApiError(
          409,
          'DOCUMENT_UNAVAILABLE',
          'Berkas fisik tidak ditemukan. Dilaporkan untuk rekonsiliasi.',
        );
      }
      throw error;
    }

    // Integritas bytes dicek lagi saat unduh (deteksi file rusak/tertimpa).
    const computedHash = createHash('sha256').update(buffer).digest('hex');
    if (computedHash !== metadata.sha256) {
      throw new ApiError(
        409,
        'DOCUMENT_CORRUPT',
        'Integritas berkas gagal diverifikasi (SHA-256 tidak cocok).',
      );
    }

    return { buffer, metadata: toDocumentMetadata(metadata) };
  }

  private async markUnavailable(documentId: string): Promise<void> {
    await withTransaction(async (client) => {
      await markDocumentFailed(client, documentId);
    });
  }
}

async function isLecturerAuthorizedForDocument(userId: string, documentId: string): Promise<boolean> {
  const result = await pool.query<{ ok: number }>(
    `select 1 as ok
       from lecturer_accounts la
      where la.user_id = $1
        and (
          exists (
            select 1
              from application_documents ad
              join applications a on a.id = ad.application_id
             where ad.document_id = $2
               and a.lecturer_id = la.lecturer_id
          )
          or exists (
            select 1
              from bimbingan_logbooks bl
             where bl.document_id = $2
               and bl.lecturer_id = la.lecturer_id
          )
        )
      limit 1`,
    [userId, documentId],
  );
  return result.rows.length > 0;
}
