import { Worker, MessageChannel, receiveMessageOnPort } from 'node:worker_threads';
import { fileURLToPath } from 'node:url';
import config from '../config.js';
import { toPostgresSql } from './postgres-sql.js';

const READY_TIMEOUT_MS = 45_000;
const QUERY_TIMEOUT_MS = 60_000;


const readyChannel = new MessageChannel();
const readySab = new SharedArrayBuffer(4);
const readyFlag = new Int32Array(readySab);

const worker = new Worker(new URL('./postgres-worker.js', import.meta.url), {
  workerData: {
    connectionString: config.databaseUrl,
    ssl: config.postgresSsl,
    schemaPath: fileURLToPath(new URL('../schema.sql', import.meta.url)),
    readyPort: readyChannel.port2,
    readySab,
  },
  transferList: [readyChannel.port2],
});
worker.unref();

let workerFailure = null;
worker.on('error', (error) => { workerFailure = error; });

const readyStatus = Atomics.wait(readyFlag, 0, 0, READY_TIMEOUT_MS);
const readyPacket = readyStatus === 'timed-out' ? undefined : receiveMessageOnPort(readyChannel.port1)?.message;

if (readyStatus === 'timed-out' || !readyPacket?.ok) {
  try { await worker.terminate(); } catch { /* ignore */ }
  const detail = readyPacket?.error || workerFailure?.message || 'Timed out while opening the database';
  throw new Error(
    `[db] PostgreSQL is not reachable: ${detail}\n` +
      '      Check DATABASE_URL, that the server is running, and that SSL settings match your provider.',
  );
}

let currentTransaction = null;
let closed = false;

/** Block until the worker has executed one operation. */
function call(op, sql = '', params = [], tx = currentTransaction) {
  if (closed) throw new Error('The database connection is closed');
  const { port1, port2 } = new MessageChannel();
  const sab = new SharedArrayBuffer(4);
  const flag = new Int32Array(sab);

  worker.postMessage({ op, sql, params, tx, port: port2, sab }, [port2]);
  const status = Atomics.wait(flag, 0, 0, QUERY_TIMEOUT_MS);
  const packet = status === 'timed-out' ? undefined : receiveMessageOnPort(port1)?.message;

  if (status === 'timed-out') {
    try { worker.terminate(); } catch { /* ignore */ }
    closed = true;
    throw new Error('[db] PostgreSQL query timed out');
  }
  if (!packet) {
    throw new Error(workerFailure?.message || '[db] PostgreSQL worker stopped unexpectedly');
  }
  if (!packet.ok) {
    const error = new Error(packet.error || 'PostgreSQL query failed');
    if (packet.code) error.code = packet.code;
    if (packet.detail) error.detail = packet.detail;
    throw error;
  }
  return packet.result;
}

/** Run a statement and return all rows. */
export function all(sql, ...params) {
  return call('query', toPostgresSql(sql), params).rows;
}

/** Run a statement and return the first row or null. */
export function get(sql, ...params) {
  return call('query', toPostgresSql(sql), params).rows[0] ?? null;
}

/** Run a mutating statement. */
export function run(sql, ...params) {
  const result = call('query', toPostgresSql(sql), params);
  return { changes: result.rowCount ?? 0, lastInsertRowid: null };
}

/** Execute a callback inside one PostgreSQL transaction. */
export function transaction(fn) {
  if (currentTransaction) throw new Error('Nested database transactions are not supported');
  const { txId } = call('begin');
  currentTransaction = txId;
  try {
    const result = fn();
    call('commit', '', [], txId);
    return result;
  } catch (error) {
    try { call('rollback', '', [], txId); } catch { /* connection already failed */ }
    throw error;
  } finally {
    currentTransaction = null;
  }
}

export function closeDatabase() {
  if (closed) return;
  try { call('close'); } catch { /* ignore */ }
  closed = true;
  try { worker.terminate(); } catch { /* ignore */ }
}

export const engine = 'postgres';

export default { engine, all, get, run, transaction, closeDatabase };
