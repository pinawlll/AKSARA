import type { LecturerQuota } from '../models/lecturer.js';
import { findAllWithQuota } from '../repositories/lecturerRepository.js';

/** Menghitung sisa dari hasil baca database; database tetap sumber kebenaran. */
export async function getLecturerQuotas(): Promise<LecturerQuota[]> {
  const lecturers = await findAllWithQuota();

  return lecturers.map((lecturer) => ({
    ...lecturer,
    remaining: lecturer.capacity - lecturer.allocated,
  }));
}
