import { ApiError } from '../errors/ApiError.js';
import type { ApplicationListItem } from '../models/application.js';
import { validateDocumentBuffer } from '../storage/validator.js';
import { withTransaction } from '../db/transaction.js';
import { pool } from '../db/pool.js';
import { documentStorage } from '../storage/documentStorage.js';
import {
  hasPendingRevision,
  listApplicationDocuments,
  isLecturerAccountForLecturer,
} from '../repositories/applicationRevisionRepository.js';
import { findApplicationById } from '../repositories/applicationRepository.js';
import { DocumentService } from './documentService.js';
import {
  notifyStudentRevisionRequested,
  notifyReviewersDocumentResubmitted,
} from './notificationService.js';
import { logAuditEvent } from './auditService.js';

export interface TimelineEvent {
  id: string;
  eventType: string;
  details: string | null;
  createdAt: Date;
  actorIdentifier: string;
  actorName: string;
}

export interface TimelineRevision {
  id: string;
  reason: string;
  status: string;
  requestedAt: Date;
  resolvedAt: Date | null;
  requesterIdentifier: string | null;
  resolverIdentifier: string | null;
}

export interface TimelineDocument {
  documentId: string;
  version: number;
  docType: string;
  createdAt: Date;
  originalFilename: string;
  sha256: string;
  sizeBytes: number;
  createdBy: string;
}

export interface ApplicationTimeline {
  status: string;
  events: TimelineEvent[];
  revisions: TimelineRevision[];
  documents: TimelineDocument[];
}

interface TimelineEventRow {
  id: string;
  event_type: string;
  details: string | null;
  created_at: Date;
  actor_identifier: string;
  actor_name: string;
}

interface TimelineRevisionRow {
  id: string;
  reason: string;
  status: string;
  created_at: Date;
  resolved_at: Date | null;
  requester_identifier: string | null;
  resolver_identifier: string | null;
}

interface TimelineDocumentRow {
  document_id: string;
  version: number;
  doc_type: string;
  created_at: Date;
  original_filename: string;
  sha256: string;
  size_bytes: number;
  created_by_identifier: string;
  created_by_name: string;
}

export class ApplicationRevisionService {
  private readonly documentService: DocumentService;

  constructor() {
    this.documentService = new DocumentService();
  }

  /** STUDENT mengunggah PDF proposal (versi awal atau tambahan). */
  async attachProposalPdf(
    applicationId: string,
    userId: string,
    filename: string,
    buffer: Buffer,
  ): Promise<{ documentId: string; version: number }> {
    const app = await this.findApplicationOrThrow(applicationId);
    this.assertOwnedByStudent(app, userId);
    if (app.status === 'REVISION') {
      throw new ApiError(
        409,
        'REVISION_PENDING',
        'Ada revisi yang belum diselesaikan. Gunakan resubmit, bukan unggah versi baru.',
      );
    }
    if (app.status === 'APPROVED' || app.status === 'REJECTED') {
      throw new ApiError(
        409,
        'APPLICATION_NOT_PENDING',
        'Pengajuan sudah final; dokumen tidak dapat diubah.',
      );
    }

    const originalFilename = filename.trim() === '' ? 'proposal.pdf' : filename;
    // Validasi signature sebelum menyimpan; DocumentService memvalidasi ulang + filename.
    validateDocumentBuffer(buffer, originalFilename);

    const uploaded = await this.documentService.uploadDocument(userId, originalFilename, buffer);
    try {
      const version = await withTransaction(async (client) => {
        const existing = await listApplicationDocuments(client, applicationId);
        const nextVersion =
          existing.length === 0 ? 1 : Math.max(...existing.map((doc) => doc.version)) + 1;

        await client.query(
          `insert into application_documents (application_id, document_id, version, doc_type, created_by)
           values ($1, $2, $3, 'PROPOSAL', $4)`,
          [applicationId, uploaded.id, nextVersion, userId],
        );
        await client.query(
          `insert into application_events (application_id, actor_id, event_type, details)
           values ($1, $2, 'DOCUMENT_UPLOADED', $3)`,
          [applicationId, userId, `version=${nextVersion}, filename=${uploaded.originalFilename}`],
        );
        await logAuditEvent(client, {
          actorId: userId,
          action: 'DOCUMENT_UPLOADED',
          resourceType: 'DOCUMENT',
          resourceId: uploaded.id,
          details: { filename: uploaded.originalFilename, version: nextVersion, sha256: uploaded.sha256 },
        });
        return nextVersion;
      });

      return { documentId: uploaded.id, version };
    } catch (error) {
      await this.removeOrphanDocument(uploaded.id, uploaded.storageKey);
      throw error;
    }
  }

