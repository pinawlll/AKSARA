import type { PoolClient } from 'pg';

import { pool } from '../db/pool.js';

/** Cek apakah ada revision request PENDING untuk aplikasi ini. */
export async function hasPendingRevision(
  client: PoolClient,
  applicationId: string,
): Promise<boolean> {
  const result = await client.query<{ count: number }>(
    `select count(*)::integer as count from revision_requests where application_id = $1 and status = 'PENDING'`,
    [applicationId],
  );
  return (result.rows[0]?.count ?? 0) > 0;
}

export interface ApplicationDocumentRow {
  id: string;
  document_id: string;
  version: number;
  doc_type: string;
  created_by: string;
  created_at: Date;
}

/** Daftar versi dokumen aplikasi, urut versi naik. */
export async function listApplicationDocuments(
  client: PoolClient,
  applicationId: string,
): Promise<ApplicationDocumentRow[]> {
  const result = await client.query<ApplicationDocumentRow>(
    'select id, document_id, version, doc_type, created_by, created_at from application_documents where application_id = $1 order by version asc',
    [applicationId],
  );
  return result.rows;
}

/** True bila `userId` adalah akun LECTURER yang dipetakan ke `lecturerId`. */
export async function isLecturerAccountForLecturer(
  lecturerId: string,
  userId: string,
): Promise<boolean> {
  const result = await pool.query<{ exists: boolean }>(
    `select exists(
       select 1 from lecturer_accounts
       where lecturer_id = $1 and user_id = $2 and user_role = 'LECTURER'
     ) as exists`,
    [lecturerId, userId],
  );
  return result.rows[0]?.exists ?? false;
}