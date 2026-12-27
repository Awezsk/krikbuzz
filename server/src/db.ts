import 'dotenv/config';
import pg from 'pg';

if (!process.env.DATABASE_URL) {
  throw new Error('DATABASE_URL is missing. Check server/.env');
}

export const pool: pg.Pool = new pg.Pool({ connectionString: process.env.DATABASE_URL });

// Without this, a dropped idle connection would crash the server.
pool.on('error', (err: Error): void => console.error('Database error:', err.message));