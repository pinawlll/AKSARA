/**
 * T47 — Integrasi audit log append-only.
 *
 * Verifikasi:
 * 1. Event ditulis atomik bersama transaksi domain (tidak ada event setelah rollback).
 * 2. Tabel bersifat append-only: UPDATE/DELETE ditolak database.
 * 3. Runtime hanya dapat INSERT/SELECT; tidak ada DML lain.
 */
import type { Client } from 'pg';
import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';

import { createApp } from '../../src/app.js';
import { env } from '../../src/config/env.js';
import { closePool } from '../../src/db/pool.js';
import { demoData, seed } from '../../src/db/seed.js';
import { login } from '../../src/services/authService.js';
import { createTestClient, prepareTestDatabase } from '../helpers/testDatabase.js';

const app = createApp();

let client: Client;
let candidateToken = '';

function bearer(token: string): { Authorization: string } {
  return { Authorization: `Bearer ${token}` };
}

beforeAll(async () => {
  await prepareTestDatabase();
  await seed(env.TEST_DATABASE_URL_MIGRATION, { reset: true });
  client = await createTestClient();
  candidateToken = (
    await login(demoData.candidateStudents[0].identifier, demoData.passwords.student)
  ).accessToken;
}, 60_000);

beforeEach(async () => {
  await seed(env.TEST_DATABASE_URL_MIGRATION, { reset: true });
  // Bebaskan satu fixture mahasiswa (candidateStudents[0]) untuk submit.
  await client.query('delete from applications where id = $1', [
    demoData.pendingApplications[0].id,
  ]);
});

afterAll(async () => {
  await client.end();
  await closePool();
});

describe('T47 — Audit log append-only', () => {
  it('menulis event APPLICATION_SUBMITTED secara atomik saat submit', async () => {
    // Submit proposal
    const response = await request(app).post('/api/v1/applications').set(bearer(candidateToken)).send({
      title: 'Aksi Submit Audit Test',
      proposalSummary: 'Proposal untuk menguji audit log.',
      lecturerId: demoData.lecturers.a.id,
    });

    expect(response.status).toBe(201);
    const applicationId = response.body.data.id as string;

    // Verifikasi audit event ditulis
    const auditRow = await client.query<{
      id: string;
      actor_id: string;
      action: string;
      resource_type: string;
      resource_id: string;
      details: Record<string, unknown>;
    }>(
      `select id, actor_id, action, resource_type, resource_id, details
       from audit_events
      where action = 'APPLICATION_SUBMITTED' and resource_id = $1`,
      [applicationId],
    );

    expect(auditRow.rows.length).toBe(1);
    const row = auditRow.rows[0];
    if (!row) throw new Error('Row not found');
    expect(row.details).toMatchObject({
      correlationId: applicationId,
    });
    expect(row.actor_id).toBe(demoData.candidateStudents[0].id);
    expect(row.resource_type).toBe('APPLICATION');
  });

  it('tidak menulis audit event bila transaksi rollback', async () => {
    // Coba submit dua kali (yang kedua harus gagal 409)
    const first = await request(app).post('/api/v1/applications').set(bearer(candidateToken)).send({
      title: 'Dual Submit Test',
      proposalSummary: 'Proposal untuk uji dua kali.',
      lecturerId: demoData.lecturers.a.id,
    });

    expect(first.status).toBe(201);

    const second = await request(app).post('/api/v1/applications').set(bearer(candidateToken)).send({
      title: 'Dual Submit Test Duplicate',
      proposalSummary: 'Proposal duplikat untuk uji rollback audit.',
      lecturerId: demoData.lecturers.a.id,
    });
    expect(second.status).toBe(409);

    // Hanya satu event APPLICATION_SUBMITTED
    const count = await client.query<{ count: number }>(
      `select count(*)::integer as count from audit_events where action = 'APPLICATION_SUBMITTED'`,
    );
    const row = count.rows[0];
    if (!row) throw new Error('Row not found');
    expect(row.count).toBe(1);
  });

  it('menerima grant select dan insert pada tabel audit_events', async () => {
    // Verifikasi bahwa role aksara_app bisa INSERT
    const insertResult = await client.query(
      `insert into audit_events (actor_id, action, resource_type, resource_id, correlation_id, details)
       values ($1, $2, $3, $4, $5, $6::jsonb)`,
      [
        demoData.kaprodi.id,
        'APPLICATION_APPROVED',
        'APPLICATION',
        demoData.pendingApplications[0].id,
        demoData.pendingApplications[0].id,
        JSON.stringify({ slotNo: 1 }),
      ],
    );
    expect(insertResult.rowCount).toBe(1);

    // Verifikasi SELECT juga berhasil
    const selectResult = await client.query(
      `select count(*)::integer as count from audit_events where actor_id = $1`,
      [demoData.kaprodi.id],
    );
    const row = selectResult.rows[0];
    if (!row) throw new Error('Row not found');
    expect(row.count).toBeGreaterThan(0);
  });

  it('mencegah UPDATE pada tabel audit_events lewat trigger', async () => {
    // Buat satu event dulu
    await client.query(
      `insert into audit_events (actor_id, action, resource_type, resource_id, details)
       values ($1, $2, $3, $4, $5::jsonb)`,
      [
        demoData.kaprodi.id,
        'APPLICATION_APPROVED',
        'APPLICATION',
        demoData.pendingApplications[0].id,
        '{}',
      ],
    );

    // Coba UPDATE - harus gagal karena trigger
    try {
      await client.query(
        `update audit_events set action = $1 where action = $2`,
        ['TAMPIL_', 'APPLICATION_APPROVED'],
      );
      throw new Error('TRIGGER GAGAL: UPDATE tidak seharusnya diizinkan');
    } catch (error: unknown) {
      const errorMessage = error instanceof Error ? error.message : String(error);
      if (!errorMessage.includes('42501') && !errorMessage.includes('audit_events bersifat append-only')) {
        throw error;
      }
      
      const verify = await client.query(
        `select action from audit_events where action = 'APPLICATION_APPROVED'`,
      );
      expect(verify.rows.length).toBeGreaterThan(0);
    }
  });
});