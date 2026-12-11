import { pool } from '../db/pool.js';
import type { LecturerQuotaSnapshot } from '../models/lecturer.js';

interface LecturerQuotaRow {
  id: string;
  lecturer_code: string;
  name: string;
  capacity: number;
  allocated: number;
}

/** Kapasitas dan alokasi dihitung terpisah agar JOIN tidak menggandakan hitungan. */
export async function findAllWithQuota(): Promise<LecturerQuotaSnapshot[]> {
  const result = await pool.query<LecturerQuotaRow>(`
    select
      l.id,
      l.lecturer_code,
      l.name,
      coalesce(slot_counts.capacity, 0)::integer as capacity,
      coalesce(allocation_counts.allocated, 0)::integer as allocated
    from lecturers l
    left join (
      select lecturer_id, count(*)::integer as capacity
      from lecturer_slots
      group by lecturer_id
    ) slot_counts on slot_counts.lecturer_id = l.id
    left join (
      select lecturer_id, count(*)::integer as allocated
      from allocations
      group by lecturer_id
    ) allocation_counts on allocation_counts.lecturer_id = l.id
    order by l.lecturer_code asc
  `);

  return result.rows.map((row) => ({
    id: row.id,
    lecturerCode: row.lecturer_code,
    name: row.name,
    capacity: row.capacity,
    allocated: row.allocated,
  }));
}
