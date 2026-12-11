import { Client } from 'pg';
import { expect } from 'vitest';

import { env } from '../../src/config/env.js';
import { migrate } from '../../src/db/migrate.js';

/**
 * Utilitas test integrasi terhadap PostgreSQL nyata.
 *
 * Test tidak memakai mock dan tidak me-reset database: setiap kasus berjalan di
 * dalam transaksi yang selalu di-rollback. Migration dijalankan lebih dulu pada
 * database test terpisah (TEST_DATABASE_URL*).
 */
export async function prepareTestDatabase(): Promise<void> {
  await migrate(env.TEST_DATABASE_URL_MIGRATION);
}

/** Koneksi memakai role runtime, sehingga sekaligus membuktikan grant DML. */
export async function createTestClient(): Promise<Client> {
  const client = new Client({
    connectionString: env.TEST_DATABASE_URL,
    connectionTimeoutMillis: 5000,
    statement_timeout: 10_000,
  });
  await client.connect();
  return client;
}

/** Menjalankan `fn` dalam transaksi dan selalu rollback, baik sukses maupun gagal. */
export async function withRollback<T>(client: Client, fn: () => Promise<T>): Promise<T> {
  await client.query('begin');
  try {
    return await fn();
  } finally {
    await client.query('rollback');
  }
}

/**
 * Membuktikan query ditolak database dengan SQLSTATE tertentu tanpa merusak
 * transaksi pemanggil (memakai savepoint). Wajib dipanggil di dalam transaksi.
 */
export async function expectSqlState(
  client: Client,
  sqlState: string,
  sql: string,
  values: unknown[] = [],
): Promise<void> {
  await client.query('savepoint expect_sql_state');
  let caught: unknown;
  try {
    await client.query(sql, values);
  } catch (error) {
    caught = error;
  }
  await client.query('rollback to savepoint expect_sql_state');

  const code =
    typeof caught === 'object' && caught !== null && 'code' in caught
      ? (caught as { code?: string }).code
      : undefined;
  expect(code, `SQLSTATE yang diharapkan ${sqlState} untuk query: ${sql}`).toBe(sqlState);
}
