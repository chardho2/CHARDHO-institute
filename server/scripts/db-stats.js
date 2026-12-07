#!/usr/bin/env node
/**
 * Inspect the installed database: engine, file/host, size, tables, row counts,
 * indexes and integrity. Read-only.
 *
 * Usage: npm run db:stats
 */
import config from '../config.js';
import { all, get, closeDatabase } from '../db.js';
import {
  DATABASE_TABLES,
  databaseHealth,
  databaseInventory,
} from '../lib/database-inventory.js';

function humanBytes(bytes) {
  if (bytes == null) return 'n/a';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

const inventory = databaseInventory();
const health = databaseHealth();
const isPostgres = config.dbEngine === 'postgres';

console.log('Chardho Aspire Institute — database');
console.log('='.repeat(48));
console.log(`Engine        ${isPostgres ? 'PostgreSQL' : 'SQLite'} ${inventory.version}${isPostgres ? '' : ' (node:sqlite)'}`);
console.log(`Database      ${inventory.path}`);
console.log(`Size          ${humanBytes(inventory.sizeBytes)}`);
console.log(
  `Mode          ${config.nodeEnv} · ${isPostgres ? 'postgres' : `journal=${health.journal}`} · ` +
    `foreign_keys=${health.foreignKeys ? 'on' : 'off'}`,
);
console.log(`Integrity     ${health.integrity}`);
console.log('');

const nameWidth = Math.max(...DATABASE_TABLES.map((name) => name.length), 5);
const countWidth = 6;
console.log(`${'TABLE'.padEnd(nameWidth)}  ${'ROWS'.padStart(countWidth)}`);
console.log(`${'-'.repeat(nameWidth)}  ${'-'.repeat(countWidth)}`);
let total = 0;
for (const table of DATABASE_TABLES) {
  const count = inventory.tables[table];
  total += count;
  console.log(`${table.padEnd(nameWidth)}  ${String(count).padStart(countWidth)}`);
}
console.log(`${'-'.repeat(nameWidth)}  ${'-'.repeat(countWidth)}`);
console.log(`${'total'.padEnd(nameWidth)}  ${String(total).padStart(countWidth)}`);

const indexes = isPostgres
  ? all(
      `SELECT indexname AS name, tablename AS tbl_name
       FROM pg_indexes
       WHERE schemaname = current_schema()
       ORDER BY tablename, indexname`,
    )
  : all(
      "SELECT name, tbl_name FROM sqlite_master WHERE type = 'index' AND name NOT LIKE 'sqlite_%' ORDER BY tbl_name, name",
    );
console.log('');
console.log(`Indexes       ${indexes.length} (${indexes.map((index) => index.name).join(', ') || 'none'})`);

const newest = get(
  'SELECT id, student_name, course_title, status, created_at FROM enrollments ORDER BY created_at DESC LIMIT 1',
);
if (newest) {
  console.log(
    `Latest enrollment  ${newest.student_name} · ${newest.course_title} · ${newest.status} (${newest.created_at})`,
  );
}

const adminCount = get("SELECT COUNT(*) AS count FROM users WHERE role = 'admin' AND is_active = 1").count;
if (!adminCount) {
  console.warn('\nWarning: no active admin account. Run: npm run create-admin -- <email> <password>');
}

closeDatabase();
