import { readFile } from 'node:fs/promises';
import { pool } from '../src/db.js';

const sql = await readFile(new URL('../schema.sql', import.meta.url), 'utf8');
await pool.query(sql);

const { rows } = await pool.query(
  "select table_name from information_schema.tables where table_schema = 'public' order by table_name"
);
console.log('Tables:', rows.map((r) => r.table_name).join(', '));

const demo = await pool.query("select * from matches where id = 'demo'");
console.log('Demo match:', demo.rows[0]);
await pool.end();