  /** Reviewer (Kaprodi atau dosen pembimbing) meminta revisi dengan catatan. */
  async requestRevision(
    applicationId: string,
    userId: string,
    userRole: string,
    reason: string,
  ): Promise<{ revisionId: string; status: 'PENDING' }> {
    if (reason.trim().length < 3 || reason.trim().length > 1000) {
      throw new ApiError(400, 'VALIDATION_ERROR', 'Alasan revisi harus 3-1000 karakter.');
    }

    const app = await this.findApplicationOrThrow(applicationId);
    if (app.status !== 'PENDING') {
      throw new ApiError(
        409,
        'APPLICATION_NOT_PENDING',
        'Revisi hanya dapat diminta saat pengajuan berstatus PENDING.',
      );
    }
    await this.assertCanRequestRevision(app, userId, userRole);

    const revisionId = await withTransaction(async (client) => {
      // Lock aplikasi agar dua permintaan revisi tidak dibuat bersamaan.
      await client.query('select id from applications where id = $1 for update', [applicationId]);
      if (await hasPendingRevision(client, applicationId)) {
        throw new ApiError(409, 'REVISION_PENDING', 'Masih ada permintaan revisi yang PENDING.');
      }

      const inserted = await client.query<{ id: string }>(
        `insert into revision_requests (application_id, requested_by, reason, status)
         values ($1, $2, $3, 'PENDING')
         returning id`,
        [applicationId, userId, reason.trim()],
      );
      await client.query(
        `insert into application_events (application_id, actor_id, event_type, details)
         values ($1, $2, 'REVISION_REQUESTED', $3)`,
        [applicationId, userId, reason.trim()],
      );
      await logAuditEvent(client, {
        actorId: userId,
        action: 'REVISION_REQUESTED',
        resourceType: 'APPLICATION',
        resourceId: applicationId,
        details: { reason: reason.trim() },
      });
      // Penerima (mahasiswa pemilik) ditentukan server, bukan klien.
      await notifyStudentRevisionRequested(client, applicationId, app.studentId, reason.trim());
      return inserted.rows[0]!.id;
    });

    return { revisionId, status: 'PENDING' };
  }

  /** STUDENT mengirim versi baru untuk menyelesaikan revisi PENDING. */
  async resubmitRevision(
    applicationId: string,
    userId: string,
    filename: string,
    buffer: Buffer,
  ): Promise<{ documentId: string; version: number; revisionResolved: boolean }> {
    const app = await this.findApplicationOrThrow(applicationId);
    this.assertOwnedByStudent(app, userId);
    if (app.status !== 'REVISION') {
      throw new ApiError(
        409,
        'APPLICATION_NOT_PENDING',
        'Tidak ada revisi yang sedang menunggu penyelesaian.',
      );
    }

    const originalFilename = filename.trim() === '' ? 'proposal.pdf' : filename;
    validateDocumentBuffer(buffer, originalFilename);

    const uploaded = await this.documentService.uploadDocument(userId, originalFilename, buffer);
    try {
      const version = await withTransaction(async (client) => {
        await client.query('select id from applications where id = $1 for update', [applicationId]);
        if (!(await hasPendingRevision(client, applicationId))) {
          throw new ApiError(
            409,
            'APPLICATION_NOT_PENDING',
            'Tidak ada revisi yang sedang menunggu penyelesaian.',
          );
        }

        const existing = await listApplicationDocuments(client, applicationId);
        const nextVersion =
          existing.length === 0 ? 1 : Math.max(...existing.map((doc) => doc.version)) + 1;

        await client.query(
          `insert into application_documents (application_id, document_id, version, doc_type, created_by)
           values ($1, $2, $3, 'REVISION', $4)`,
          [applicationId, uploaded.id, nextVersion, userId],
        );
        await client.query(
          `update revision_requests
             set status = 'RESOLVED', resolved_at = now(), resolved_by = $1
           where application_id = $2 and status = 'PENDING'`,
          [userId, applicationId],
        );
        await client.query(
          `insert into application_events (application_id, actor_id, event_type, details)
           values ($1, $2, 'DOCUMENT_RESUBMITTED', $3)`,
          [applicationId, userId, `version=${nextVersion}, filename=${uploaded.originalFilename}`],
        );
        await logAuditEvent(client, {
          actorId: userId,
          action: 'REVISION_RESUBMITTED',
          resourceType: 'APPLICATION',
          resourceId: applicationId,
          details: { version: nextVersion, filename: uploaded.originalFilename, sha256: uploaded.sha256 },
        });
        // Penerima (Kaprodi + dosen pembimbing) ditentukan server.
        await notifyReviewersDocumentResubmitted(
          client,
          applicationId,
          app.lecturerId,
          app.title,
        );
        return nextVersion;
      });

      return { documentId: uploaded.id, version, revisionResolved: true };
    } catch (error) {
      await this.removeOrphanDocument(uploaded.id, uploaded.storageKey);
      throw error;
    }
  }

