import bcrypt from 'bcrypt';
import { randomUUID } from 'node:crypto';
import type { Client } from 'pg';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { createApp } from '../../src/app.js';
import { closePool } from '../../src/db/pool.js';
import { login } from '../../src/services/authService.js';
import { createTestClient, prepareTestDatabase } from '../helpers/testDatabase.js';

const app = createApp();
const TEST_PASSWORD = 'RaceFixture#2026';

interface LecturerPlan {
  readonly capacity: number;
  readonly allocated: number;
  readonly pending: number;
}

interface PendingFixture {
  readonly applicationId: string;
  readonly studentId: string;
  readonly studentIdentifier: string;
}

interface Fixture {
  readonly lecturerIds: readonly string[];
  readonly applicationIds: readonly string[];
  readonly userIds: readonly string[];
  readonly pendingByLecturer: readonly (readonly PendingFixture[])[];
  readonly idleStudents: readonly { readonly id: string; readonly identifier: string }[];
}

interface ApiResponse {
  readonly status: number;
  readonly code: string | null;
}

let client: Client;
let approverId = '';
let approverIdentifier = '';
let passwordHash = '';

function bearer(token: string): { Authorization: string } {
  return { Authorization: `Bearer ${token}` };
}

function releaseTogether<T>(actions: readonly (() => Promise<T>)[]): Promise<T[]> {
  let ready = 0;
  let release!: () => void;
  const barrier = new Promise<void>((resolve) => {
    release = resolve;
  });
  return Promise.all(
    actions.map(async (action) => {
      ready += 1;
      if (ready === actions.length) release();
      await barrier;
      return action();
    }),
  );
}

async function addUser(
  role: 'STUDENT' | 'KAPRODI',
  name: string,
): Promise<{ id: string; identifier: string }> {
  const id = randomUUID();
  const identifier = `race-${randomUUID()}`;
  await client.query(
    `insert into users (id, identifier, name, password_hash, role)
     values ($1, $2, $3, $4, $5)`,
    [id, identifier, name, passwordHash, role],
  );
  return { id, identifier };
}

async function createFixture(
  plans: readonly LecturerPlan[],
  idleStudentCount = 0,
): Promise<Fixture> {
  const fixture: {
    lecturerIds: string[];
    applicationIds: string[];
    userIds: string[];
    pendingByLecturer: PendingFixture[][];
    idleStudents: Array<{ id: string; identifier: string }>;
  } = { lecturerIds: [], applicationIds: [], userIds: [], pendingByLecturer: [], idleStudents: [] };
  await client.query('begin');
  try {
    for (let lecturerIndex = 0; lecturerIndex < plans.length; lecturerIndex += 1) {
      const plan = plans[lecturerIndex];
      if (!plan) throw new Error('Lecturer fixture plan missing.');
      const lecturerId = randomUUID();
      fixture.lecturerIds.push(lecturerId);
      await client.query('insert into lecturers (id, lecturer_code, name) values ($1, $2, $3)', [
        lecturerId,
        `RACE-${randomUUID()}`,
        `Race Lecturer ${lecturerIndex + 1}`,
      ]);
      for (let slotNo = 1; slotNo <= plan.capacity; slotNo += 1) {
        await client.query('insert into lecturer_slots (lecturer_id, slot_no) values ($1, $2)', [
          lecturerId,
          slotNo,
        ]);
      }
      const pending: PendingFixture[] = [];
      fixture.pendingByLecturer.push(pending);
      for (
        let applicationIndex = 0;
        applicationIndex < plan.allocated + plan.pending;
        applicationIndex += 1
      ) {
        const student = await addUser(
          'STUDENT',
          `Race Student ${lecturerIndex + 1}-${applicationIndex + 1}`,
        );
        fixture.userIds.push(student.id);
        const applicationId = randomUUID();
        fixture.applicationIds.push(applicationId);
        await client.query(
          `insert into applications (id, student_id, lecturer_id, title, proposal_summary)
           values ($1, $2, $3, $4, $5)`,
          [
            applicationId,
            student.id,
            lecturerId,
            `Race proposal ${applicationIndex + 1}`,
            'A proposal summary long enough for integration testing.',
          ],
        );
        if (applicationIndex < plan.allocated) {
          await client.query(
            `insert into allocations (application_id, student_id, lecturer_id, slot_no, approved_by)
             values ($1, $2, $3, $4, $5)`,
            [applicationId, student.id, lecturerId, applicationIndex + 1, approverId],
          );
        } else {
          pending.push({
            applicationId,
            studentId: student.id,
            studentIdentifier: student.identifier,
          });
        }
      }
    }
    for (let index = 0; index < idleStudentCount; index += 1) {
      const student = await addUser('STUDENT', `Idle Race Student ${index + 1}`);
      fixture.userIds.push(student.id);
      fixture.idleStudents.push(student);
    }
    await client.query('commit');
  } catch (error) {
    await client.query('rollback').catch(() => undefined);
    throw error;
  }
  return fixture;
}

