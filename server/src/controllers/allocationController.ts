import type { Request, Response } from 'express';
import { z } from 'zod';

import { pool } from '../db/pool.js';
import { ApiError } from '../errors/ApiError.js';
import { getAllocations } from '../services/allocationService.js';

const querySchema = z
  .object({
    page: z.coerce.number().int().min(1).default(1),
    limit: z.coerce.number().int().min(1).max(100).default(20),
  })
  .strict();

export async function getAllocationList(request: Request, response: Response): Promise<void> {
  const parsed = querySchema.safeParse(request.query);
  if (!parsed.success) {
    throw new ApiError(400, 'VALIDATION_ERROR', 'Pagination alokasi tidak valid.');
  }
  const page = await getAllocations(parsed.data);
  response.status(200).json({ data: page.data, meta: page.meta });
}

export interface BimbinganMonitoringItem {
  readonly allocationId: string;
  readonly studentIdentifier: string;
  readonly studentName: string;
  readonly lecturerCode: string;
  readonly lecturerName: string;
  readonly title: string;
  readonly slotNo: number;
  readonly logbookTotal: number;
  readonly logbookApproved: number;
  readonly latestStage: string | null;
  readonly semproStatus: string;
  readonly sidangStatus: string;
}

export async function getBimbinganMonitoring(_request: Request, response: Response): Promise<void> {
  const result = await pool.query<BimbinganMonitoringItem>(
    `select
       al.id as "allocationId",
       student.identifier as "studentIdentifier",
       student.name as "studentName",
       lecturer.lecturer_code as "lecturerCode",
       lecturer.name as "lecturerName",
       application.title,
       al.slot_no as "slotNo",
       coalesce(lb.total_count, 0)::integer as "logbookTotal",
       coalesce(lb.approved_count, 0)::integer as "logbookApproved",
       lb.latest_stage as "latestStage",
       coalesce(ss.sempro_status, 'PENDING') as "semproStatus",
       coalesce(ss.sidang_status, 'PENDING') as "sidangStatus"
     from allocations al
     join applications application on application.id = al.application_id
     join users student on student.id = al.student_id
     join lecturers lecturer on lecturer.id = al.lecturer_id
     left join (
       select
         allocation_id,
         count(*)::integer as total_count,
         count(*) filter (where status = 'APPROVED')::integer as approved_count,
         (array_agg(progress_stage order by bimbingan_date desc, created_at desc))[1] as latest_stage
       from bimbingan_logbooks
       group by allocation_id
     ) lb on lb.allocation_id = al.id
     left join sempro_sidang_verification ss on ss.allocation_id = al.id
     order by al.approved_at desc, al.id asc`,
  );
  response.status(200).json({ data: result.rows });
}
