import type { PoolClient } from 'pg';

export interface AuditEventInput {
  /** Pengguna yang melakukan aksi (user.id). */
  readonly actorId: string;
  /**jenis aksi yang dicatat. */
  readonly action: AuditActionType;
  /**tipe sumber daya yang ditargetkan. */
  readonly resourceType: AuditResourceType;
  /**ID dari sumber daya (application, allocation, document, atau letter). */
  readonly resourceId: string;
  /**ID korelasi untuk mengelompokkan event dalam satu operasi; default dari details. */
  readonly correlationId?: string | undefined;
  /**Metadata tambahan (reason, filename, version, sha256, slotNo). Tanpa secret/file bytes. */
  readonly details?: AuditEventDetails | undefined;
}

export type AuditActionType =
  | 'APPLICATION_SUBMITTED'
  | 'APPLICATION_APPROVED'
  | 'APPLICATION_REJECTED'
  | 'REVISION_REQUESTED'
  | 'REVISION_RESUBMITTED'
  | 'DOCUMENT_UPLOADED'
  | 'LETTER_DOWNLOADED'
  | 'STUDENT_ACCOUNT_UPDATED'
  | 'ALLOCATION_TRANSFERRED';

export type AuditResourceType = 'APPLICATION' | 'ALLOCATION' | 'DOCUMENT' | 'LETTER' | 'USER';

export interface AuditEventDetails {
  correlationId?: string;
  reason?: string;
  filename?: string;
  version?: number;
  sizeBytes?: number;
  sha256?: string;
  slotNo?: number;
  changedFields?: string[];
  isActive?: boolean;
  oldLecturerId?: string;
  newLecturerId?: string;
}

/**
 * Catat event audit secara append-only dalam transaksi yang sama.
 * Helper ini dipanggil di dalam `withTransaction` domain service.
 */
export async function logAuditEvent(
  client: PoolClient,
  input: AuditEventInput,
): Promise<void> {
  const correlationId = input.correlationId ?? input.details?.correlationId ?? null;
  await client.query(
    `insert into audit_events (actor_id, action, resource_type, resource_id, correlation_id, details)
     values ($1, $2, $3, $4, $5, $6::jsonb)`,
    [
      input.actorId,
      input.action,
      input.resourceType,
      input.resourceId,
      correlationId,
      input.details ? JSON.stringify(input.details) : '{}',
    ],
  );
}

export interface AuditEventRow {
  readonly id: string;
  readonly actorId: string;
  readonly action: AuditActionType;
  readonly resourceType: AuditResourceType;
  readonly resourceId: string;
  readonly correlationId: string | null;
  readonly details: AuditEventDetails;
  readonly createdAt: Date;
}

/** Baca event audit untuk satu resource (helper untuk T48–T50). Read-only. */
export async function listAuditEventsForResource(
  client: PoolClient,
  resourceType: AuditResourceType,
  resourceId: string,
): Promise<AuditEventRow[]> {
  const result = await client.query<{
    id: string;
    actor_id: string;
    action: AuditActionType;
    resource_type: AuditResourceType;
    resource_id: string;
    correlation_id: string | null;
    details: AuditEventDetails;
    created_at: Date;
  }>(
    `select id, actor_id, action, resource_type, resource_id, correlation_id, details, created_at
       from audit_events
      where resource_type = $1 and resource_id = $2
      order by created_at asc, id asc`,
    [resourceType, resourceId],
  );
  return result.rows.map((row) => ({
    id: row.id,
    actorId: row.actor_id,
    action: row.action,
    resourceType: row.resource_type,
    resourceId: row.resource_id,
    correlationId: row.correlation_id,
    details: row.details,
    createdAt: row.created_at,
  }));
}