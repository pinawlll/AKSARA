import { describe, expect, it, beforeAll, afterAll } from 'vitest';
import request from 'supertest';

import { createApp } from '../../src/app.js';
import { env } from '../../src/config/env.js';
import { closePool, pool } from '../../src/db/pool.js';
import { demoData, seed } from '../../src/db/seed.js';
import { documentStorage } from '../../src/storage/documentStorage.js';
import { prepareTestDatabase } from '../helpers/testDatabase.js';

const app = createApp();

interface DocumentResponse {
  data: {
    id: string;
    ownerUserId: string;
    originalFilename: string;
    mimeType: string;
    sizeBytes: number;
    sha256: string;
    status: string;
  };
}

async function login(identifier: string, password: string): Promise<string> {
  const response = await request(app).post('/api/v1/auth/login').send({ identifier, password });
  expect(response.status).toBe(200);
  return response.body.data.accessToken as string;
}

async function uploadPdf(
  token: string,
  filename: string,
  buffer: Buffer,
  contentType = 'application/pdf',
) {
  return request(app)
    .post('/api/v1/documents')
    .set('Authorization', `Bearer ${token}`)
    .set('Content-Type', contentType)
    .set('X-Filename', filename)
    .send(buffer);
}

async function downloadDocument(token: string, id: string) {
  return request(app).get(`/api/v1/documents/${id}`).set('Authorization', `Bearer ${token}`);
}