  /** Daftar versi dokumen aplikasi untuk owner, Kaprodi, atau dosen pembimbing. */
  async listVersions(
    applicationId: string,
    userId: string,
    userRole: string,
  ): Promise<TimelineDocument[]> {
    const app = await this.findApplicationOrThrow(applicationId);
    await this.assertReadAccess(app, userId, userRole);

    const result = await pool.query<TimelineDocumentRow>(
      `select da.document_id, da.version, da.doc_type, da.created_at, d.original_filename, d.sha256, d.size_bytes,
              u.identifier as created_by_identifier, u.name as created_by_name
       from application_documents da
       join documents d on da.document_id = d.id
       join users u on da.created_by = u.id
       where da.application_id = $1
       order by da.version asc`,
      [applicationId],
    );

    return result.rows.map((row) => ({
      documentId: row.document_id,
      version: row.version,
      docType: row.doc_type,
      createdAt: row.created_at,
      originalFilename: row.original_filename,
      sha256: row.sha256,
      sizeBytes: row.size_bytes,
      createdBy: row.created_by_identifier,
    }));
  }

  /** Timeline status, alasan revisi, dan seluruh versi dokumen. */
  async getTimeline(
    applicationId: string,
    userId: string,
    userRole: string,
  ): Promise<ApplicationTimeline> {
    const app = await this.findApplicationOrThrow(applicationId);
    await this.assertReadAccess(app, userId, userRole);

    const [events, revisions, documents] = await Promise.all([
      pool.query<TimelineEventRow>(
        `select e.id, e.event_type, e.details, e.created_at,
                u.identifier as actor_identifier, u.name as actor_name
         from application_events e
         join users u on e.actor_id = u.id
         where e.application_id = $1
         order by e.created_at asc, e.id asc`,
        [applicationId],
      ),
      pool.query<TimelineRevisionRow>(
        `select rr.id, rr.reason, rr.status, rr.created_at, rr.resolved_at,
                u1.identifier as requester_identifier, u2.identifier as resolver_identifier
         from revision_requests rr
         left join users u1 on rr.requested_by = u1.id
         left join users u2 on rr.resolved_by = u2.id
         where rr.application_id = $1
         order by rr.created_at asc, rr.id asc`,
        [applicationId],
      ),
      pool.query<TimelineDocumentRow>(
        `select da.document_id, da.version, da.doc_type, da.created_at, d.original_filename, d.sha256, d.size_bytes,
                u.identifier as created_by_identifier, u.name as created_by_name
         from application_documents da
         join documents d on da.document_id = d.id
         join users u on da.created_by = u.id
         where da.application_id = $1
         order by da.version asc`,
        [applicationId],
      ),
    ]);

    return {
      status: app.status,
      events: events.rows.map((row) => ({
        id: row.id,
        eventType: row.event_type,
        details: row.details,
        createdAt: row.created_at,
        actorIdentifier: row.actor_identifier,
        actorName: row.actor_name,
      })),
      revisions: revisions.rows.map((row) => ({
        id: row.id,
        reason: row.reason,
        status: row.status,
        requestedAt: row.created_at,
        resolvedAt: row.resolved_at,
        requesterIdentifier: row.requester_identifier,
        resolverIdentifier: row.resolver_identifier,
      })),
      documents: documents.rows.map((row) => ({
        documentId: row.document_id,
        version: row.version,
        docType: row.doc_type,
        createdAt: row.created_at,
        originalFilename: row.original_filename,
        sha256: row.sha256,
        sizeBytes: row.size_bytes,
        createdBy: row.created_by_identifier,
      })),
    };
  }

  private async findApplicationOrThrow(applicationId: string): Promise<ApplicationListItem> {
    const app = await findApplicationById(applicationId);
    if (!app) {
      throw new ApiError(404, 'NOT_FOUND', 'Pengajuan tidak ditemukan.');
    }
    return app;
  }

  private assertOwnedByStudent(app: ApplicationListItem, userId: string): void {
    if (app.studentId !== userId) {
      throw new ApiError(403, 'FORBIDDEN', 'Anda tidak berwenang mengubah pengajuan ini.');
    }
  }

  private async assertCanRequestRevision(
    app: ApplicationListItem,
    userId: string,
    userRole: string,
  ): Promise<void> {
    if (app.studentId === userId) {
      throw new ApiError(403, 'FORBIDDEN', 'Mahasiswa tidak dapat meminta revisi pengajuan sendiri.');
    }
    if (userRole === 'KAPRODI') {
      return;
    }
    if (userRole === 'LECTURER' && (await isLecturerAccountForLecturer(app.lecturerId, userId))) {
      return;
    }
    throw new ApiError(403, 'FORBIDDEN', 'Anda tidak berwenang meminta revisi pengajuan ini.');
  }

  private async assertReadAccess(
    app: ApplicationListItem,
    userId: string,
    userRole: string,
  ): Promise<void> {
    if (app.studentId === userId || userRole === 'KAPRODI') {
      return;
    }
    if (userRole === 'LECTURER' && (await isLecturerAccountForLecturer(app.lecturerId, userId))) {
      return;
    }
    throw new ApiError(403, 'FORBIDDEN', 'Anda tidak berwenang melihat data pengajuan ini.');
  }

  private async removeOrphanDocument(documentId: string, storageKey: string): Promise<void> {
    await pool.query('delete from documents where id = $1', [documentId]).catch(() => undefined);
    await documentStorage.remove(storageKey).catch(() => undefined);
  }
}