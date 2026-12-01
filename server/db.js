/**
 * Database facade.
 *
 * The API uses one small synchronous query surface (`all`, `get`, `run`,
 * `transaction`). SQLite remains the default; setting DATABASE_URL selects the
 * PostgreSQL adapter, which preserves the same surface for every route.
 */
import config from './config.js';

const adapter = config.dbEngine === 'postgres'
  ? await import('./db/postgres.js')
  : await import('./db/sqlite.js');

export const engine = adapter.engine;
export const db = adapter.db ?? null;
export const all = adapter.all;
export const get = adapter.get;
export const run = adapter.run;
export const transaction = adapter.transaction;
export const closeDatabase = adapter.closeDatabase;

export default adapter.db ?? adapter;