describe('T42 — Infrastruktur dokumen privat', () => {
  let studentToken = '';
  let otherStudentToken = '';
  let kaprodiToken = '';

  beforeAll(async () => {
    await prepareTestDatabase();
    await seed(env.TEST_DATABASE_URL_MIGRATION, { reset: true });
    studentToken = await login(
      demoData.allocatedStudents[0].identifier,
      demoData.passwords.student,
    );
    otherStudentToken = await login(
      demoData.allocatedStudents[1].identifier,
      demoData.passwords.student,
    );
    kaprodiToken = await login(demoData.kaprodi.identifier, demoData.passwords.kaprodi);
  }, 60_000);

  afterAll(async () => {
    await closePool();
  });

  it('upload PDF valid lalu unduh kembali oleh pemilik', async () => {
    const pdf = Buffer.from('%PDF-1.4 T42 valid document %%EOF');
    const upload = await uploadPdf(studentToken, 'proposal.pdf', pdf);

    expect(upload.status).toBe(201);
    const document = upload.body as DocumentResponse;
    expect(document.data.originalFilename).toBe('proposal.pdf');
    expect(document.data.mimeType).toBe('application/pdf');
    expect(document.data.sizeBytes).toBe(pdf.length);
    expect(document.data.status).toBe('ACTIVE');
    expect(document.data.sha256).toMatch(/^[0-9a-f]{64}$/);
    expect(document.data.id).toMatch(
      /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/,
    );

    // Key disimpan sebagai UUID di database, bukan nama file client.
    const row = await pool.query<{ storage_key: string; status: string }>(
      'select storage_key, status from documents where id = $1',
      [document.data.id],
    );
    expect(row.rows[0]?.status).toBe('ACTIVE');
    expect(row.rows[0]?.storage_key).toMatch(
      /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/,
    );

    // Berkas final ada di direktori privat, bukan web root.
    expect(await documentStorage.exists(row.rows[0]!.storage_key)).toBe(true);

    const download = await downloadDocument(studentToken, document.data.id);
    expect(download.status).toBe(200);
    expect(download.headers['content-type']).toContain('application/pdf');
    expect(download.headers['content-disposition']).toContain('attachment');
    expect(download.body).toEqual(pdf);
  });

  it('MIME/filename client dipercaya: PDF valid dengan Content-Type palsu tetap disimpan sebagai application/pdf', async () => {
    const pdf = Buffer.from('%PDF-1.4 spoofed mime %%EOF');
    const upload = await uploadPdf(studentToken, 'spoofed.pdf', pdf, 'text/plain');

    expect(upload.status).toBe(201);
    expect(upload.body.data.mimeType).toBe('application/pdf');
  });

  it('file bukan PDF (signature tidak cocok) ditolak 400 INVALID_FILE_TYPE', async () => {
    const fake = Buffer.from('This is definitely not a PDF file.');
    const upload = await uploadPdf(studentToken, 'fake.pdf', fake);

    expect(upload.status).toBe(400);
    expect(upload.body.error?.code).toBe('INVALID_FILE_TYPE');

    const rows = await pool.query<{ count: string }>(
      "select count(*)::text as count from documents where original_filename = 'fake.pdf'",
    );
    expect(rows.rows[0]?.count).toBe('0');
  });

  it('filename ekstensi bukan .pdf ditolak 400', async () => {
    const pdf = Buffer.from('%PDF-1.4 wrong extension %%EOF');
    const upload = await uploadPdf(studentToken, 'malware.exe', pdf);

    expect(upload.status).toBe(400);
    expect(upload.body.error?.code).toBe('INVALID_FILE_TYPE');
  });

  it('file melebihi 10 MB ditolak 413 FILE_TOO_LARGE', async () => {
    const large = Buffer.alloc(11 * 1024 * 1024, 0x20);
    large.write('%PDF-1.4 ', 0, 'utf8');
    large.fill(0x20, 9);
    large.write('%%EOF', large.length - 5, 'utf8');

    const upload = await uploadPdf(studentToken, 'large.pdf', large);

    expect(upload.status).toBe(413);
    expect(upload.body.error?.code).toBe('FILE_TOO_LARGE');
  });

  it('path traversal pada X-Filename ditolak 400', async () => {
    const pdf = Buffer.from('%PDF-1.4 traversal %%EOF');
    const upload = await uploadPdf(studentToken, '../../etc/passwd.pdf', pdf);

    expect(upload.status).toBe(400);
    expect(upload.body.error?.code).toBe('INVALID_FILE_TYPE');
  });

  it('path traversal pada storage_key di DB ditolak (tidak membaca di luar direktori privat)', async () => {
    const inserted = await pool.query<{ id: string }>(
      `insert into documents (owner_user_id, original_filename, mime_type, size_bytes, sha256, storage_key, status)
       values ($1, $2, $3, $4, $5, $6, 'ACTIVE')
       returning id`,
      [
        demoData.allocatedStudents[0].id,
        'traversal.pdf',
        'application/pdf',
        20,
        'a'.repeat(64),
        '../../etc/passwd',
      ],
    );

    const download = await downloadDocument(studentToken, inserted.rows[0]!.id);
    expect(download.status).toBe(409);
    expect(download.body.error?.code).toBe('DOCUMENT_UNAVAILABLE');

    const row = await pool.query<{ status: string }>('select status from documents where id = $1', [
      inserted.rows[0]!.id,
    ]);
    expect(row.rows[0]?.status).toBe('FAILED');
  });

  it('file hilang dari storage -> 409 DOCUMENT_UNAVAILABLE dan status FAILED', async () => {
    const pdf = Buffer.from('%PDF-1.4 to be deleted %%EOF');
    const upload = await uploadPdf(studentToken, 'gone.pdf', pdf);
    const documentId = upload.body.data.id as string;

    const row = await pool.query<{ storage_key: string }>(
      'select storage_key from documents where id = $1',
      [documentId],
    );
    const storageKey = row.rows[0]!.storage_key;
    expect(await documentStorage.exists(storageKey)).toBe(true);
    await documentStorage.remove(storageKey);
    expect(await documentStorage.exists(storageKey)).toBe(false);

    const download = await downloadDocument(studentToken, documentId);
    expect(download.status).toBe(409);
    expect(download.body.error?.code).toBe('DOCUMENT_UNAVAILABLE');

    const after = await pool.query<{ status: string }>(
      'select status from documents where id = $1',
      [documentId],
    );
    expect(after.rows[0]?.status).toBe('FAILED');
  });

  it('file rusak (tertimpa, hash tidak cocok) -> 409 DOCUMENT_CORRUPT', async () => {
    const pdf = Buffer.from('%PDF-1.4 will be corrupted %%EOF');
    const upload = await uploadPdf(studentToken, 'corrupt.pdf', pdf);
    const documentId = upload.body.data.id as string;

    const row = await pool.query<{ storage_key: string }>(
      'select storage_key from documents where id = $1',
      [documentId],
    );
    // Simulasi korupsi dengan menyimpan file berbeda pada key yang sama.
    const { writeFile } = await import('node:fs/promises');
    const { resolve } = await import('node:path');
    await writeFile(
      resolve(env.STORAGE_PATH, row.rows[0]!.storage_key),
      'This file was tampered with.',
    );

    const download = await downloadDocument(studentToken, documentId);
    expect(download.status).toBe(409);
    expect(download.body.error?.code).toBe('DOCUMENT_CORRUPT');
  });

  it('ownership: mahasiswa lain 403, pemilik 200, KAPRODI 200', async () => {
    const pdf = Buffer.from('%PDF-1.4 ownership %%EOF');
    const upload = await uploadPdf(studentToken, 'owned.pdf', pdf);
    const documentId = upload.body.data.id as string;

    const other = await downloadDocument(otherStudentToken, documentId);
    expect(other.status).toBe(403);
    expect(other.body.error?.code).toBe('FORBIDDEN');

    const owner = await downloadDocument(studentToken, documentId);
    expect(owner.status).toBe(200);
    expect(owner.body).toEqual(pdf);

    const kaprodi = await downloadDocument(kaprodiToken, documentId);
    expect(kaprodi.status).toBe(200);
    expect(kaprodi.body).toEqual(pdf);
  });

  it('unauthorized: tanpa token ditolak 401 untuk upload dan unduh', async () => {
    const pdf = Buffer.from('%PDF-1.4 no token %%EOF');
    const upload = await uploadPdf('', 'no-token.pdf', pdf);
    expect(upload.status).toBe(401);

    const download = await downloadDocument('', '00000000-0000-4000-8000-000000000000');
    expect(download.status).toBe(401);
  });

  it('kegagalan DB (FK owner tidak ada) tidak meninggalkan record atau file parsial', async () => {
    const { DocumentService } = await import('../../src/services/documentService.js');
    const service = new DocumentService();
    const orphanOwner = '00000000-0000-4000-8000-00000000dead';
    const pdf = Buffer.from('%PDF-1.4 db failure %%EOF');

    const beforeRows = await pool.query<{ count: string }>(
      'select count(*)::text as count from documents',
    );
    const beforeStorage = await countStorageFiles();

    await expect(service.uploadDocument(orphanOwner, 'db-fail.pdf', pdf)).rejects.toThrow();

    const afterRows = await pool.query<{ count: string }>(
      'select count(*)::text as count from documents',
    );
    expect(afterRows.rows[0]?.count).toBe(beforeRows.rows[0]?.count);

    const afterStorage = await countStorageFiles();
    expect(afterStorage).toBe(beforeStorage);
  });

  it('document tidak ditemukan -> 404', async () => {
    const download = await downloadDocument(studentToken, '00000000-0000-4000-8000-000000000000');
    expect(download.status).toBe(404);
    expect(download.body.error?.code).toBe('DOCUMENT_NOT_FOUND');
  });
});

async function countStorageFiles(): Promise<number> {
  const { readdir } = await import('node:fs/promises');
  try {
    return (await readdir(env.STORAGE_PATH)).length;
  } catch {
    return 0;
  }
}
