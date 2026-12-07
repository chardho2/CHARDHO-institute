#!/usr/bin/env node
/**
 * Drop the installed database and re-seed it with the catalog and demo
 * accounts. Destructive: development only.
 *
 * SQLite: removes the database file. PostgreSQL: drops and recreates the
 * public schema at DATABASE_URL.
 *
 * Usage: npm run db:reset
 */
import { existsSync, rmSync } from 'node:fs';
import config from '../config.js';

if (config.isProduction) {
  console.error('[reset] Refusing to reset the database in production.');
  process.exit(1);
}

if (config.dbEngine === 'postgres') {
  if (!config.databaseUrl) {
    console.error('[reset] DATABASE_URL is required to reset PostgreSQL.');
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
  console.log(`[reset] Recreated the public schema at ${config.postgresTarget}`);
} else {
  for (const suffix of ['', '-wal', '-shm']) {
    const file = `${config.dbPath}${suffix}`;
    if (existsSync(file)) {
      rmSync(file);
      console.log(`[reset] Removed ${file}`);
    }
  }
}

const { seedDatabase } = await import('../seed.js');
const { closeDatabase } = await import('../db.js');
const result = seedDatabase({ force: true });
closeDatabase();
console.log('[reset] Re-seeded:', result);
process.exit(0);
