import type { Request, Response } from 'express';

import { getLecturerProgressStats } from '../services/progressBabService.js';

/** Asumsi: `authenticate` + `requireRole('LECTURER')` dipasang sebelum handler ini. */
export async function getMyProgressBabController(request: Request, response: Response): Promise<void> {
  const stats = await getLecturerProgressStats(request.user!.id);
  response.status(200).json({ data: stats });
}
