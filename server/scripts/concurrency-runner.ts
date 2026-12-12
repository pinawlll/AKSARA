import bcrypt from 'bcrypt';
import { randomUUID } from 'node:crypto';
import { Client } from 'pg';
import request from 'supertest';

import { createApp } from '../src/app.js';
import { env } from '../src/config/env.js';
import { closePool, pool } from '../src/db/pool.js';
import { login } from '../src/services/authService.js';

const CAPACITY = 5;
const ALLOCATED_BEFORE = 4;
const PENDING_PER_ROUND = 3;
const PASSWORD = 'ConcurrencyRunner#2026';
const app = createApp();

interface RoundFixture {
  readonly lecturerId: string;
  readonly userIds: readonly string[];
  readonly applicationIds: readonly string[];
}

interface RequestResult {
  readonly status: number;
  readonly code: string | null;
}

interface RunnerUser {
  readonly id: string;
  readonly identifier: string;
  readonly passwordHash: string;
}

class StartBarrier {
  private arrived = 0;
  private release!: () => void;
  private readonly open = new Promise<void>((resolve) => {
    this.release = resolve;
  });

  constructor(private readonly parties: number) {
    if (!Number.isInteger(parties) || parties < 1) {
      throw new Error('Barrier needs at least one participant.');
    }
  }

  async wait(): Promise<void> {
    this.arrived += 1;
    if (this.arrived === this.parties) this.release();
    await this.open;
  }
}

function readRounds(args: readonly string[]): number {
  const value = args.find((arg) => arg.startsWith('--rounds='))?.split('=')[1] ?? '1';
  const rounds = Number(value);
  if (!Number.isInteger(rounds) || rounds < 1 || rounds > 100) {
    throw new Error('--rounds must be an integer from 1 to 100.');
  }
  return rounds;
}

async function createKaprodi(client: Client): Promise<RunnerUser> {
  const id = randomUUID();
  const identifier = `concurrency-runner-${randomUUID()}`;
  const passwordHash = await bcrypt.hash(PASSWORD, 12);
  await client.query('begin');
  try {
    await client.query(
      `insert into users (id, identifier, name, password_hash, role)
       values ($1, $2, 'Concurrency Test Kaprodi', $3, 'KAPRODI')`,
      [id, identifier, passwordHash],
    );
    await client.query('commit');
  } catch (error) {
    await client.query('rollback').catch(() => undefined);
    throw error;
  }
  return { id, identifier, passwordHash };
}

async function createRoundFixture(
  client: Client,
  approverId: string,
  passwordHash: string,
): Promise<RoundFixture> {
  const lecturerId = randomUUID();
  const userIds = Array.from({ length: ALLOCATED_BEFORE + PENDING_PER_ROUND }, () => randomUUID());
  const applicationIds = Array.from({ length: userIds.length }, () => randomUUID());
  const lecturerCode = `RUN-${randomUUID()}`;
  await client.query('begin');
  try {
    await client.query(
      `insert into lecturers (id, lecturer_code, name) values ($1, $2, 'Concurrency Test Lecturer')`,
      [lecturerId, lecturerCode],
    );
    for (let slotNo = 1; slotNo <= CAPACITY; slotNo += 1) {
      await client.query('insert into lecturer_slots (lecturer_id, slot_no) values ($1, $2)', [
        lecturerId,
        slotNo,
      ]);
    }
    for (let index = 0; index < userIds.length; index += 1) {
      const userId = userIds[index];
      const applicationId = applicationIds[index];
      if (!userId || !applicationId) throw new Error('Fixture UUID missing.');
      await client.query(
        `insert into users (id, identifier, name, password_hash, role)
         values ($1, $2, $3, $4, 'STUDENT')`,
        [userId, `concurrency-${randomUUID()}`, `Concurrency Student ${index + 1}`, passwordHash],
      );
      await client.query(
        `insert into applications (id, student_id, lecturer_id, title, proposal_summary)
         values ($1, $2, $3, $4, $5)`,
        [
          applicationId,
          userId,
          lecturerId,
          `Concurrency fixture proposal ${index + 1}`,
          'A valid proposal summary reserved for repeatable concurrency integration tests.',
        ],
      );
      if (index < ALLOCATED_BEFORE) {
        await client.query(
          `insert into allocations
             (application_id, student_id, lecturer_id, slot_no, approved_by)
           values ($1, $2, $3, $4, $5)`,
          [applicationId, userId, lecturerId, index + 1, approverId],
        );
      }
    }
    await client.query('commit');
  } catch (error) {
    await client.query('rollback').catch(() => undefined);
    throw error;
  }
  return { lecturerId, userIds, applicationIds };
}

async function removeRoundFixture(client: Client, fixture: RoundFixture): Promise<void> {
  await client.query('begin');
  try {
    await client.query('delete from allocations where application_id = any($1::uuid[])', [
      fixture.applicationIds,
    ]);
    await client.query('delete from applications where id = any($1::uuid[])', [
      fixture.applicationIds,
    ]);
    await client.query('delete from lecturer_slots where lecturer_id = $1', [fixture.lecturerId]);
    await client.query('delete from lecturers where id = $1', [fixture.lecturerId]);
    await client.query('delete from users where id = any($1::uuid[])', [fixture.userIds]);
    await client.query('commit');
    const remaining = await client.query<{ count: number }>(
      `select (
         (select count(*) from allocations where application_id = any($1::uuid[])) +
         (select count(*) from applications where id = any($1::uuid[])) +
         (select count(*) from lecturer_slots where lecturer_id = $2) +
         (select count(*) from lecturers where id = $2) +
         (select count(*) from users where id = any($3::uuid[]))
       )::integer as count`,
      [fixture.applicationIds, fixture.lecturerId, fixture.userIds],
    );
    if (remaining.rows[0]?.count !== 0) {
      throw new Error('Concurrency fixture cleanup left rows in the isolated test database.');
    }
  } catch (error) {
    await client.query('rollback').catch(() => undefined);
    throw error;
  }
}

