import { statSync } from 'node:fs';
import config from '../config.js';
import { get } from '../db.js';

export const DATABASE_TABLES = [
  'users',
  'sessions',
  'otp_codes',
  'courses',
  'faculty',
  'announcements',
  'enrollments',
  'enquiries',
  'certificates',
  'faculty_notes',
  'guidance_leads',
  'student_documents',
  'class_sessions',
  'attendance',
];

/** Read-only inventory shared by the admin API and the db:stats script. */
export function databaseInventory() {
  const tables = {};
  for (const table of DATABASE_TABLES) {
    tables[table] = get(`SELECT COUNT(*) AS count FROM ${table}`).count;
  }

  if (config.dbEngine === 'postgres') {
    const version = get('SHOW server_version').server_version;
    const database = get(
      'SELECT current_database() AS name, pg_database_size(current_database()) AS size_bytes',
    );
    return {
      engine: 'postgres',
      version,
      path: `postgresql://${config.postgresTarget}`,
      database: database.name,
      sizeBytes: database.size_bytes,
      tables,
    };
  }

  let sizeBytes = null;
  if (config.dbPath !== ':memory:') {
    try {
      sizeBytes = statSync(config.dbPath).size;
    } catch {
      sizeBytes = null;
    }
  }
  return {
    engine: 'sqlite',
    version: get('SELECT sqlite_version() AS version').version,
    path: config.dbPath,
    sizeBytes,
    tables,
  };
}

/** Engine-specific health details used by `npm run db:stats`. */
export function databaseHealth() {
  if (config.dbEngine === 'postgres') {
    const ok = get('SELECT 1 AS ok')?.ok === 1;
    return { integrity: ok ? 'ok' : 'failed', journal: null, foreignKeys: true };
  }
  return {
    integrity: get('PRAGMA integrity_check').integrity_check,
    journal: get('PRAGMA journal_mode').journal_mode,
    foreignKeys: Boolean(get('PRAGMA foreign_keys').foreign_keys),
  };
}

