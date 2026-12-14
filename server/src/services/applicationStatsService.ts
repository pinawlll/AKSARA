import { pool } from '../db/pool.js';

export interface ApplicationStats {
  readonly total: number;
  readonly byStatus: Readonly<Record<'PENDING' | 'APPROVED' | 'REJECTED' | 'REVISION', number>>;
  readonly allocationCount: number;
  readonly pendingRevisionCount: number;
  readonly studentCount: number;
  readonly lecturerCount: number;
}

export async function getApplicationStats(): Promise<ApplicationStats> {
  const result = await pool.query<{
    total: number;
    by_status_pending: number;
    by_status_approved: number;
    by_status_rejected: number;
    by_status_revision: number;
    allocations: number;
    pending_revisions: number;
    student_count: number;
    lecturer_count: number;
  }>(
    `select
      (select count(*)::integer from applications) as total,
      (select count(*)::integer
         from applications a
        where a.decision = 'OPEN'
          and not exists (select 1 from allocations al where al.application_id = a.id)
          and not exists (
            select 1 from revision_requests rr where rr.application_id = a.id and rr.status = 'PENDING'
          )) as by_status_pending,
      (select count(*)::integer
         from applications a
        where a.decision = 'OPEN'
          and exists (select 1 from allocations al where al.application_id = a.id)) as by_status_approved,
      (select count(*)::integer from applications where decision = 'REJECTED') as by_status_rejected,
      (select count(*)::integer
         from applications a
        where a.decision = 'OPEN'
          and not exists (select 1 from allocations al where al.application_id = a.id)
          and exists (
            select 1 from revision_requests rr where rr.application_id = a.id and rr.status = 'PENDING'
          )) as by_status_revision,
      (select count(*)::integer from allocations) as allocations,
      (select count(*)::integer from revision_requests where status = 'PENDING') as pending_revisions,
      (select count(distinct student_id)::integer from applications) as student_count,
      (select count(distinct lecturer_id)::integer from applications) as lecturer_count`,
  );
  const row = result.rows[0];
  if (!row) {
    throw new Error('Stats query failed');
  }
  return {
    total: row.total,
    byStatus: {
      PENDING: row.by_status_pending,
      APPROVED: row.by_status_approved,
      REJECTED: row.by_status_rejected,
      REVISION: row.by_status_revision,
    },
    allocationCount: row.allocations,
    pendingRevisionCount: row.pending_revisions,
    studentCount: row.student_count,
    lecturerCount: row.lecturer_count,
  };
}