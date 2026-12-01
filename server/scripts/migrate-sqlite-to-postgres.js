#!/usr/bin/env node
/**
 * Copy a local SQLite database into the PostgreSQL database at DATABASE_URL.
 *
 * The target tables are created automatically by server/db.js. Existing target
 * rows are replaced, so pass --force when the target is not empty.
 *
 *   DATABASE_URL=postgresql://... npm run db:migrate-pg
 *   DATABASE_URL=postgresql://... npm run db:migrate-pg -- --force
 */
import { existsSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import config from '../config.js';
import { get, run, transaction, closeDatabase } from '../db.js';

if (config.dbEngine !== 'postgres' || !config.databaseUrl) {
  console.error('[migrate] Set DATABASE_URL to the PostgreSQL target first.');
  process.exit(1);
}
if (config.dbPath === ':memory:' || !existsSync(config.dbPath)) {
  console.error(`[migrate] SQLite source not found at ${config.dbPath}`);
  process.exit(1);
}

const COPY_ORDER = [
  'users',
  'courses',
  'faculty',
  'announcements',
  'class_sessions',
  'enrollments',
  'enquiries',
  'certificates',
  'faculty_notes',
  'guidance_leads',
  'student_documents',
  'attendance',
  'sessions',
  'otp_codes',
];

const force = process.argv.includes('--force');
const targetUsers = get('SELECT COUNT(*) AS count FROM users').count;
if (targetUsers > 0 && !force) {
  console.error(
    `[migrate] The PostgreSQL target already has ${targetUsers} users. ` +
      'Re-run with --force to replace its contents.',
  );
  closeDatabase();
  process.exit(1);
}

const source = new DatabaseSync(config.dbPath);
const sourceTables = new Set(
  source.prepare("SELECT name FROM sqlite_master WHERE type = 'table'").all().map((row) => row.name),
);
const tables = COPY_ORDER.filter((table) => sourceTables.has(table));
const rowsByTable = Object.fromEntries(
  tables.map((table) => [table, source.prepare(`SELECT * FROM ${table}`).all()]),
);
const total = Object.values(rowsByTable).reduce((sum, rows) => sum + rows.length, 0);

console.log(`[migrate] ${config.dbPath} → ${config.postgresTarget} (${total} rows)`);

transaction(() => {
  for (const table of [...tables].reverse()) {
    run(`TRUNCATE TABLE ${table} RESTART IDENTITY CASCADE`);
  }
  for (const table of tables) {
    const rows = rowsByTable[table];
    if (!rows.length) continue;
    for (const row of rows) {
      const columns = Object.keys(row);
      const quoted = columns.map((column) => `"${column.replaceAll('"', '""')}"`).join(', ');
      const placeholders = columns.map(() => '?').join(', ');
      run(
        `INSERT INTO ${table} (${quoted}) VALUES (${placeholders})`,
        ...columns.map((column) => row[column]),
      );
    }
    console.log(`[migrate] ${table.padEnd(20)} ${rows.length}`);
  }
  // otp_codes.id is an identity column; move its sequence past imported ids.
  get(
    `SELECT setval(
       pg_get_serial_sequence('otp_codes', 'id'),
       GREATEST(COALESCE((SELECT MAX(id) FROM otp_codes), 1), 1),
       (SELECT COUNT(*) > 0 FROM otp_codes)
     ) AS value`,
  );
});

for (const table of tables) {
  const expected = rowsByTable[table].length;
  const actual = get(`SELECT COUNT(*) AS count FROM ${table}`).count;
  if (actual !== expected) {
    console.error(`[migrate] ${table}: expected ${expected}, found ${actual}`);
    closeDatabase();
    source.close();
    process.exit(1);
  }
}

source.close();
closeDatabase();
console.log(`[migrate] Done. ${total} rows copied into PostgreSQL.`);
