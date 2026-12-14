import type { Client } from 'pg';
import type { AllocationRow } from '../repositories/allocationRepository.js';
import { generateLetterPdf } from './letterPdfService.js';

export async function generateAssignmentLetter(
  allocationId: string,
  client?: Client,
): Promise<Buffer> {
  const db = client ?? (await import('../db/pool.js')).pool;
  const result = await db.query<AllocationRow>(
    `select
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
     where al.id = $1`,
    [allocationId],
  );
  const allocation = result.rows[0];
  if (!allocation) {
    throw new Error('Allocation not found');
  }
  return generateLetterPdf(allocation);
}