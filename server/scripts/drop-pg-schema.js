#!/usr/bin/env node
/**
 * Test helper: empty the PostgreSQL schema before a test run. The next import
 * of server/db.js recreates every table. Never runs in production.
 */
import config from '../config.js';

if (config.isProduction) {
  console.error('[test:pg] Refusing to reset a production database.');
  process.exit(1);
}
if (config.dbEngine !== 'postgres' || !config.databaseUrl) {
  console.error('[test:pg] Set DATABASE_URL to a disposable PostgreSQL test database.');
  process.exit(1);
}

const { default: pg } = await import('pg');
const client = new pg.Client({
  connectionString: config.databaseUrl,
  ssl: config.postgresSsl,
});
await client.connect();
await client.query('DROP SCHEMA IF EXISTS public CASCADE; CREATE SCHEMA public;');
await client.end();
console.log(`[test:pg] Cleared ${config.postgresTarget}`);
