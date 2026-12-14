import { pool } from '../db/pool.js';
import type { AllocationListItem, AllocationListPage } from '../models/allocation.js';

export interface AllocationRow extends Omit<AllocationListItem, 'approvedAt'> {
  approvedAt: Date;
}

export interface AllocationListFilters {
  readonly page: number;
  readonly limit: number;
}

const ALLOCATION_ROWS_QUERY = `
  select
    al.id,
    al.application_id as "applicationId",
    al.student_id as "studentId",
    student.identifier as "studentIdentifier",
    student.name as "studentName",
    al.lecturer_id as "lecturerId",
    lecturer.lecturer_code as "lecturerCode",
    lecturer.name as "lecturerName",
    application.title,
    al.slot_no as "slotNo",
    al.approved_by as "approvedBy",
    approver.name as "approverName",
    al.approved_at as "approvedAt"
  from allocations al
  join applications application on application.id = al.application_id
  join users student on student.id = al.student_id
  join lecturers lecturer on lecturer.id = al.lecturer_id
  join users approver on approver.id = al.approved_by
`;

export async function listAllocations(filters: AllocationListFilters): Promise<AllocationListPage> {
  const countResult = await pool.query<{ total: number }>(
    `select count(*)::integer as total from allocations`,
  );
  const total = countResult.rows[0]?.total ?? 0;
  const result = await pool.query<AllocationRow>(
    `select * from (${ALLOCATION_ROWS_QUERY}) allocation_rows
     order by allocation_rows."approvedAt" desc, allocation_rows.id asc
     limit $1 offset $2`,
    [filters.limit, (filters.page - 1) * filters.limit],
  );
  return {
    data: result.rows.map((row) => ({ ...row, approvedAt: row.approvedAt.toISOString() })),
    meta: {
      page: filters.page,
      limit: filters.limit,
      total,
      totalPages: Math.ceil(total / filters.limit),
    },
  };
}

export async function findAllocationById(allocationId: string): Promise<AllocationRow | null> {
  const result = await pool.query<AllocationRow>(
    `select * from (${ALLOCATION_ROWS_QUERY}) allocation_rows where allocation_rows.id = $1`,
    [allocationId],
  );
  return result.rows[0] ?? null;
}
