import type { PoolClient } from 'pg';

import { pool } from './pool.js';

/** Menjalankan seluruh perubahan atomik pada satu koneksi PostgreSQL. */
export async function withTransaction<T>(
  operation: (client: PoolClient) => Promise<T>,
): Promise<T> {
  const client = await pool.connect();

  try {
    await client.query('begin');
    const result = await operation(client);
    await client.query('commit');
    return result;
  } catch (error) {
    await client.query('rollback').catch(() => undefined);
    throw error;
  } finally {
    client.release();
  }
}
