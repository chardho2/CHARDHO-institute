import { readFileSync, mkdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { DatabaseSync } from 'node:sqlite';
import config from './config.js';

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

const schema = readFileSync(resolve(serverDir, 'schema.sql'), 'utf8');
db.exec(schema);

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

export default db;