async function removeFixture(fixture: Fixture): Promise<void> {
  await client.query('begin');
  try {
    if (fixture.lecturerIds.length > 0) {
      await client.query('delete from allocations where lecturer_id = any($1::uuid[])', [
        fixture.lecturerIds,
      ]);
      await client.query('delete from applications where lecturer_id = any($1::uuid[])', [
        fixture.lecturerIds,
      ]);
    }
    for (const lecturerId of fixture.lecturerIds) {
      await client.query('delete from lecturer_slots where lecturer_id = $1', [lecturerId]);
      await client.query('delete from lecturers where id = $1', [lecturerId]);
    }
    if (fixture.userIds.length > 0) {
      // Hapus audit_events dulu karena FK ke users
      await client.query('delete from audit_events where actor_id = any($1::uuid[])', [fixture.userIds]);
      await client.query('delete from notifications where user_id = any($1::uuid[])', [fixture.userIds]);
      await client.query('delete from users where id = any($1::uuid[])', [fixture.userIds]);
    }
    await client.query('commit');
  } catch (error) {
    await client.query('rollback').catch(() => undefined);
    throw error;
  }
}

async function withFixture<T>(
  plans: readonly LecturerPlan[],
  idleStudentCount: number,
  operation: (fixture: Fixture) => Promise<T>,
): Promise<T> {
  const fixture = await createFixture(plans, idleStudentCount);
  try {
    return await operation(fixture);
  } finally {
    await removeFixture(fixture);
  }
}

function approve(token: string, applicationId: string) {
  return request(app).post(`/api/v1/applications/${applicationId}/approve`).set(bearer(token));
}

async function approveResponse(token: string, applicationId: string): Promise<ApiResponse> {
  const response = await approve(token, applicationId);
  return { status: response.status, code: response.body.error?.code ?? null };
}

async function stateForLecturer(lecturerId: string) {
  const result = await client.query<{
    capacity: number;
    allocated: number;
    pending: number;
    duplicate_students: number;
  }>(
    `select
       (select count(*)::integer from lecturer_slots where lecturer_id = $1) as capacity,
       (select count(*)::integer from allocations where lecturer_id = $1) as allocated,
       (select count(*)::integer from applications a where a.lecturer_id = $1 and a.decision = 'OPEN'
         and not exists (select 1 from allocations al where al.application_id = a.id)) as pending,
       (select count(*)::integer from (
         select student_id from allocations where lecturer_id = $1 group by student_id having count(*) > 1
       ) duplicate_rows) as duplicate_students`,
    [lecturerId],
  );
  return result.rows[0];
}

beforeAll(async () => {
  await prepareTestDatabase();
  client = await createTestClient();
  passwordHash = await bcrypt.hash(TEST_PASSWORD, 12);
  const approver = await addUser('KAPRODI', 'Race Test Kaprodi');
  approverId = approver.id;
  approverIdentifier = approver.identifier;
}, 60_000);

afterAll(async () => {
  await client.query('delete from audit_events where actor_id = $1', [approverId]);
  await client.query('delete from notifications where user_id = $1', [approverId]);
  await client.query('delete from users where id = $1', [approverId]);
  await client.end();
  await closePool();
});

