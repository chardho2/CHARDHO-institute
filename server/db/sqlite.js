import { readFileSync, mkdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { DatabaseSync } from 'node:sqlite';
import config from '../config.js';

const serverDir = dirname(fileURLToPath(import.meta.url));

if (config.dbPath !== ':memory:') {
  mkdirSync(dirname(config.dbPath), { recursive: true });
}

export const db = new DatabaseSync(config.dbPath);

db.exec('PRAGMA foreign_keys = ON;');
if (config.dbPath !== ':memory:') {
  db.exec('PRAGMA journal_mode = WAL;');
  db.exec('PRAGMA synchronous = NORMAL;');
}

const schema = readFileSync(resolve(serverDir, '..', 'schema.sql'), 'utf8');
db.exec(schema);

/**
 * Idempotent column additions for databases created before a feature landed.
 * `CREATE TABLE IF NOT EXISTS` never alters an existing table, so policy
 * consent columns are added here once and then left alone.
 */
function ensureColumn(table, column, definition) {
  const columns = db.prepare(`PRAGMA table_info(${table})`).all();
  if (!columns.some((entry) => entry.name === column)) {
    db.exec(`ALTER TABLE ${table} ADD COLUMN ${column} ${definition}`);
  }
}

ensureColumn('enrollments', 'terms_accepted_at', 'TEXT');
ensureColumn('enrollments', 'policy_version', 'TEXT');
ensureColumn('enquiries', 'consent_at', 'TEXT');
ensureColumn('enquiries', 'policy_version', 'TEXT');
ensureColumn('guidance_leads', 'consent_at', 'TEXT');
ensureColumn('guidance_leads', 'policy_version', 'TEXT');
ensureColumn('enrollments', 'qualification_level', 'TEXT');
ensureColumn('enrollments', 'qualification_institution', 'TEXT');
ensureColumn('enrollments', 'qualification_year', 'INTEGER');
ensureColumn('certificates', 'serial_no', 'TEXT');

// Serial numbers are added for older databases in seed.js after the schema is
// applied. The unique index allows pre-existing NULLs until that backfill runs.
db.exec('CREATE UNIQUE INDEX IF NOT EXISTS idx_certificates_serial ON certificates(serial_no);');

const statements = new Map();
function prepare(sql) {
  let statement = statements.get(sql);
  if (!statement) {
    statement = db.prepare(sql);
    statements.set(sql, statement);
  }
  return statement;
}

/** Run a statement and return all rows. */
export function all(sql, ...params) {
  return prepare(sql).all(...params);
}

/** Run a statement and return the first row or null. */
export function get(sql, ...params) {
  return prepare(sql).get(...params) ?? null;
}

/** Run a mutating statement. */
export function run(sql, ...params) {
  return prepare(sql).run(...params);
}

/** Execute a function inside a transaction. */
export function transaction(fn) {
  db.exec('BEGIN IMMEDIATE');
  try {
    const result = fn();
    db.exec('COMMIT');
    return result;
  } catch (err) {
    db.exec('ROLLBACK');
    throw err;
  }
}

export function closeDatabase() {
  statements.clear();
  db.close();
}

export const engine = 'sqlite';

export default db;
