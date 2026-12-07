import { existsSync, mkdirSync, readFileSync, writeFileSync, chmodSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { randomBytes } from 'node:crypto';

const serverDir = dirname(fileURLToPath(import.meta.url));
export const repoRoot = resolve(serverDir, '..');

// Load a local .env if present (Node's built-in loader, no dotenv dependency).
const envFile = resolve(repoRoot, '.env');
if (existsSync(envFile)) {
  try {
    process.loadEnvFile(envFile);
  } catch (err) {
    console.warn(`[config] Could not read ${envFile}: ${err.message}`);
  }
}

const nodeEnv = process.env.NODE_ENV || 'development';
const isProduction = nodeEnv === 'production';
const isTest = nodeEnv === 'test';

const bool = (value, fallback) => {
  if (value === undefined) return fallback;
  return ['1', 'true', 'yes', 'on'].includes(String(value).toLowerCase());
};
const int = (value, fallback) => {
  const parsed = Number.parseInt(value, 10);
  return Number.isFinite(parsed) ? parsed : fallback;
};

const dataDir = resolve(serverDir, 'data');

/**
 * Resolve the JWT signing secret.
 * In production a strong secret is mandatory: we refuse to boot with the
 * default. In development we generate one once and persist it (0600) so that
 * sessions survive a restart.
 */
function resolveJwtSecret() {
  if (process.env.JWT_SECRET && process.env.JWT_SECRET.length >= 16) {
    return process.env.JWT_SECRET;
  }
  if (isProduction) {
    throw new Error(
      'JWT_SECRET must be set to a value of at least 16 characters in production.',
    );
  }
  mkdirSync(dataDir, { recursive: true });
  const secretFile = resolve(dataDir, '.jwt-secret');
  if (existsSync(secretFile)) {
    const stored = readFileSync(secretFile, 'utf8').trim();
    if (stored.length >= 16) return stored;
  }
  const generated = randomBytes(48).toString('hex');
  writeFileSync(secretFile, generated, { mode: 0o600 });
  try {
    chmodSync(secretFile, 0o600);
  } catch {
    /* best effort on platforms without POSIX modes */
  }
  console.warn('[config] Generated a development JWT secret at server/data/.jwt-secret');
  return generated;
}

const dbPath = process.env.DB_PATH || resolve(dataDir, 'chardho.db');

// PostgreSQL is opt-in. Setting DATABASE_URL switches every query helper to a
// pg pool; otherwise the zero-install SQLite file remains the default.
// Tests default to in-memory SQLite even if the developer has DATABASE_URL
// exported. `npm run test:pg` passes TEST_DATABASE_URL explicitly.
const testDatabaseUrl = (process.env.TEST_DATABASE_URL || '').trim();
const databaseUrl = isTest ? testDatabaseUrl : (process.env.DATABASE_URL || '').trim();
const dbEngine = (process.env.DB_ENGINE || (databaseUrl ? 'postgres' : 'sqlite')).toLowerCase();
if (!['sqlite', 'postgres'].includes(dbEngine)) {
  throw new Error("DB_ENGINE must be 'sqlite' or 'postgres'");
}
if (dbEngine === 'postgres' && !databaseUrl) {
  throw new Error('DB_ENGINE=postgres requires DATABASE_URL to be set');
}

function postgresTarget(url) {
  if (!url) return null;
  try {
    const parsed = new URL(url);
    return `${parsed.hostname}${parsed.port ? `:${parsed.port}` : ''}/${parsed.pathname.replace(/^\//, '')}`;
  } catch {
    return 'configured PostgreSQL';
  }
}

function resolvePostgresSsl(url) {
  if (!url) return undefined;
  let urlMode = null;
  try {
    urlMode = new URL(url).searchParams.get('sslmode');
  } catch {
    /* a keyword/value connection string; PGSSLMODE still applies */
  }
  const mode = (process.env.PGSSLMODE || urlMode || '').toLowerCase();
  if (!mode || mode === 'disable') return undefined;
  const strict = ['verify-ca', 'verify-full'].includes(mode) || bool(process.env.PGSSL_STRICT, false);
  return { rejectUnauthorized: strict };
}

export const config = Object.freeze({
  nodeEnv,
  isProduction,
  isTest,
  port: int(process.env.PORT, 3000),
  host: process.env.HOST || '0.0.0.0',
  trustProxy: int(process.env.TRUST_PROXY, 1),

  dbPath,
  dbEngine,
  databaseUrl,
  postgresSsl: resolvePostgresSsl(databaseUrl),
  postgresTarget: postgresTarget(databaseUrl),
  // Private admission documents live beside the database, outside the web root.
  documentsDir: resolve(
    repoRoot,
    process.env.DOCUMENTS_DIR || resolve(dataDir, isTest ? 'documents-test' : 'documents'),
  ),
  repoRoot,
  // Brand images, icons and the manifest live at the repo root.
  staticDir: repoRoot,
  // The React frontend (Vite) builds into web/site; Express serves it with SPA fallback.
  webDistDir: resolve(repoRoot, 'web/site'),

  jwtSecret: resolveJwtSecret(),
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || '12h',
  jwtIssuer: 'chardho-api',
  jwtAudience: 'chardho-portal',

  // The campus PIN shown in the existing admin login form.
  adminPin: process.env.ADMIN_PIN || '5152',

  // Demo mode keeps the institute's published demo credentials working and
  // returns OTPs in the API response instead of sending SMS.
  demoMode: bool(process.env.DEMO_MODE, !isProduction),
  demoOtp: process.env.DEMO_OTP || '515201',

  // Google Identity Services client ID (public). When set, the login screen
  // offers "Continue with Google" and the API verifies the returned ID token.
  googleClientId: (process.env.GOOGLE_CLIENT_ID || '').trim(),

  // Canonical public origin used in certificate QR codes. Falls back to the
  // request host, which is correct for same-origin deployments.
  publicSiteUrl: (process.env.PUBLIC_SITE_URL || '').replace(/\/$/, ''),

  corsOrigins: (process.env.CORS_ORIGIN || '')
    .split(',')
    .map((origin) => origin.trim())
    .filter(Boolean),

  bodyLimit: process.env.BODY_LIMIT || '100kb',

  rateLimits: {
    globalWindowMs: int(process.env.RATE_GLOBAL_WINDOW_MS, 15 * 60 * 1000),
    globalMax: int(process.env.RATE_GLOBAL_MAX, 600),
    authWindowMs: int(process.env.RATE_AUTH_WINDOW_MS, 15 * 60 * 1000),
    authMax: int(process.env.RATE_AUTH_MAX, 12),
    writeWindowMs: int(process.env.RATE_WRITE_WINDOW_MS, 60 * 60 * 1000),
    writeMax: int(process.env.RATE_WRITE_MAX, 30),
  },
});

export default config;
