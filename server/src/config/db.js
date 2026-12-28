import pg from 'pg';
import { env, isDatabaseConfigured } from './env.js';

const { Pool } = pg;

const REQUIRED_DATABASE_TABLES = [
  'profiles',
  'otp_codes',
  'crops',
  'mandis',
  'official_prices',
  'price_reports',
  'trader_offers',
  'trader_reports',
  'trader_inquiries',
  'trader_receipts',
  'trader_reviews',
  'notifications',
  'price_alerts',
  'audit_logs',
  'report_votes',
  'crop_demands',
  'sync_logs',
];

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

/**
 * Runs fn(client) inside a single PostgreSQL transaction on a dedicated client.
 * Safe with PgBouncer transaction pooling (:6543) as long as all queries inside
 * fn use the provided client rather than pool.query().
 */
export async function withTransaction(fn) {
  if (!pool) {
    const err = new Error('DATABASE_URL is not configured.');
    err.status = 500;
    throw err;
  }
  const client = await pool.connect();
  try {
    await client.query('begin');
    const result = await fn(client);
    await client.query('commit');
    return result;
  } catch (err) {
    try {
      await client.query('rollback');
    } catch {
      // Ignore rollback errors if connection was already dropped
    }
    throw err;
  } finally {
    client.release();
  }
}

export async function checkDatabaseConnection() {
  if (!pool) return false;
  await pool.query('select 1');
  return true;
}

export async function getMissingDatabaseTables() {
  if (!pool) return [];
  const { rows } = await query(
    `select expected.table_name
     from unnest($1::text[]) as expected(table_name)
     where to_regclass('public.' || expected.table_name) is null
     order by expected.table_name`,
    [REQUIRED_DATABASE_TABLES]
  );
  return rows.map((row) => row.table_name);
}
