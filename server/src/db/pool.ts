import { Pool } from 'pg';

import { env } from '../config/env.js';

/**
 * Pool runtime. Pada NODE_ENV=test memakai database test terpisah agar seluruh
 * test API tidak menyentuh data development. Role runtime tidak memiliki DDL.
 */
const connectionString = env.NODE_ENV === 'test' ? env.TEST_DATABASE_URL : env.DATABASE_URL;

export const pool = new Pool({
  connectionString,
  max: 10,
  idleTimeoutMillis: 30_000,
  connectionTimeoutMillis: 5_000,
  statement_timeout: 10_000,
});

// Idle client yang terputus tidak boleh menjatuhkan proses; cukup dicatat.
pool.on('error', (error) => {
  console.error('[db] koneksi idle bermasalah:', error.message);
});

export async function closePool(): Promise<void> {
  await pool.end();
}
