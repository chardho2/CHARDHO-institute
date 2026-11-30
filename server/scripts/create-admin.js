#!/usr/bin/env node
/**
 * Create (or reset) an administrator account. Intended for a fresh production
 * database where demo accounts are disabled.
 *
 *   npm run create-admin -- admin@chardho.com 'a-long-strong-password'
 *   ADMIN_EMAIL=... ADMIN_PASSWORD=... npm run create-admin
 */
import { randomUUID } from 'node:crypto';
import { get, run, closeDatabase } from '../db.js';
import { hashPassword } from '../lib/passwords.js';

const [, , argEmail, argPassword] = process.argv;
const email = process.env.ADMIN_EMAIL || argEmail;
const password = process.env.ADMIN_PASSWORD || argPassword;
const name = process.env.ADMIN_NAME || 'Campus Administrator';

if (!email || !password) {
  console.error('Usage: npm run create-admin -- <email> <password>');
  console.error('   or: ADMIN_EMAIL=... ADMIN_PASSWORD=... npm run create-admin');
  process.exit(1);
}
if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) {
  console.error('[create-admin] That email address does not look valid.');
  process.exit(1);
}
if (password.length < 10) {
  console.error('[create-admin] Use a password of at least 10 characters.');
  process.exit(1);
}

const existing = get('SELECT * FROM users WHERE email = ? COLLATE NOCASE', email);
const timestamp = new Date().toISOString();

if (existing) {
  if (existing.role !== 'admin') {
    console.error(`[create-admin] ${email} already belongs to a ${existing.role} account.`);
    process.exit(1);
  }
  run(
    'UPDATE users SET password_hash = ?, is_active = 1, updated_at = ? WHERE id = ?',
    hashPassword(password),
    timestamp,
    existing.id,
  );
  run('UPDATE sessions SET revoked_at = ? WHERE user_id = ? AND revoked_at IS NULL', timestamp, existing.id);
  console.log(`[create-admin] Password reset for admin ${email}.`);
} else {
  run(
    `INSERT INTO users (id, role, name, email, password_hash, is_active, created_at, updated_at)
     VALUES (?, 'admin', ?, ?, ?, 1, ?, ?)`,
    randomUUID(),
    name,
    email,
    hashPassword(password),
    timestamp,
    timestamp,
  );
  console.log(`[create-admin] Created admin ${email}.`);
}

closeDatabase();
