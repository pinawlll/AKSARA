import type { PoolClient } from 'pg';

import type { LecturerQuota } from '../models/lecturer.js';

interface LecturerQuotaRow {
  id: string;
  lecturer_code: string;
  name: string;
  capacity: number;
  allocated: number;
}

function toLecturerQuota(row: LecturerQuotaRow): LecturerQuota {
  return {
    id: row.id,
    lecturerCode: row.lecturer_code,
    name: row.name,
    capacity: row.capacity,
    allocated: row.allocated,
    remaining: row.capacity - row.allocated,
  };
}

export interface LecturerCapacitySnapshot {
  readonly capacity: number;
  readonly maxSlotNo: number;
  readonly allocated: number;
}

export async function insertLecturer(
  client: PoolClient,
  lecturerCode: string,
  name: string,
  capacity: number,
): Promise<LecturerQuota> {
  const inserted = await client.query<{ id: string }>(
    'insert into lecturers (lecturer_code, name) values ($1, $2) returning id',
    [lecturerCode, name],
  );
  const lecturerId = inserted.rows[0]?.id;

  if (!lecturerId) {
    throw new Error('Lecturer insert did not return an id.');
  }

  if (capacity > 0) {
    await client.query(
      `insert into lecturer_slots (lecturer_id, slot_no)
       select $1, slot_no from generate_series(1, $2::integer) as slot_no`,
      [lecturerId, capacity],
    );
  }

  const quota = await findLecturerQuota(client, lecturerId);
  if (!quota) {
    throw new Error('Created lecturer could not be read inside its transaction.');
  }
  return quota;
}

export async function updateLecturer(
  client: PoolClient,
  lecturerId: string,
  lecturerCode: string | undefined,
  name: string | undefined,
): Promise<LecturerQuota | null> {
  const updated = await client.query<{ id: string }>(
    `update lecturers
     set lecturer_code = coalesce($2, lecturer_code),
         name = coalesce($3, name)
     where id = $1
     returning id`,
    [lecturerId, lecturerCode ?? null, name ?? null],
  );
  if (!updated.rows[0]) {
    return null;
  }
  return findLecturerQuota(client, lecturerId);
}

export async function findLecturerQuota(
  client: PoolClient,
  lecturerId: string,
): Promise<LecturerQuota | null> {
  const result = await client.query<LecturerQuotaRow>(
    `select
       l.id,
       l.lecturer_code,
       l.name,
       coalesce(slot_counts.capacity, 0)::integer as capacity,
       coalesce(allocation_counts.allocated, 0)::integer as allocated
     from lecturers l
     left join (
       select lecturer_id, count(*)::integer as capacity
       from lecturer_slots
       where lecturer_id = $1
       group by lecturer_id
     ) slot_counts on slot_counts.lecturer_id = l.id
     left join (
       select lecturer_id, count(*)::integer as allocated
       from allocations
       where lecturer_id = $1
       group by lecturer_id
     ) allocation_counts on allocation_counts.lecturer_id = l.id
     where l.id = $1`,
    [lecturerId],
  );
  const row = result.rows[0];
  return row ? toLecturerQuota(row) : null;
}

export async function lockLecturer(client: PoolClient, lecturerId: string): Promise<boolean> {
  const result = await client.query<{ id: string }>(
    'select id from lecturers where id = $1 for update',
    [lecturerId],
  );
  return result.rows.length > 0;
}

export async function findLecturerCapacitySnapshot(
  client: PoolClient,
  lecturerId: string,
): Promise<LecturerCapacitySnapshot> {
  const result = await client.query<LecturerCapacitySnapshot>(
    `select
       count(*)::integer as capacity,
       coalesce(max(slot_no), 0)::integer as "maxSlotNo",
       (select count(*)::integer from allocations where lecturer_id = $1) as allocated
     from lecturer_slots
     where lecturer_id = $1`,
    [lecturerId],
  );
  const snapshot = result.rows[0];
  if (!snapshot) {
    throw new Error('Lecturer capacity could not be read.');
  }
  return snapshot;
}

export async function insertLecturerSlots(
  client: PoolClient,
  lecturerId: string,
  firstSlotNo: number,
  lastSlotNo: number,
): Promise<void> {
  if (firstSlotNo > lastSlotNo) {
    return;
  }
  await client.query(
    `insert into lecturer_slots (lecturer_id, slot_no)
     select $1, slot_no from generate_series($2::integer, $3::integer) as slot_no`,
    [lecturerId, firstSlotNo, lastSlotNo],
  );
}

export async function deleteEmptyLecturerSlots(
  client: PoolClient,
  lecturerId: string,
  count: number,
): Promise<number> {
  const selected = await client.query<{ slot_no: number }>(
    `select s.slot_no
     from lecturer_slots s
     where s.lecturer_id = $1
       and not exists (
         select 1 from allocations a
         where a.lecturer_id = s.lecturer_id and a.slot_no = s.slot_no
       )
     order by s.slot_no desc
     limit $2
     for update of s`,
    [lecturerId, count],
  );
  const slotNumbers = selected.rows.map((row) => row.slot_no);
  if (slotNumbers.length === 0) {
    return 0;
  }
  const deleted = await client.query(
    'delete from lecturer_slots where lecturer_id = $1 and slot_no = any($2::integer[])',
    [lecturerId, slotNumbers],
  );
  return deleted.rowCount ?? 0;
}
