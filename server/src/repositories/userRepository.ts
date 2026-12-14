import { pool } from '../db/pool.js';
import type { UserRole, UserWithPassword } from '../models/user.js';

interface UserRow {
  id: string;
  identifier: string;
  name: string;
  role: UserRole;
  password_hash: string;
  is_active: boolean;
  token_version: number;
}

const USER_COLUMNS = 'id, identifier, name, role, password_hash, is_active, token_version';

function toRecord(row: UserRow): UserWithPassword {
  return {
    id: row.id,
    identifier: row.identifier,
    name: row.name,
    role: row.role,
    passwordHash: row.password_hash,
    isActive: row.is_active,
    tokenVersion: row.token_version,
  };
}

/** Query terparameterisasi; role, isActive, dan tokenVersion berasal dari database, bukan dari request. */
export async function findByIdentifier(identifier: string): Promise<UserWithPassword | null> {
  const result = await pool.query<UserRow>(
    `select ${USER_COLUMNS} from users where identifier = $1`,
    [identifier],
  );
  const row = result.rows[0];
  return row ? toRecord(row) : null;
}

export async function findById(id: string): Promise<UserWithPassword | null> {
  const result = await pool.query<UserRow>(`select ${USER_COLUMNS} from users where id = $1`, [id]);
  const row = result.rows[0];
  return row ? toRecord(row) : null;
}
