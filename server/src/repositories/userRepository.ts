import { pool } from '../db/pool.js';
import type { UserRole, UserRecord, UserWithPassword } from '../models/user.js';

interface UserRow {
  id: string;
  identifier: string;
  name: string;
  role: UserRole;
  password_hash: string;
}

const USER_COLUMNS = 'id, identifier, name, role, password_hash';

function toRecord(row: UserRow): UserRecord {
  return {
    id: row.id,
    identifier: row.identifier,
    name: row.name,
    role: row.role,
  };
}

/** Query terparameterisasi; role berasal dari database, bukan dari request. */
export async function findByIdentifier(identifier: string): Promise<UserWithPassword | null> {
  const result = await pool.query<UserRow>(
    `select ${USER_COLUMNS} from users where identifier = $1`,
    [identifier],
  );
  const row = result.rows[0];
  return row ? { ...toRecord(row), passwordHash: row.password_hash } : null;
}

export async function findById(id: string): Promise<UserRecord | null> {
  const result = await pool.query<UserRow>(`select ${USER_COLUMNS} from users where id = $1`, [id]);
  const row = result.rows[0];
  return row ? toRecord(row) : null;
}
