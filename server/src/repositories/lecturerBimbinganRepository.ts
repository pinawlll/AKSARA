import { pool } from '../db/pool.js';

export interface MyStudentBimbingan {
  readonly id: string; // allocationId
  readonly applicationId: string;
  readonly studentId: string;
  readonly studentIdentifier: string;
  readonly studentName: string;
  readonly title: string;
  readonly slotNo: number;
  readonly approvedAt: string;
}

export async function findLecturerIdByUserId(userId: string): Promise<string | null> {
  const result = await pool.query<{ lecturer_id: string }>(
    'select lecturer_id from lecturer_accounts where user_id = $1',
    [userId],
  );
  return result.rows[0]?.lecturer_id ?? null;
}

export async function findMyStudents(lecturerId: string): Promise<MyStudentBimbingan[]> {
  const result = await pool.query<MyStudentBimbingan>(
    `select
       al.id,
       al.application_id as "applicationId",
       al.student_id as "studentId",
       student.identifier as "studentIdentifier",
       student.name as "studentName",
       application.title,
       al.slot_no as "slotNo",
       al.approved_at as "approvedAt"
     from allocations al
     join applications application on application.id = al.application_id
     join users student on student.id = al.student_id
     where al.lecturer_id = $1
     order by al.approved_at desc`,
    [lecturerId],
  );

  return result.rows.map((row) => ({
    ...row,
    approvedAt: new Date(row.approvedAt).toISOString(),
  }));
}