async function runRound(
  client: Client,
  token: string,
  approverId: string,
  passwordHash: string,
  round: number,
): Promise<{
  readonly round: number;
  readonly responses: readonly RequestResult[];
  readonly sql: object;
}> {
  const fixture = await createRoundFixture(client, approverId, passwordHash);
  try {
    const pendingIds = fixture.applicationIds.slice(ALLOCATED_BEFORE);
    const barrier = new StartBarrier(pendingIds.length);
    const responses = await Promise.all(
      pendingIds.map(async (applicationId): Promise<RequestResult> => {
        await barrier.wait();
        const response = await request(app)
          .post(`/api/v1/applications/${applicationId}/approve`)
          .set('Authorization', `Bearer ${token}`);
        return { status: response.status, code: response.body.error?.code ?? null };
      }),
    );
    const state = await client.query<{
      capacity: number;
      allocated: number;
      pending: number;
      duplicate_students: number;
      distinct_slots: number;
    }>(
      `select
         (select count(*)::integer from lecturer_slots where lecturer_id = $1) as capacity,
         (select count(*)::integer from allocations where lecturer_id = $1) as allocated,
         (select count(*)::integer from applications a
           where a.lecturer_id = $1 and a.decision = 'OPEN'
             and not exists (select 1 from allocations al where al.application_id = a.id)) as pending,
         (select count(*)::integer from (
           select student_id from allocations where lecturer_id = $1 group by student_id having count(*) > 1
         ) duplicates) as duplicate_students,
         (select count(distinct slot_no)::integer from allocations where lecturer_id = $1) as distinct_slots`,
      [fixture.lecturerId],
    );
    const sql = state.rows[0];
    const successful = responses.filter((item) => item.status === 200).length;
    const quotaConflicts = responses.filter(
      (item) => item.status === 409 && item.code === 'QUOTA_FULL',
    ).length;
    if (
      successful !== 1 ||
      quotaConflicts !== 2 ||
      responses.length !== PENDING_PER_ROUND ||
      sql?.capacity !== CAPACITY ||
      sql.allocated !== CAPACITY ||
      sql.pending !== 2 ||
      sql.duplicate_students !== 0 ||
      sql.distinct_slots !== CAPACITY
    ) {
      throw new Error(`Concurrency round ${round} violated expected HTTP/SQL invariants.`);
    }
    return { round, responses, sql };
  } finally {
    await removeRoundFixture(client, fixture);
  }
}

async function main(): Promise<void> {
  if (env.NODE_ENV !== 'test') {
    throw new Error('Refusing to run: set NODE_ENV=test to target the isolated test database.');
  }
  const rounds = readRounds(process.argv.slice(2));
  const client = new Client({
    connectionString: env.TEST_DATABASE_URL,
    connectionTimeoutMillis: 5000,
  });
  await client.connect();
  let kaprodiId: string | undefined;
  try {
    const databaseResult = await client.query<{ database_name: string }>(
      'select current_database() as database_name',
    );
    const databaseName = databaseResult.rows[0]?.database_name ?? '';
    if (!databaseName.toLowerCase().endsWith('_test')) {
      throw new Error(
        `Refusing to run against database ${databaseName || '(unknown)'}; database name must end in _test.`,
      );
    }
    const runtimeDatabase = await pool.query<{ database_name: string }>(
      'select current_database() as database_name',
    );
    if (runtimeDatabase.rows[0]?.database_name !== databaseName) {
      throw new Error('Runtime pool is not connected to the same isolated test database.');
    }
    const poolMax = pool.options.max;
    if (typeof poolMax !== 'number' || poolMax < 3) {
      throw new Error(`API pool must allow at least 3 connections; configured ${String(poolMax)}.`);
    }

    const approver = await createKaprodi(client);
    kaprodiId = approver.id;
    const token = (await login(approver.identifier, PASSWORD)).accessToken;
    const results = [];
    for (let round = 1; round <= rounds; round += 1) {
      results.push(await runRound(client, token, approver.id, approver.passwordHash, round));
    }
    await client.query('delete from users where id = $1', [approver.id]);
    kaprodiId = undefined;
    const remainingApprover = await client.query<{ count: number }>(
      'select count(*)::integer as count from users where id = $1',
      [approver.id],
    );
    if (remainingApprover.rows[0]?.count !== 0) {
      throw new Error('Concurrency runner Kaprodi cleanup failed.');
    }
    console.log(
      JSON.stringify(
        {
          runner: 'aksara-concurrency-preflight',
          database: databaseName,
          poolMax,
          fixtureCleanupVerified: true,
          rounds: results,
        },
        null,
        2,
      ),
    );
  } finally {
    try {
      if (kaprodiId) await client.query('delete from users where id = $1', [kaprodiId]);
    } finally {
      await client.end();
      await closePool();
    }
  }
}

main().catch((error: unknown) => {
  console.error('[concurrency-runner]', error instanceof Error ? error.message : 'unknown error');
  process.exitCode = 1;
});