describe('integration API races and lecturer locks', () => {
  it('waits on a lecturer row lock held by a separate PostgreSQL connection', async () => {
    await withFixture([{ capacity: 1, allocated: 0, pending: 1 }], 0, async (fixture) => {
      const lecturerId = fixture.lecturerIds[0];
      const pending = fixture.pendingByLecturer[0]?.[0];
      if (!lecturerId || !pending) throw new Error('Lock contention fixture incomplete.');
      const token = (await login(approverIdentifier, TEST_PASSWORD)).accessToken;
      const locker = await createTestClient();
      await locker.query('begin');
      await locker.query('select id from lecturers where id = $1 for update', [lecturerId]);
      let lockReleased = false;
      let responseSettled = false;
      const responsePromise = Promise.resolve(approve(token, pending.applicationId)).then(
        (response) => {
          responseSettled = true;
          return response;
        },
      );
      try {
        await new Promise((resolve) => setTimeout(resolve, 250));
        expect(
          responseSettled,
          'approve must wait while a separate connection owns the lecturer row lock',
        ).toBe(false);
        await locker.query('commit');
        lockReleased = true;
        const response = await responsePromise;
        expect(response.status).toBe(200);
        expect(await stateForLecturer(lecturerId)).toMatchObject({
          capacity: 1,
          allocated: 1,
          pending: 0,
          duplicate_students: 0,
        });
      } finally {
        if (!lockReleased) {
          await locker.query('rollback').catch(() => undefined);
          await responsePromise.catch(() => undefined);
        }
        await locker.end();
      }
    });
  });

  it('serializes concurrent double approval into one success and one terminal conflict', async () => {
    await withFixture([{ capacity: 1, allocated: 0, pending: 1 }], 0, async (fixture) => {
      const lecturerId = fixture.lecturerIds[0];
      const pending = fixture.pendingByLecturer[0]?.[0];
      if (!lecturerId || !pending) throw new Error('Double-approve fixture incomplete.');
      const token = (await login(approverIdentifier, TEST_PASSWORD)).accessToken;
      const responses = await releaseTogether([
        () => approveResponse(token, pending.applicationId),
        () => approveResponse(token, pending.applicationId),
      ]);
      expect(responses.filter((item) => item.status === 200)).toHaveLength(1);
      expect(
        responses.filter((item) => item.status === 409 && item.code === 'APPLICATION_NOT_PENDING'),
      ).toHaveLength(1);
      expect(responses.some((item) => item.status >= 500)).toBe(false);
      expect(await stateForLecturer(lecturerId)).toMatchObject({
        capacity: 1,
        allocated: 1,
        pending: 0,
        duplicate_students: 0,
      });
    });
  });

  it('serializes approve against reject into one terminal decision', async () => {
    await withFixture([{ capacity: 1, allocated: 0, pending: 1 }], 0, async (fixture) => {
      const lecturerId = fixture.lecturerIds[0];
      const pending = fixture.pendingByLecturer[0]?.[0];
      if (!lecturerId || !pending) throw new Error('Approve/reject fixture incomplete.');
      const token = (await login(approverIdentifier, TEST_PASSWORD)).accessToken;
      const [approval, rejection] = await releaseTogether([
        async () => approveResponse(token, pending.applicationId),
        async () => {
          const response = await request(app)
            .post(`/api/v1/applications/${pending.applicationId}/reject`)
            .set(bearer(token))
            .send({ reason: 'Topik perlu direvisi.' });
          return { status: response.status, code: response.body.error?.code ?? null };
        },
      ]);
      expect([approval?.status, rejection?.status].sort()).toEqual([200, 409]);
      const conflict = approval?.status === 409 ? approval : rejection;
      expect(conflict?.code).toBe('APPLICATION_NOT_PENDING');
      expect([approval?.status, rejection?.status].some((status) => (status ?? 0) >= 500)).toBe(
        false,
      );
      const state = await client.query<{ decision: string; allocations: number }>(
        `select a.decision, (select count(*)::integer from allocations al where al.application_id = a.id) as allocations
         from applications a where a.id = $1`,
        [pending.applicationId],
      );
      if (approval?.status === 200) {
        expect(state.rows[0]).toEqual({ decision: 'OPEN', allocations: 1 });
      } else {
        expect(state.rows[0]).toEqual({ decision: 'REJECTED', allocations: 0 });
      }
      expect(await stateForLecturer(lecturerId)).toMatchObject({ duplicate_students: 0 });
    });
  });

  it('serializes duplicate concurrent submissions for one student', async () => {
    await withFixture([{ capacity: 1, allocated: 0, pending: 0 }], 1, async (fixture) => {
      const lecturerId = fixture.lecturerIds[0];
      const student = fixture.idleStudents[0];
      if (!lecturerId || !student) throw new Error('Submit-race fixture incomplete.');
      const token = (await login(student.identifier, TEST_PASSWORD)).accessToken;
      const payload = {
        title: 'Concurrent duplicate submission proposal',
        proposalSummary: 'A proposal summary long enough for the concurrent submit API test.',
        lecturerId,
      };
      const responses = await releaseTogether([
        async () => {
          const response = await request(app)
            .post('/api/v1/applications')
            .set(bearer(token))
            .send(payload);
          return { status: response.status, code: response.body.error?.code ?? null };
        },
        async () => {
          const response = await request(app)
            .post('/api/v1/applications')
            .set(bearer(token))
            .send(payload);
          return { status: response.status, code: response.body.error?.code ?? null };
        },
      ]);
      expect(responses.filter((item) => item.status === 201)).toHaveLength(1);
      expect(
        responses.filter(
          (item) => item.status === 409 && item.code === 'ACTIVE_APPLICATION_EXISTS',
        ),
      ).toHaveLength(1);
      expect(responses.some((item) => item.status >= 500)).toBe(false);
      const count = await client.query<{ open_count: number; allocation_count: number }>(
        `select count(*) filter (where a.decision = 'OPEN')::integer as open_count,
                (select count(*)::integer from allocations al join applications x on x.id = al.application_id where x.student_id = $1) as allocation_count
         from applications a where a.student_id = $1`,
        [student.id],
      );
      expect(count.rows[0]).toEqual({ open_count: 1, allocation_count: 0 });
    });
  });

  it('serializes approve against a quota reduction without exceeding capacity', async () => {
    await withFixture([{ capacity: 5, allocated: 4, pending: 1 }], 0, async (fixture) => {
      const lecturerId = fixture.lecturerIds[0];
      const pending = fixture.pendingByLecturer[0]?.[0];
      if (!lecturerId || !pending) throw new Error('Quota race fixture incomplete.');
      const token = (await login(approverIdentifier, TEST_PASSWORD)).accessToken;
      const [approval, quota] = await releaseTogether([
        () => approveResponse(token, pending.applicationId),
        async () => {
          const response = await request(app)
            .put(`/api/v1/lecturers/${lecturerId}/quota`)
            .set(bearer(token))
            .send({ capacity: 4 });
          return { status: response.status, code: response.body.error?.code ?? null };
        },
      ]);
      expect([approval?.status, quota?.status].sort()).toEqual([200, 409]);
      expect([approval?.status, quota?.status].some((status) => (status ?? 0) >= 500)).toBe(false);
      const state = await stateForLecturer(lecturerId);
      expect(state?.allocated).toBeLessThanOrEqual(state?.capacity ?? -1);
      expect(state?.duplicate_students).toBe(0);
      if (approval?.status === 200) {
        expect(quota?.code).toBe('QUOTA_BELOW_ALLOCATED');
        expect(state).toMatchObject({ capacity: 5, allocated: 5, pending: 0 });
      } else {
        expect(approval?.code).toBe('QUOTA_FULL');
        expect(quota?.status).toBe(200);
        expect(state).toMatchObject({ capacity: 4, allocated: 4, pending: 1 });
      }
    });
  });

  it('approves requests for different lecturers concurrently', async () => {
    await withFixture(
      [
        { capacity: 1, allocated: 0, pending: 1 },
        { capacity: 1, allocated: 0, pending: 1 },
      ],
      0,
      async (fixture) => {
        const firstLecturerId = fixture.lecturerIds[0];
        const secondLecturerId = fixture.lecturerIds[1];
        const firstApplication = fixture.pendingByLecturer[0]?.[0];
        const secondApplication = fixture.pendingByLecturer[1]?.[0];
        if (!firstLecturerId || !secondLecturerId || !firstApplication || !secondApplication) {
          throw new Error('Different-lecturer fixture incomplete.');
        }
        const token = (await login(approverIdentifier, TEST_PASSWORD)).accessToken;
        const responses = await releaseTogether([
          () => approveResponse(token, firstApplication.applicationId),
          () => approveResponse(token, secondApplication.applicationId),
        ]);
        expect(responses.map((item) => item.status)).toEqual([200, 200]);
        expect(await stateForLecturer(firstLecturerId)).toMatchObject({
          capacity: 1,
          allocated: 1,
          pending: 0,
          duplicate_students: 0,
        });
        expect(await stateForLecturer(secondLecturerId)).toMatchObject({
          capacity: 1,
          allocated: 1,
          pending: 0,
          duplicate_students: 0,
        });
      },
    );
  });
});
