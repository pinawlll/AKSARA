import { pool } from '../db/pool.js';
import type {
  LecturerListInput,
  LecturerListPage,
  LecturerQuota,
  LecturerQuotaSnapshot,
} from '../models/lecturer.js';

interface LecturerQuotaRow {
  id: string;
  lecturer_code: string;
  name: string;
  capacity: number;
  allocated: number;
  expertise: string[];
  bio: string | null;
}

function toLecturerQuota(row: LecturerQuotaRow): LecturerQuota {
  return {
    id: row.id,
    lecturerCode: row.lecturer_code,
    name: row.name,
    capacity: row.capacity,
    allocated: row.allocated,
    remaining: row.capacity - row.allocated,
    expertise: row.expertise,
    bio: row.bio,
  };
}

export async function findAllWithQuota(
  input: LecturerListInput & { viewerId?: string | null },
): Promise<LecturerListPage> {
  const { search, expertise, page = 1, limit = 20, viewerId = null } = input;

  const pageNum = Math.max(1, page);
  const limitNum = Math.min(Math.max(1, limit), 100);
  const offsetNum = (pageNum - 1) * limitNum;

  const conditions: string[] = [];
  const parameters: Array<unknown> = [];

  if (search && search.trim()) {
    const searchPattern = `%${search.trim().replace(/[\\%_]/g, '\\$&')}%`;
    parameters.push(searchPattern);
    const p = `$${parameters.length}`;
    conditions.push(
      `(l.lecturer_code ilike ${p} escape '\\' or l.name ilike ${p} escape '\\' or exists (select 1 from unnest(coalesce(p.expertise, '{}'::text[])) e where e ilike ${p} escape '\\'))`,
    );
  }

  if (expertise && expertise.trim()) {
    parameters.push(expertise.trim());
    const p = `$${parameters.length}`;
    conditions.push(
      `exists (select 1 from unnest(coalesce(p.expertise, '{}'::text[])) e where lower(e) = lower(${p}))`,
    );
  }

  if (viewerId) {
    parameters.push(viewerId);
    const p = `$${parameters.length}`;
    conditions.push(
      `exists (select 1 from lecturer_accounts la where la.lecturer_id = l.id and la.user_id = ${p})`,
    );
  }

  const whereClause = conditions.length > 0 ? `where ${conditions.join(' and ')}` : '';

  const countQuery = `
    select count(*)::integer as total
    from lecturers l
    left join lecturer_profiles p on p.lecturer_id = l.id
    ${whereClause}
  `;
  const countResult = await pool.query<{ total: number }>(countQuery, parameters);
  const total = countResult.rows[0]?.total ?? 0;

  const dataQuery = `
    select
      l.id,
      l.lecturer_code,
      l.name,
      coalesce(slot_counts.capacity, 0)::integer as capacity,
      coalesce(allocation_counts.allocated, 0)::integer as allocated,
      coalesce(p.expertise, '{}'::text[])::text[] as expertise,
      p.bio
    from lecturers l
    left join lecturer_profiles p on p.lecturer_id = l.id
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
    ${whereClause}
    order by l.lecturer_code asc
    limit $${parameters.length + 1} offset $${parameters.length + 2}
  `;
  const dataResult = await pool.query<LecturerQuotaRow>(dataQuery, [
    ...parameters,
    limitNum,
    offsetNum,
  ]);
  const data = dataResult.rows.map(toLecturerQuota);

  return {
    data,
    meta: {
      page: pageNum,
      limit: limitNum,
      total,
      totalPages: total === 0 ? 0 : Math.ceil(total / limitNum),
    },
  };
}

export async function findLecturerQuotaSnapshot(id: string): Promise<LecturerQuotaSnapshot | null> {
  const query = `
    select
      l.id,
      l.lecturer_code,
      l.name,
      coalesce(slot_counts.capacity, 0)::integer as capacity,
      coalesce(allocation_counts.allocated, 0)::integer as allocated,
      coalesce(p.expertise, '{}'::text[])::text[] as expertise,
      p.bio
    from lecturers l
    left join lecturer_profiles p on p.lecturer_id = l.id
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
    where l.id = $1
  `;
  const result = await pool.query<LecturerQuotaRow>(query, [id]);
  const row = result.rows[0];
  return row ? toLecturerQuota(row) : null;
}
