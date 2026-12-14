import type { PoolClient } from 'pg';

import { pool } from '../db/pool.js';
import type {
  ApplicationListItem,
  ApplicationListPage,
  ApplicationStatus,
  ApprovedApplication,
  RejectedApplication,
  SubmittedApplication,
} from '../models/application.js';

interface SubmittedApplicationRow {
  id: string;
  student_id: string;
  lecturer_id: string;
  title: string;
  proposal_summary: string;
  created_at: Date;
}

export interface SubmitApplicationInput {
  readonly studentId: string;
  readonly lecturerId: string;
  readonly title: string;
  readonly proposalSummary: string;
}

export async function insertOpenApplication(
  input: SubmitApplicationInput,
  client?: PoolClient,
): Promise<SubmittedApplication | null> {
  const db = client ?? pool;
  // Pengajuan baru hanya dapat dibuat pada periode AKTIF (FR-23/keputusan T37).
  // Subquery pada INSERT memvalidasi dan mengaitkan periode dalam satu
  // statement sehingga tidak ada celah antara cek dan penulisan.
  const result = await db.query<SubmittedApplicationRow>(
    `insert into applications (student_id, lecturer_id, title, proposal_summary, period_id)
     select $1, $2, $3, $4, p.id
       from academic_periods p
      where p.status = 'ACTIVE'
     returning id, student_id, lecturer_id, title, proposal_summary, created_at`,
    [input.studentId, input.lecturerId, input.title, input.proposalSummary],
  );
  const row = result.rows[0];
  if (!row) {
    return null;
  }

  return {
    id: row.id,
    studentId: row.student_id,
    lecturerId: row.lecturer_id,
    title: row.title,
    proposalSummary: row.proposal_summary,
    status: 'PENDING',
    createdAt: row.created_at.toISOString(),
  };
}

export interface ApplicationListFilters {
  readonly studentId?: string | undefined;
  readonly lecturerId?: string | undefined;
  readonly status?: ApplicationStatus | undefined;
  readonly search?: string | undefined;
  readonly page: number;
  readonly limit: number;
}

interface ApplicationListRow {
  id: string;
  studentId: string;
  studentIdentifier: string;
  studentName: string;
  lecturerId: string;
  lecturerCode: string;
  lecturerName: string;
  title: string;
  proposalSummary: string;
  status: ApplicationStatus;
  rejectionReason: string | null;
  rejectedAt: Date | null;
  createdAt: Date;
}

const APPLICATION_ROWS_QUERY = `
  select
    a.id,
    a.student_id as "studentId",
    u.identifier as "studentIdentifier",
    u.name as "studentName",
    a.lecturer_id as "lecturerId",
    l.lecturer_code as "lecturerCode",
    l.name as "lecturerName",
    a.title,
    a.proposal_summary as "proposalSummary",
    case
      when a.decision = 'REJECTED' then 'REJECTED'
      when al.id is not null then 'APPROVED'
      when exists (
        select 1 from revision_requests rr
        where rr.application_id = a.id and rr.status = 'PENDING'
      ) then 'REVISION'
      else 'PENDING'
    end as status,
    a.rejection_reason as "rejectionReason",
    a.rejected_at as "rejectedAt",
    a.created_at as "createdAt"
  from applications a
  join users u on u.id = a.student_id
  join lecturers l on l.id = a.lecturer_id
  left join allocations al on al.application_id = a.id
`;

function toApplicationListItem(row: ApplicationListRow): ApplicationListItem {
  return {
    ...row,
    rejectedAt: row.rejectedAt?.toISOString() ?? null,
    createdAt: row.createdAt.toISOString(),
  };
}

export async function listApplications(
  filters: ApplicationListFilters,
): Promise<ApplicationListPage> {
  const conditions: string[] = [];
  const parameters: Array<string> = [];

  if (filters.studentId !== undefined) {
    parameters.push(filters.studentId);
    conditions.push(`application_rows."studentId" = $${parameters.length}`);
  }
  if (filters.lecturerId !== undefined) {
    parameters.push(filters.lecturerId);
    conditions.push(`application_rows."lecturerId" = $${parameters.length}`);
  }
  if (filters.status !== undefined) {
    parameters.push(filters.status);
    conditions.push(`application_rows.status = $${parameters.length}`);
  }
  if (filters.search !== undefined && filters.search.trim() !== '') {
    parameters.push(`%${filters.search.trim()}%`);
    conditions.push(
      `(application_rows.title ILIKE $${parameters.length} OR application_rows."studentName" ILIKE $${parameters.length})`,
    );
  }

  const whereClause = conditions.length > 0 ? `where ${conditions.join(' and ')}` : '';
  const count = await pool.query<{ total: number }>(
    `select count(*)::integer as total
     from (${APPLICATION_ROWS_QUERY}) application_rows
     ${whereClause}`,
    parameters,
  );
  const total = count.rows[0]?.total ?? 0;
  const limitParameter = parameters.length + 1;
  const offsetParameter = parameters.length + 2;
  const rows = await pool.query<ApplicationListRow>(
    `select * from (${APPLICATION_ROWS_QUERY}) application_rows
     ${whereClause}
     order by application_rows."createdAt" desc, application_rows.id asc
     limit $${limitParameter} offset $${offsetParameter}`,
    [...parameters, filters.limit, (filters.page - 1) * filters.limit],
  );

  return {
    data: rows.rows.map(toApplicationListItem),
    meta: {
      page: filters.page,
      limit: filters.limit,
      total,
      totalPages: Math.ceil(total / filters.limit),
    },
  };
}

