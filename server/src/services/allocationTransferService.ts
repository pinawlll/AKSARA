import { withTransaction } from '../db/transaction.js';
import { ApiError } from '../errors/ApiError.js';
import { insertNotification } from '../repositories/notificationRepository.js';
import { logAuditEvent } from './auditService.js';

export interface AllocationTransferResult {
  readonly allocationId: string;
  readonly oldLecturerId: string;
  readonly newLecturerId: string;
}

interface CurrentAllocationRow {
  id: string;
  lecturer_id: string;
  student_id: string;
}

interface ApplicationRow {
  student_id: string;
  title: string;
}

interface AvailableSlotRow {
  slot_no: number;
}

/**
 * Transfer dosen pembimbing secara atomik.
 * - Kunci alokasi lama, lepas slot lama.
 * - Cari slot kosong dosen baru, buat alokasi baru.
 * - Catat audit log + notifikasi.
 */
export async function transferAllocations(
  actorId: string,
  applicationId: string,
  newLecturerId: string,
): Promise<AllocationTransferResult> {
  return withTransaction(async (client) => {
    // 1. Kunci alokasi untuk application_id dengan student info
    const currentAlloc = await client.query<CurrentAllocationRow>(
      `select a.id, a.lecturer_id, a.student_id
         from allocations a
        where a.application_id = $1
        for update`,
      [applicationId],
    );

    if (currentAlloc.rows.length === 0) {
      throw new ApiError(404, 'NOT_FOUND', 'Pengajuan atau alokasi pembimbing tidak ditemukan.');
    }

    const alloc = currentAlloc.rows[0];
    if (!alloc) {
      throw new ApiError(404, 'NOT_FOUND', 'Pengajuan atau alokasi pembimbing tidak ditemukan.');
    }
    const currentLecturerId = alloc.lecturer_id;

    if (currentLecturerId === newLecturerId) {
      throw new ApiError(400, 'VALIDATION_ERROR', 'Dosen pembimbing baru sama dengan dosen saat ini.');
    }

    // 2. Validasi dosen baru ada
    const newLecturerRow = await client.query<{ name: string }>(
      'select name from lecturers where id = $1',
      [newLecturerId],
    );
    if (newLecturerRow.rows.length === 0) {
      throw new ApiError(404, 'NOT_FOUND', 'Dosen pembimbing baru tidak ditemukan.');
    }
    const newLecturerName = newLecturerRow.rows[0]!.name;

    // 3. Cari slot kosong pada dosen baru (dengan lock)
    const newSlotRow = await client.query<AvailableSlotRow>(
      `select s.slot_no
         from lecturer_slots s
        where s.lecturer_id = $1
          and not exists (
            select 1 from allocations a where a.lecturer_id = s.lecturer_id and a.slot_no = s.slot_no
          )
        order by s.slot_no asc
        limit 1
        for update of s skip locked`,
      [newLecturerId],
    );
    if (newSlotRow.rows.length === 0) {
      throw new ApiError(400, 'CAPACITY_EXCEEDED', 'Dosen pembimbing baru sudah penuh (tidak ada slot kosong).');
    }
    const newSlotNo = newSlotRow.rows[0]!.slot_no;

    // 4. Hapus alokasi lama
    await client.query('delete from allocations where id = $1', [alloc.id]);

    // 5. Buat alokasi baru — perbarui aplikasi lebih dulu agar FK konsistensi
    // (application_id, student_id, lecturer_id, decision) terpenuhi.
    const appRow = await client.query<ApplicationRow>(
      `select student_id, title from applications where id = $1`,
      [applicationId],
    );
    const studentId = appRow.rows[0]!.student_id;
    const appTitle = appRow.rows[0]!.title;

    await client.query(
      'update applications set lecturer_id = $2 where id = $1',
      [applicationId, newLecturerId],
    );

    const newAllocResult = await client.query<{ id: string }>(
      `insert into allocations (application_id, student_id, lecturer_id, slot_no, approved_by)
       values ($1, $2, $3, $4, $5)
       returning id`,
      [applicationId, studentId, newLecturerId, newSlotNo, actorId],
    );
    const newAllocId = newAllocResult.rows[0]!.id;

    // 6. Audit log
    await logAuditEvent(client, {
      actorId,
      action: 'ALLOCATION_TRANSFERRED',
      resourceType: 'ALLOCATION',
      resourceId: newAllocId,
      correlationId: applicationId,
      details: {
        oldLecturerId: currentLecturerId,
        newLecturerId,
      },
    });

    // 7. Notifikasi ke mahasiswa
    await insertNotification(client, {
      userId: studentId,
      type: 'APPLICATION_APPROVED',
      title: 'Pengalihan Dosen Pembimbing',
      message: `Dosen pembimbing Anda untuk "${appTitle}" telah dialihkan ke ${newLecturerName}.`,
      referenceId: applicationId,
    });

    return {
      allocationId: newAllocId,
      oldLecturerId: currentLecturerId,
      newLecturerId,
    };
  });
}