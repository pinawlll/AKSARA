import { ApiError } from '../errors/ApiError.js';
import {
  findLecturerIdByUserId,
  findMyStudents,
  type MyStudentBimbingan,
} from '../repositories/lecturerBimbinganRepository.js';

export async function getMyBimbinganStudents(userId: string): Promise<MyStudentBimbingan[]> {
  const lecturerId = await findLecturerIdByUserId(userId);
  if (!lecturerId) {
    throw new ApiError(404, 'NOT_FOUND', 'Akun dosen tidak terhubung dengan data dosen manapun.');
  }
  return findMyStudents(lecturerId);
}
