import bcrypt from 'bcrypt';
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
let kaprodiToken = '';
let studentToken = '';
let lecturerToken = '';
let otherLecturerToken = '';

const fakeDocx = Buffer.concat([
  Buffer.from([0x50, 0x4b, 0x03, 0x04]),
  Buffer.from('[Content_Types].xmlword/document.xml'),
]);
const fakePdf = Buffer.from('%PDF-1.4\n1 0 obj\n<<>>\nendobj\n%%EOF\n');

function bearer(token: string): { Authorization: string } {
  return { Authorization: `Bearer ${token}` };
}

beforeAll(async () => {
  await prepareTestDatabase();
  client = await createTestClient();
}, 60_000);

beforeEach(async () => {
  await seed(env.TEST_DATABASE_URL_MIGRATION, { reset: true });
  const hash = await bcrypt.hash('DosenB#2026', 12);
  await client.query(
    `insert into users (id, identifier, name, password_hash, role)
     values ('00000000-0000-4000-8000-000000000399', 'dosen-b-flow', 'Dosen B Flow', $1, 'LECTURER')`,
    [hash],
  );
  await client.query(`insert into lecturer_accounts (user_id, lecturer_id) values ($1, $2)`, [
    '00000000-0000-4000-8000-000000000399',
    demoData.lecturers.b.id,
  ]);
  kaprodiToken = (await login(demoData.kaprodi.identifier, demoData.passwords.kaprodi)).accessToken;
  studentToken = (await login(demoData.candidateStudents[0].identifier, demoData.passwords.student))
    .accessToken;
  lecturerToken = (await login(demoData.dospem.identifier, demoData.passwords.dosen)).accessToken;
  otherLecturerToken = (await login('dosen-b-flow', 'DosenB#2026')).accessToken;
}, 60_000);

afterAll(async () => {
  await client.end();
  await closePool();
});

describe('Full integration flow across Kaprodi, Lecturer, and Student', () => {
  it('Kaprodi stats, monitoring, student creation, and lecturer quota endpoints work', async () => {
    const statsRes = await request(app).get('/api/v1/applications/stats').set(bearer(kaprodiToken));
    expect(statsRes.status).toBe(200);
    expect(statsRes.body.data.byStatus.APPROVED).toBe(4);
    expect(statsRes.body.data.byStatus.PENDING).toBe(3);

    const monRes = await request(app).get('/api/v1/allocations/monitoring').set(bearer(kaprodiToken));
    expect(monRes.status).toBe(200);
    expect(monRes.body.data.length).toBe(4);

    const createStu = await request(app)
      .post('/api/v1/students')
      .set(bearer(kaprodiToken))
      .send({ identifier: '2299001', name: 'Mahasiswa Baru', password: 'PasswordBaru#2026' });
    expect(createStu.status).toBe(201);

    const stuLogin = await request(app)
      .post('/api/v1/auth/login')
      .send({ identifier: '2299001', password: 'PasswordBaru#2026' });
    expect(stuLogin.status).toBe(200);
    expect(stuLogin.body.data.user.role).toBe('STUDENT');

    const patchLect = await request(app)
      .patch(`/api/v1/lecturers/${demoData.lecturers.b.id}`)
      .set(bearer(kaprodiToken))
      .send({ name: 'Budi Santoso Updated' });
    expect(patchLect.status).toBe(200);
    expect(patchLect.body.data.name).toBe('Budi Santoso Updated');

    const quotaRes = await request(app)
      .put(`/api/v1/lecturers/${demoData.lecturers.b.id}/quota`)
      .set(bearer(kaprodiToken))
      .send({ capacity: 4 });
    expect(quotaRes.status).toBe(200);
    expect(quotaRes.body.data.capacity).toBe(4);
  });

  it('Student uploads DOCX proposal, Lecturer reviews and downloads it, unrelated Lecturer gets 403', async () => {
    const appId = demoData.pendingApplications[0].id;
    const uploadDocx = await request(app)
      .post(`/api/v1/applications/${appId}/documents`)
      .set(bearer(studentToken))
      .set('X-Filename', 'draft-proposal.docx')
      .set('Content-Type', 'application/octet-stream')
      .send(fakeDocx);
    expect(uploadDocx.status, JSON.stringify(uploadDocx.body)).toBe(201);
    const docId = uploadDocx.body.data.documentId as string;

    const assigned = await request(app)
      .get('/api/v1/applications/assigned')
      .set(bearer(lecturerToken));
    expect(assigned.status).toBe(200);
    expect(assigned.body.data.some((item: { id: string }) => item.id === appId)).toBe(true);

    const downloadOk = await request(app)
      .get(`/api/v1/documents/${docId}`)
      .set(bearer(lecturerToken));
    expect(downloadOk.status).toBe(200);

    const downloadForbidden = await request(app)
      .get(`/api/v1/documents/${docId}`)
      .set(bearer(otherLecturerToken));
    expect(downloadForbidden.status).toBe(403);

    const revRes = await request(app)
      .post(`/api/v1/applications/${appId}/revisions`)
      .set(bearer(lecturerToken))
      .send({ reason: 'Lengkapi rumusan masalah pada BAB I.' });
    expect(revRes.status).toBe(201);

    const resubmitPdf = await request(app)
      .post(`/api/v1/applications/${appId}/resubmit`)
      .set(bearer(studentToken))
      .set('X-Filename', 'revisi-proposal.pdf')
      .set('Content-Type', 'application/octet-stream')
      .send(fakePdf);
    expect(resubmitPdf.status).toBe(200);
    expect(resubmitPdf.body.data.revisionResolved).toBe(true);

    const timeline = await request(app)
      .get(`/api/v1/applications/${appId}/timeline`)
      .set(bearer(studentToken));
    expect(timeline.status).toBe(200);
    expect(timeline.body.data.documents).toHaveLength(2);
    expect(timeline.body.data.documents[0].documentId).toBe(docId);
  });
});
