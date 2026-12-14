import { pool } from '../db/pool.js';
import { ApiError } from '../errors/ApiError.js';
import { findLecturerIdByUserId } from '../repositories/lecturerBimbinganRepository.js';

export type BabStage = 'BAB_1' | 'BAB_2' | 'BAB_3' | 'BAB_4' | 'BAB_5' | 'SEMPRO' | 'SIDANG';

export interface ProgressBabStats {
  readonly total: number;
  readonly byStage: Record<BabStage, number>;
}

const STAGES: readonly BabStage[] = ['BAB_1', 'BAB_2', 'BAB_3', 'BAB_4', 'BAB_5', 'SEMPRO', 'SIDANG'];

/** Hitung logbook per tahap untuk dosen. Stage tanpa logbook = 0. */
export async function getLecturerProgressStats(lecturerUserId: string): Promise<ProgressBabStats> {
  const lecturerId = await findLecturerIdByUserId(lecturerUserId);
  if (!lecturerId) {
    throw new ApiError(404, 'NOT_FOUND', 'Akun dosen tidak terhubung dengan data dosen.');
  }

  const result = await pool.query<{ progress_stage: BabStage; count: number }>(
    `select progress_stage, count(*)::integer as count
       from bimbingan_logbooks
      where lecturer_id = $1
      group by progress_stage`,
    [lecturerId],
  );

  const byStage = Object.fromEntries(STAGES.map((s) => [s, 0])) as Record<BabStage, number>;
  let total = 0;
  for (const row of result.rows) {
    if (row.progress_stage in byStage) {
      byStage[row.progress_stage] = row.count;
      total += row.count;
    }
  }
  return { total, byStage };
}
