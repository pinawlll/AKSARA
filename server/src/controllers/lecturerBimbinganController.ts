import type { Request, Response } from 'express';

import { getMyBimbinganStudents } from '../services/lecturerBimbinganService.js';

/** Asumsi: `authenticate` + `requireRole('LECTURER')` dipasang sebelum handler ini. */
export async function getMyStudentsController(request: Request, response: Response): Promise<void> {
  const actor = request.user;
  const students = await getMyBimbinganStudents(actor!.id);
  response.status(200).json({ data: students });
}
