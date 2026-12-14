import type { PoolClient } from 'pg';

import { pool } from '../db/pool.js';
import type { AcademicPeriod, AcademicPeriodStatus } from '../models/academicPeriod.js';

interface AcademicPeriodRow {
  id: string;
  code: string;
  label: string;
  starts_on: Date | null;
  ends_on: Date | null;
  status: AcademicPeriodStatus;
  created_at: Date;
  updated_at: Date;
}

function toAcademicPeriod(row: AcademicPeriodRow): AcademicPeriod {
  return {
    id: row.id,
    code: row.code,
    label: row.label,
    startsOn: row.starts_on ? row.starts_on.toISOString().slice(0, 10) : null,
    endsOn: row.ends_on ? row.ends_on.toISOString().slice(0, 10) : null,
    status: row.status,
    createdAt: row.created_at.toISOString(),
    updatedAt: row.updated_at.toISOString(),
  };
}

export async function listPeriods(): Promise<readonly AcademicPeriod[]> {
  const result = await pool.query<AcademicPeriodRow>(
    `select id, code, label, starts_on, ends_on, status, created_at, updated_at
       from academic_periods
      order by starts_on asc nulls first, code asc`,
  );
  return result.rows.map(toAcademicPeriod);
}

export async function findPeriodById(id: string): Promise<AcademicPeriod | null> {
  const result = await pool.query<AcademicPeriodRow>(
    `select id, code, label, starts_on, ends_on, status, created_at, updated_at
       from academic_periods
      where id = $1`,
    [id],
  );
  const row = result.rows[0];
  return row ? toAcademicPeriod(row) : null;
}

export async function insertPeriod(
  code: string,
  label: string,
  startsOn: string,
  endsOn: string,
): Promise<AcademicPeriod> {
  const result = await pool.query<AcademicPeriodRow>(
    `insert into academic_periods (code, label, starts_on, ends_on, status)
     values ($1, $2, $3, $4, 'CLOSED')
     returning id, code, label, starts_on, ends_on, status, created_at, updated_at`,
    [code, label, startsOn, endsOn],
  );
  return toAcademicPeriod(result.rows[0]!);
}

export async function updatePeriod(
  id: string,
  label: string,
  startsOn: string,
  endsOn: string,
): Promise<AcademicPeriod | null> {
  const result = await pool.query<AcademicPeriodRow>(
    `update academic_periods
        set label = $2,
            starts_on = $3,
            ends_on = $4,
            updated_at = now()
      where id = $1 and code <> 'LEGACY'
      returning id, code, label, starts_on, ends_on, status, created_at, updated_at`,
    [id, label, startsOn, endsOn],
  );
  const row = result.rows[0];
  return row ? toAcademicPeriod(row) : null;
}

export async function activatePeriodTx(client: PoolClient, id: string): Promise<AcademicPeriod> {
  // Tutup semua periode aktif lain
  await client.query(
    `update academic_periods set status = 'CLOSED', updated_at = now() where status = 'ACTIVE'`,
  );
  // Aktifkan target
  const result = await client.query<AcademicPeriodRow>(
    `update academic_periods
        set status = 'ACTIVE',
            updated_at = now()
      where id = $1 and code <> 'LEGACY'
      returning id, code, label, starts_on, ends_on, status, created_at, updated_at`,
    [id],
  );
  const row = result.rows[0];
  if (!row) {
    throw new Error('Periode tidak ditemukan atau tidak dapat diaktifkan.');
  }
  return toAcademicPeriod(row);
}

export async function closePeriodTx(client: PoolClient, id: string): Promise<AcademicPeriod> {
  const result = await client.query<AcademicPeriodRow>(
    `update academic_periods
        set status = 'CLOSED',
            updated_at = now()
      where id = $1 and code <> 'LEGACY'
      returning id, code, label, starts_on, ends_on, status, created_at, updated_at`,
    [id],
  );
  const row = result.rows[0];
  if (!row) {
    throw new Error('Periode tidak ditemukan atau tidak dapat ditutup.');
  }
  return toAcademicPeriod(row);
}

export async function checkOverlap(
  startsOn: string,
  endsOn: string,
  excludeId?: string,
): Promise<boolean> {
  const result = await pool.query<{ exists: boolean }>(
    `select exists (
       select 1 from academic_periods
        where code <> 'LEGACY'
          and ($1::uuid is null or id <> $1::uuid)
          and not (ends_on < $2::date or starts_on > $3::date)
     ) as exists`,
    [excludeId ?? null, startsOn, endsOn],
  );
  return result.rows[0]?.exists ?? false;
}
