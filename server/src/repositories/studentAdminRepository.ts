import type { PoolClient } from 'pg';

import { pool } from '../db/pool.js';
import type { StudentAccountItem, StudentAccountListPage } from '../models/student.js';

interface StudentRow {
  id: string;
  identifier: string;
  name: string;
  role: string;
  is_active: boolean;
  created_at: Date;
}

export interface StudentListFilters {
  readonly search?: string | undefined;
  readonly isActive?: boolean | undefined;
  readonly page: number;
  readonly limit: number;
}

export interface StudentPatch {
  readonly name?: string | undefined;
  readonly identifier?: string | undefined;
  readonly isActive?: boolean | undefined;
}

function toItem(row: StudentRow): StudentAccountItem {
  return {
    id: row.id,
    identifier: row.identifier,
    name: row.name,
    role: 'STUDENT',
    isActive: row.is_active,
    createdAt: row.created_at.toISOString(),
  };
}

const STUDENT_COLUMNS = 'id, identifier, name, role, is_active, created_at';

export async function listStudents(filters: StudentListFilters): Promise<StudentAccountListPage> {
  const conditions: string[] = ["role = 'STUDENT'"];
  const parameters: Array<string | boolean> = [];

  if (filters.isActive !== undefined) {
    parameters.push(filters.isActive);
    conditions.push(`is_active = $${parameters.length}`);
  }
  if (filters.search !== undefined && filters.search.trim() !== '') {
    parameters.push(`%${filters.search.trim()}%`);
    conditions.push(`(name ILIKE $${parameters.length} OR identifier ILIKE $${parameters.length})`);
  }

  const whereClause = `where ${conditions.join(' and ')}`;

  const countResult = await pool.query<{ total: number }>(
    `select count(*)::integer as total from users ${whereClause}`,
    parameters,
  );
  const total = countResult.rows[0]?.total ?? 0;

  const limitParameter = parameters.length + 1;
  const offsetParameter = parameters.length + 2;
  const rows = await pool.query<StudentRow>(
    `select ${STUDENT_COLUMNS}
       from users
      ${whereClause}
      order by created_at asc, id asc
      limit $${limitParameter} offset $${offsetParameter}`,
    [...parameters, filters.limit, (filters.page - 1) * filters.limit],
  );

  return {
    data: rows.rows.map(toItem),
    meta: {
      page: filters.page,
      limit: filters.limit,
      total,
      totalPages: Math.ceil(total / filters.limit),
    },
  };
}

/** Cari akun STUDENT berdasarkan id. Akun non-STUDENT dianggap tidak ditemukan. */
export async function findStudentById(
  studentId: string,
  client?: PoolClient,
): Promise<StudentAccountItem | null> {
  const db = client ?? pool;
  const result = await db.query<StudentRow>(
    `select ${STUDENT_COLUMNS} from users where id = $1 and role = 'STUDENT'`,
    [studentId],
  );
  const row = result.rows[0];
  return row ? toItem(row) : null;
}

/** Kunci baris akun STUDENT di dalam transaksi; kembalikan baris mentah atau null. */
export async function lockStudentForUpdate(
  client: PoolClient,
  studentId: string,
): Promise<StudentRow | null> {
  const result = await client.query<StudentRow>(
    `select ${STUDENT_COLUMNS}
       from users
      where id = $1 and role = 'STUDENT'
      for update`,
    [studentId],
  );
  return result.rows[0] ?? null;
}

/**
 * Terapkan patch akun mahasiswa. `token_version` dinaikkan bila status aktif
 * berubah agar token lama mahasiswa langsung tidak berlaku.
 */
export async function updateStudentAccount(
  client: PoolClient,
  studentId: string,
  patch: StudentPatch,
  currentIsActive: boolean,
): Promise<StudentAccountItem> {
  const statusChanged = patch.isActive !== undefined && patch.isActive !== currentIsActive;
  const result = await client.query<StudentRow>(
    `update users
        set name = coalesce($2, name),
            identifier = coalesce($3, identifier),
            is_active = coalesce($4, is_active),
            token_version = token_version + case when $5 then 1 else 0 end
      where id = $1 and role = 'STUDENT'
      returning ${STUDENT_COLUMNS}`,
    [
      studentId,
      patch.name ?? null,
      patch.identifier ?? null,
      patch.isActive ?? null,
      statusChanged,
    ],
  );
  return toItem(result.rows[0]!);
}

export async function insertStudentAccount(
  client: PoolClient,
  identifier: string,
  name: string,
  passwordHash: string,
): Promise<StudentAccountItem> {
  const result = await client.query<StudentRow>(
    `insert into users (identifier, name, password_hash, role, is_active)
     values ($1, $2, $3, 'STUDENT', true)
     returning ${STUDENT_COLUMNS}`,
    [identifier, name, passwordHash],
  );
  return toItem(result.rows[0]!);
}