export async function findApplicationById(
  applicationId: string,
): Promise<ApplicationListItem | null> {
  const result = await pool.query<ApplicationListRow>(
    `select * from (${APPLICATION_ROWS_QUERY}) application_rows
     where application_rows.id = $1`,
    [applicationId],
  );
  const row = result.rows[0];
  return row ? toApplicationListItem(row) : null;
}

export interface LockedApplicationForApproval {
  readonly decision: 'OPEN' | 'REJECTED';
  readonly studentId: string;
  readonly lecturerId: string;
  readonly hasAllocation: boolean;
}

/** Lock order: application first; the service locks lecturer second. */
export async function lockApplicationForApproval(
  client: PoolClient,
  applicationId: string,
): Promise<LockedApplicationForApproval | null> {
  const result = await client.query<{
    decision: 'OPEN' | 'REJECTED';
    student_id: string;
    lecturer_id: string;
  }>('select decision, student_id, lecturer_id from applications where id = $1 for update', [
    applicationId,
  ]);
  const row = result.rows[0];
  if (!row) return null;

  // Read allocations in a fresh READ COMMITTED statement after acquiring the application lock.
  const allocations = await client.query<{ has_allocation: boolean }>(
    'select exists(select 1 from allocations where application_id = $1) as has_allocation',
    [applicationId],
  );
  return {
    decision: row.decision,
    studentId: row.student_id,
    lecturerId: row.lecturer_id,
    hasAllocation: allocations.rows[0]?.has_allocation ?? false,
  };
}

export async function findFirstFreeLecturerSlot(
  client: PoolClient,
  lecturerId: string,
): Promise<number | null> {
  const result = await client.query<{ slot_no: number }>(
    `select s.slot_no
     from lecturer_slots s
     where s.lecturer_id = $1
       and not exists (
         select 1 from allocations a
         where a.lecturer_id = s.lecturer_id and a.slot_no = s.slot_no
       )
     order by s.slot_no asc
     limit 1`,
    [lecturerId],
  );
  return result.rows[0]?.slot_no ?? null;
}

export async function insertAllocation(
  client: PoolClient,
  applicationId: string,
  studentId: string,
  lecturerId: string,
  slotNo: number,
  approvedBy: string,
): Promise<ApprovedApplication> {
  const result = await client.query<{ id: string; approved_by: string; approved_at: Date }>(
    `insert into allocations
       (application_id, student_id, lecturer_id, slot_no, application_decision, approved_by)
     values ($1, $2, $3, $4, 'OPEN', $5)
     returning application_id as id, approved_by, approved_at`,
    [applicationId, studentId, lecturerId, slotNo, approvedBy],
  );
  const row = result.rows[0];
  if (!row) throw new Error('Allocation insert did not return a row.');
  return {
    id: row.id,
    status: 'APPROVED',
    approvedBy: row.approved_by,
    approvedAt: row.approved_at.toISOString(),
  };
}

export interface LockedApplicationForRejection {
  readonly decision: 'OPEN' | 'REJECTED';
  readonly hasAllocation: boolean;
}

export async function lockApplicationForRejection(
  client: PoolClient,
  applicationId: string,
): Promise<LockedApplicationForRejection | null> {
  const result = await client.query<{ decision: 'OPEN' | 'REJECTED' }>(
    'select decision from applications where id = $1 for update',
    [applicationId],
  );
  const row = result.rows[0];
  if (!row) {
    return null;
  }

  // Under READ COMMITTED, use a fresh statement after obtaining the row lock;
  // an approve holding the same lock may have committed an allocation meanwhile.
  const allocations = await client.query<{ has_allocation: boolean }>(
    'select exists(select 1 from allocations where application_id = $1) as has_allocation',
    [applicationId],
  );
  return {
    decision: row.decision,
    hasAllocation: allocations.rows[0]?.has_allocation ?? false,
  };
}

export async function markApplicationRejected(
  client: PoolClient,
  applicationId: string,
  rejectedBy: string,
  reason: string,
): Promise<RejectedApplication> {
  const result = await client.query<{
    id: string;
    rejected_by: string;
    rejection_reason: string;
    rejected_at: Date;
  }>(
    `update applications
     set decision = 'REJECTED', rejected_by = $2, rejected_at = now(), rejection_reason = $3
     where id = $1 and decision = 'OPEN'
     returning id, rejected_by, rejected_at, rejection_reason`,
    [applicationId, rejectedBy, reason],
  );
  const row = result.rows[0];
  if (!row) {
    throw new Error('Pending application was not updated during rejection.');
  }

  return {
    id: row.id,
    status: 'REJECTED',
    rejectionReason: row.rejection_reason,
    rejectedBy: row.rejected_by,
    rejectedAt: row.rejected_at.toISOString(),
  };
}
