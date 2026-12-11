import type { Request, Response } from 'express';

import { getLecturerQuotas } from '../services/lecturerService.js';

export async function getLecturers(_request: Request, response: Response): Promise<void> {
  response.status(200).json({ data: await getLecturerQuotas() });
}
