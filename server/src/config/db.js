import pg from 'pg';
import { env, isDatabaseConfigured } from './env.js';

const { Pool } = pg;

function needsSsl(url) {
  if (!url) return false;
  return !(url.includes('localhost') || url.includes('127.0.0.1'));
}

export const pool = isDatabaseConfigured
  ? new Pool({
      connectionString: env.databaseUrl,
      ssl: needsSsl(env.databaseUrl) ? { rejectUnauthorized: false } : false,
      max: 10,
      keepAlive: true,
      keepAliveInitialDelayMillis: 10000,
      idleTimeoutMillis: 60000,
      connectionTimeoutMillis: 15000,
    })
  : null;

if (pool) {
  pool.on('error', (err) => {
    console.error('[KrishiMulya] Unexpected Postgres pool error:', err.message);
  });
}

export async function query(text, params = []) {
  if (!pool) {
    const err = new Error('DATABASE_URL is not configured.');
    err.status = 500;
    throw err;
  }
  return pool.query(text, params);
}

export async function checkDatabaseConnection() {
  if (!pool) return false;
  await pool.query('select 1');
  return true;
}
