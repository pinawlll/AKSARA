import type { Request, Response } from 'express';
import { getApplicationStats } from '../services/applicationStatsService.js';

export async function getApplicationStatsController(_request: Request, response: Response): Promise<void> {
  const stats = await getApplicationStats();
  response.status(200).json({ data: stats });
}