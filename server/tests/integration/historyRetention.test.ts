import { randomUUID } from 'node:crypto';

import type { Client } from 'pg';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { env } from '../../src/config/env.js';
import { prepareTestDatabase, expectSqlState, withRollback } from '../helpers/testDatabase.js';

let client: Client;

function uniqueValue(prefix: string): string {
  return `${prefix}-${randomUUID()}`;
}

async function insertUser(role: 'STUDENT' | 'KAPRODI'): Promise<string> {
  const result = await client.query<{ id: string }>(
    `insert into users (identifier, name, password_hash, role)
     values ($1, 'Retention test', '$2b$12$fixture-hash', $2) returning id`,
    [uniqueValue(role), role],
  );
  return result.rows[0]!.id;
}

async function insertLecturer(): Promise<string> {
  const result = await client.query<{ id: string }>(
    `insert into lecturers (lecturer_code, name) values ($1, 'Retention Lecturer') returning id`,
    [uniqueValue('RET')],
  );
  return result.rows[0]!.id;
}

beforeAll(async () => {
  await prepareTestDatabase();
  client = new (await import('pg')).Client({ connectionString: env.TEST_DATABASE_URL_MIGRATION });
  await client.connect();
}, 60_000);

afterAll(async () => {
  await client?.end();
});

describe('migration 0018: riwayat tidak terhapus cascade', () => {
  it('menolak penghapusan pengguna yang memiliki audit dan notifikasi', async () => {
    await withRollback(client, async () => {
      const userId = await insertUser('KAPRODI');
      await client.query(
        `insert into audit_events (actor_id, action, resource_type, resource_id)
         values ($1, 'APPLICATION_SUBMITTED', 'APPLICATION', $2)`,
        [userId, randomUUID()],
      );
      await client.query(
        `insert into notifications (user_id, type, title, message)
         values ($1, 'ADVISORY', 'Pemberitahuan', 'Catatan retensi untuk pengujian.')`,
        [userId],
      );

      await expectSqlState(client, '23503', `delete from users where id = $1`, [userId]);

      const counts = await client.query<{ users: number; audits: number; notices: number }>(
        `select
           (select count(*)::int from users where id = $1) as users,
           (select count(*)::int from audit_events where actor_id = $1) as audits,
           (select count(*)::int from notifications where user_id = $1) as notices`,
        [userId],
      );
      expect(counts.rows[0]).toEqual({ users: 1, audits: 1, notices: 1 });
    });
  });

  it('menolak penghapusan pengajuan yang memiliki event dan permintaan revisi', async () => {
    await withRollback(client, async () => {
      const studentId = await insertUser('STUDENT');
      const kaprodiId = await insertUser('KAPRODI');
      const lecturerId = await insertLecturer();
      const application = await client.query<{ id: string }>(
        `insert into applications (student_id, lecturer_id, title, proposal_summary)
         values ($1, $2, 'Pengajuan retensi', 'Ringkasan pengajuan retensi cukup panjang.') returning id`,
        [studentId, lecturerId],
      );
      const applicationId = application.rows[0]!.id;
      await client.query(
        `insert into application_events (application_id, actor_id, event_type)
         values ($1, $2, 'REVISION_REQUESTED')`,
        [applicationId, kaprodiId],
      );
      await client.query(
        `insert into revision_requests (application_id, requested_by, reason)
         values ($1, $2, 'Mohon perbaiki metodologi.')`,
        [applicationId, kaprodiId],
      );

      await expectSqlState(client, '23503', `delete from applications where id = $1`, [applicationId]);
      const history = await client.query<{ events: number; requests: number }>(
        `select
           (select count(*)::int from application_events where application_id = $1) as events,
           (select count(*)::int from revision_requests where application_id = $1) as requests`,
        [applicationId],
      );
      expect(history.rows[0]).toEqual({ events: 1, requests: 1 });
    });
  });

  it('menolak penghapusan alokasi yang memiliki logbook dan readiness', async () => {
    await withRollback(client, async () => {
      const studentId = await insertUser('STUDENT');
      const kaprodiId = await insertUser('KAPRODI');
      const lecturerId = await insertLecturer();
      await client.query(`insert into lecturer_slots (lecturer_id, slot_no) values ($1, 1)`, [
        lecturerId,
      ]);
      const application = await client.query<{ id: string }>(
        `insert into applications (student_id, lecturer_id, title, proposal_summary)
         values ($1, $2, 'Pengajuan alokasi retensi', 'Ringkasan alokasi retensi cukup panjang.') returning id`,
        [studentId, lecturerId],
      );
      const allocation = await client.query<{ id: string }>(
        `insert into allocations (application_id, student_id, lecturer_id, slot_no, approved_by)
         values ($1, $2, $3, 1, $4) returning id`,
        [application.rows[0]!.id, studentId, lecturerId, kaprodiId],
      );
      const allocationId = allocation.rows[0]!.id;
      await client.query(
        `insert into bimbingan_logbooks (allocation_id, student_id, lecturer_id, topic)
         values ($1, $2, $3, 'Topik pengujian retensi')`,
        [allocationId, studentId, lecturerId],
      );
      await client.query(
        `insert into sempro_sidang_verification (allocation_id, student_id, lecturer_id)
         values ($1, $2, $3)`,
        [allocationId, studentId, lecturerId],
      );

      await expectSqlState(client, '23503', `delete from allocations where id = $1`, [allocationId]);
      const history = await client.query<{ logbooks: number; readiness: number }>(
        `select
           (select count(*)::int from bimbingan_logbooks where allocation_id = $1) as logbooks,
           (select count(*)::int from sempro_sidang_verification where allocation_id = $1) as readiness`,
        [allocationId],
      );
      expect(history.rows[0]).toEqual({ logbooks: 1, readiness: 1 });
    });
  });
});
