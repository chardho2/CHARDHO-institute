#!/usr/bin/env node
/**
 * Inspect the installed database: engine, file, size, tables, row counts,
 * indexes and integrity. Read-only.
 *
 * Usage: npm run db:stats
 */
import { statSync } from 'node:fs';
import config from '../config.js';
import { all, get } from '../db.js';

const TABLES = [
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
  'class_sessions',
  'attendance',
  'student_documents',
];

function humanBytes(bytes) {
  if (bytes == null) return 'n/a';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function fileSize(path) {
  try {
    return statSync(path).size;
  } catch {
    return null;
  }
}

const version = get('SELECT sqlite_version() AS version').version;
const integrity = get('PRAGMA integrity_check').integrity_check;
const journal = get('PRAGMA journal_mode').journal_mode;
const foreignKeys = get('PRAGMA foreign_keys').foreign_keys;

console.log('Chardho Aspire Institute — database');
console.log('='.repeat(48));
console.log(`Engine        SQLite ${version} (node:sqlite)`);
console.log(`File          ${config.dbPath}`);
console.log(`Size          ${humanBytes(fileSize(config.dbPath))}`);
console.log(`Mode          ${config.nodeEnv} · journal=${journal} · foreign_keys=${foreignKeys ? 'on' : 'off'}`);
console.log(`Integrity     ${integrity}`);
console.log('');

const nameWidth = Math.max(...TABLES.map((name) => name.length), 5);
const countWidth = 6;
console.log(`${'TABLE'.padEnd(nameWidth)}  ${'ROWS'.padStart(countWidth)}`);
console.log(`${'-'.repeat(nameWidth)}  ${'-'.repeat(countWidth)}`);
let total = 0;
for (const table of TABLES) {
  const { count } = get(`SELECT COUNT(*) AS count FROM ${table}`);
  total += count;
  console.log(`${table.padEnd(nameWidth)}  ${String(count).padStart(countWidth)}`);
}
console.log(`${'-'.repeat(nameWidth)}  ${'-'.repeat(countWidth)}`);
console.log(`${'total'.padEnd(nameWidth)}  ${String(total).padStart(countWidth)}`);

const indexes = all(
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
