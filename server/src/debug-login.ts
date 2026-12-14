import { pool } from './db/pool.js';
import bcrypt from 'bcrypt';

async function main() {
  const result = await pool.query('select id, identifier, password_hash, is_active from users where identifier = $1', ['dospem']);
  const user = result.rows[0];
  console.log('User from DB:', JSON.stringify(user, null, 2));
  
  if (user) {
    const match = await bcrypt.compare('12345678', user.password_hash);
    console.log('bcrypt.compare result:', match);
    
    const match2 = await bcrypt.compare('DemoDosen#2026', user.password_hash);
    console.log('bcrypt.compare DemoDosen#2026:', match2);
  }
  
  await pool.end();
}
main().catch(console.error);