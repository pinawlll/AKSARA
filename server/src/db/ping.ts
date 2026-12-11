import { Client } from 'pg';

import { env } from '../config/env.js';

interface DatabaseTarget {
  readonly label: string;
  readonly connectionString: string;
}

const targets: readonly DatabaseTarget[] = [
  { label: 'dev  (app runtime)', connectionString: env.DATABASE_URL },
  { label: 'dev  (migration)', connectionString: env.DATABASE_URL_MIGRATION },
  { label: 'test (app runtime)', connectionString: env.TEST_DATABASE_URL },
  { label: 'test (migration)', connectionString: env.TEST_DATABASE_URL_MIGRATION },
];

interface PingResult {
  currentUser: string;
  currentDatabase: string;
}

async function ping(target: DatabaseTarget): Promise<PingResult> {
  const client = new Client({
    connectionString: target.connectionString,
    connectionTimeoutMillis: 5000,
    statement_timeout: 5000,
  });

  await client.connect();
  try {
    const result = await client.query<PingResult>(
      'select current_user as "currentUser", current_database() as "currentDatabase"',
    );
    const row = result.rows[0];
    if (!row) {
      throw new Error('Query koneksi tidak mengembalikan baris.');
    }
    return row;
  } finally {
    await client.end();
  }
}

let failures = 0;

for (const target of targets) {
  try {
    const { currentUser, currentDatabase } = await ping(target);
    console.log(`OK   ${target.label}: user=${currentUser} db=${currentDatabase}`);
  } catch (error) {
    failures += 1;
    // Hanya kode/pesan singkat: connection string (berisi password) tidak dicetak.
    const code = error instanceof Error && 'code' in error ? String(error.code) : 'UNKNOWN';
    const message = error instanceof Error ? error.message : 'unknown error';
    console.error(`FAIL ${target.label}: ${code} ${message}`);
  }
}

if (failures > 0) {
  console.error(`\n${failures} dari ${targets.length} koneksi database gagal.`);
  process.exitCode = 1;
} else {
  console.log(`\nSemua ${targets.length} koneksi database terverifikasi.`);
}
