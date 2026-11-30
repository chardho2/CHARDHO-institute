#!/usr/bin/env node
/**
 * Drop the local SQLite database and re-seed it with the catalog and demo
 * accounts. Destructive: development only.
 *
 * Usage: npm run db:reset
 */
import { existsSync, rmSync } from 'node:fs';
import config from '../config.js';

if (config.isProduction) {
  console.error('[reset] Refusing to reset the database in production.');
  process.exit(1);
}

for (const suffix of ['', '-wal', '-shm']) {
  const file = `${config.dbPath}${suffix}`;
  if (existsSync(file)) {
    rmSync(file);
    console.log(`[reset] Removed ${file}`);
  }
}

const { seedDatabase } = await import('../seed.js');
const result = seedDatabase({ force: true });
console.log('[reset] Re-seeded:', result);
process.exit(0);
