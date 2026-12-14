import type { PoolClient } from 'pg';
import { pool } from '../db/pool.js';

export interface DocumentRow {
  id: string;
  owner_user_id: string;
  original_filename: string;
  mime_type: string;
  size_bytes: number;
  sha256: string;
  storage_key: string;
  status: string;
  created_at: Date;
  updated_at: Date;
}

const DOCUMENT_COLUMNS =
  'id, owner_user_id, original_filename, mime_type, size_bytes, sha256, storage_key, status, created_at, updated_at';

export async function insertDocument(
  client: PoolClient,
  ownerUserId: string,
  originalFilename: string,
  mimeType: string,
  sizeBytes: number,
  sha256: string,
  storageKey: string,
): Promise<DocumentRow> {
  const result = await client.query<DocumentRow>(
    `insert into documents
       (owner_user_id, original_filename, mime_type, size_bytes, sha256, storage_key, status)
     values ($1, $2, $3, $4, $5, $6, 'STAGED')
     returning ${DOCUMENT_COLUMNS}`,
    [ownerUserId, originalFilename, mimeType, sizeBytes, sha256, storageKey],
  );
  const row = result.rows[0];
  if (!row) {
    throw new Error('Document insert did not return a row.');
  }
  return row;
}

export async function updateDocumentStatus(
  client: PoolClient,
  id: string,
  status: 'STAGED' | 'ACTIVE' | 'FAILED',
): Promise<void> {
  await client.query(`update documents set status = $2, updated_at = now() where id = $1`, [
    id,
    status,
  ]);
}

export async function findDocumentById(id: string): Promise<DocumentRow | null> {
  const result = await pool.query<DocumentRow>(
    `select ${DOCUMENT_COLUMNS} from documents where id = $1`,
    [id],
  );
  return result.rows[0] ?? null;
}

export async function findDocumentByStorageKey(storageKey: string): Promise<DocumentRow | null> {
  const result = await pool.query<DocumentRow>(
    `select ${DOCUMENT_COLUMNS} from documents where storage_key = $1`,
    [storageKey],
  );
  return result.rows[0] ?? null;
}

export async function markDocumentFailed(client: PoolClient, id: string): Promise<void> {
  await client.query(`update documents set status = 'FAILED', updated_at = now() where id = $1`, [
    id,
  ]);
}
