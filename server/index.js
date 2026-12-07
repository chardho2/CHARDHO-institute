import { mkdirSync } from 'node:fs';
import config from './config.js';
import { createApp } from './app.js';
import { closeDatabase, get } from './db.js';
import { seedDatabase, DEMO_ACCOUNTS } from './seed.js';
import { purgeExpiredSessions } from './lib/tokens.js';

// Private admission documents live outside the web root; ensure the directory
// exists (and is owner-only on POSIX) even before the first upload.
mkdirSync(config.documentsDir, { recursive: true, mode: 0o700 });

const result = seedDatabase();
if (result.seeded) {
  console.log(
    `[seed] Database initialised: ${result.courses} courses, ${result.faculty} faculty, ` +
      `${result.announcements} announcements.`,
  );
}
purgeExpiredSessions();

const activeAdmins = get("SELECT COUNT(*) AS count FROM users WHERE role = 'admin' AND is_active = 1").count;
if (!activeAdmins) {
  console.warn(
    '[seed] No active admin account. Create one with:\n' +
      "       npm run create-admin -- you@example.com 'a-long-strong-password'",
  );
}

const app = createApp();
const server = app.listen(config.port, config.host, () => {
  console.log(`[chardho] API + site listening on http://${config.host}:${config.port} (${config.nodeEnv})`);
  if (config.demoMode) {
    console.log(
      `[demo] Student: ${DEMO_ACCOUNTS.student.email} / ${DEMO_ACCOUNTS.student.password} ` +
        `(mobile ${DEMO_ACCOUNTS.student.phone}, roll ${DEMO_ACCOUNTS.student.rollNo})`,
    );
    console.log(
      `[demo] Faculty: ${DEMO_ACCOUNTS.faculty.email} / ${DEMO_ACCOUNTS.faculty.password} ` +
        `(mobile ${DEMO_ACCOUNTS.faculty.phone})`,
    );
    console.log(
      `[demo] Admin:   ${DEMO_ACCOUNTS.admin.email} / ${DEMO_ACCOUNTS.admin.password} ` +
        `(mobile ${DEMO_ACCOUNTS.admin.phone}) · PIN ${config.adminPin}`,
    );
  }
});

function shutdown(signal) {
  console.log(`\n[chardho] ${signal} received, shutting down…`);
  server.close(() => {
    closeDatabase();
    process.exit(0);
  });
  setTimeout(() => process.exit(1), 10_000).unref();
}

process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));

export default server;
