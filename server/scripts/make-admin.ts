import { pool } from '../src/db.js';

const email = process.argv[2]?.trim().toLowerCase();
if (!email) throw new Error('Usage: npx tsx scripts/make-admin.ts you@example.com');

const result = await pool.query("update users set role = 'admin' where email = $1", [email]);
console.log(result.rowCount ? `${email} is now an admin` : 'No user with that email');
await pool.end();