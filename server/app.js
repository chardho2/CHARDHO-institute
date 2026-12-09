import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import express from 'express';
import helmet from 'helmet';
import cors from 'cors';
import config from './config.js';
import { get } from './db.js';
import { globalLimiter } from './middleware/rate-limit.js';
import { authenticate } from './middleware/auth.js';
import { readSessionCookie } from './lib/session-cookie.js';
import { apiNotFound, errorHandler } from './middleware/error.js';
import publicRoutes from './routes/public.js';
import authRoutes from './routes/auth.js';
import guidanceRoutes from './routes/guidance.js';
import documentRoutes from './routes/documents.js';
import studentRoutes from './routes/student.js';
import facultyRoutes from './routes/faculty.js';
import adminRoutes from './routes/admin.js';

const pkg = JSON.parse(readFileSync(resolve(config.repoRoot, 'package.json'), 'utf8'));

export function createApp() {
  const app = express();

  app.disable('x-powered-by');
  app.set('trust proxy', config.trustProxy);

  // The React bundle and its fonts are served from this origin; the only third
  // party is the Google Identity Services script behind the sign-in button.
  // Everything else stays same-origin: no plugins, no cross-origin form posts. frame-ancestors is deliberately left out so the app can run inside
  // hosted preview panels; add `frame-ancestors 'none'` at the reverse proxy if
  // clickjacking protection is required.
  app.use(
    helmet({
      contentSecurityPolicy: {
        useDefaults: false,
        directives: {
          defaultSrc: ["'self'"],
          scriptSrc: ["'self'", "'unsafe-inline'", 'https://accounts.google.com'],
          styleSrc: ["'self'", "'unsafe-inline'", 'https://accounts.google.com'],
          fontSrc: ["'self'", 'data:'],
          imgSrc: ["'self'", 'data:', 'blob:', 'https://*.gstatic.com', 'https://accounts.google.com'],
          connectSrc: ["'self'", 'https://accounts.google.com', 'https://www.googleapis.com'],
          frameSrc: ["'self'", 'https://accounts.google.com'],
          workerSrc: ["'self'", 'blob:'],
          objectSrc: ["'none'"],
          baseUri: ["'self'"],
          formAction: ["'self'"],
          manifestSrc: ["'self'"],
        },
      },
      crossOriginEmbedderPolicy: false,
      crossOriginResourcePolicy: { policy: 'cross-origin' },
      // Google's sign-in flow can use a popup; keep that opener alive while
      // still isolating the app from unrelated windows.
      crossOriginOpenerPolicy: { policy: 'same-origin-allow-popups' },
      frameguard: false,
    }),
  );

  app.use((req, res, next) => {
    res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
    res.setHeader('X-Permitted-Cross-Domain-Policies', 'none');
    // Authenticated API responses must never be cached by a shared proxy.
    // Keep static assets cacheable even though the browser sends the session
    // cookie with every same-origin request.
    if (
      req.originalUrl.startsWith('/api') &&
      (req.headers.authorization ||
        req.headers['x-chardho-token'] ||
        readSessionCookie(req))
    ) {
      res.setHeader('Cache-Control', 'no-store');
    }
    next();
  });

  if (config.corsOrigins.length) {
    app.use(
      cors({
        origin: config.corsOrigins,
        methods: ['GET', 'POST', 'PATCH', 'DELETE', 'OPTIONS'],
        allowedHeaders: [
          'Content-Type',
          'Authorization',
          'X-Document-Type',
          'X-File-Name',
          'X-Enrollment-Id',
          'X-Chardho-Client',
          'X-Chardho-Token',
        ],
        maxAge: 600,
      }),
    );
  }

  app.use(express.json({ limit: config.bodyLimit }));

  if (!config.isTest) {
    app.use((req, res, next) => {
      const startedAt = process.hrtime.bigint();
      req.log = { warn: (message) => console.warn(`[api] ${message}`) };
      res.on('finish', () => {
        const ms = Number(process.hrtime.bigint() - startedAt) / 1e6;
        if (req.originalUrl.startsWith('/api')) {
          const client = req.get('x-chardho-client');
          console.log(
            `${req.method} ${req.originalUrl} ${res.statusCode} ${ms.toFixed(1)}ms` +
              (client ? ` [${client}]` : ' [unversioned client]') +
              (req.authSource ? ` [via ${req.authSource}]` : ''),
          );
        }
      });
      next();
    });
  }

  // ------------------------------------------------------------------- API
  app.use('/api', globalLimiter);

  // Health is intentionally unauthenticated so uptime monitors keep working
  // even when the public website is behind the campus login gate.
  app.get('/api/health', (_req, res) => {
    const databaseOk = get('SELECT 1 AS ok')?.ok === 1;
    res.status(databaseOk ? 200 : 503).json({
      data: {
        status: databaseOk ? 'ok' : 'degraded',
        database: databaseOk ? 'ok' : 'unavailable',
        uptimeSeconds: Math.round(process.uptime()),
        version: pkg.version,
        env: config.nodeEnv,
      },
    });
  });

  // Login and OTP endpoints must be reachable before a session exists.
  app.use('/api/auth', authRoutes);

  // The document router authenticates every request itself, accepting either a
  // short-lived enrollment-scoped document token or a signed-in student JWT.
  // Mounting it before the site gate keeps the private upload flow working.
  app.use('/api/documents', documentRoutes);

  // Allow only explicitly public website endpoints through the site gate.
  // Role-scoped APIs remain authenticated, including /faculty/profile etc.
  app.use('/api', (req, res, next) => {
    const publicRead = req.method === 'GET' && (
      /^\/(legal|courses|timetable|faculty|announcements)\/?$/.test(req.path) ||
      /^\/courses\/[A-Za-z0-9-]+\/?$/.test(req.path) ||
      /^\/certificates\/[^/]+(?:\/qr)?\/?$/.test(req.path)
    );
    const publicWrite = req.method === 'POST' &&
      /^\/(enrollments|contact|certificates\/verify|guidance\/(recommend|ask|leads))\/?$/.test(req.path);
    if (publicRead || publicWrite) return next();
    return authenticate(req, res, next);
  });

  app.get('/api', (_req, res) => {
    res.json({
      data: {
        name: 'Chardho Aspire Institute API',
        version: pkg.version,
        status: 'ok',
        endpoints: {
          catalog: [
            'GET /api/courses',
            'GET /api/courses/:id',
            'GET /api/faculty',
            'GET /api/announcements',
            'GET /api/timetable',
          ],
          legal: ['GET /api/legal'],
          public: [
            'POST /api/enrollments',
            'POST /api/contact',
            'GET /api/certificates/:credentialId',
            'GET /api/certificates/:credentialId/qr',
            'POST /api/certificates/verify',
            'POST /api/documents/session',
          ],
          documents: [
            'GET /api/documents',
            'POST /api/documents',
            'GET /api/documents/:id/file',
            'DELETE /api/documents/:id',
          ],
          guidance: [
            'POST /api/guidance/recommend',
            'POST /api/guidance/ask',
            'POST /api/guidance/leads',
          ],
          auth: ['POST /api/auth/login', 'POST /api/auth/otp/request', 'POST /api/auth/otp/verify', 'GET /api/auth/me', 'POST /api/auth/logout'],
          student: ['GET /api/student/dashboard', 'GET /api/student/enrollments', 'GET /api/student/notes', 'GET /api/student/timetable', 'GET /api/student/attendance', 'GET /api/student/certificates', 'POST /api/student/certificates'],
          faculty: ['GET /api/faculty/profile', 'GET /api/faculty/summary', 'GET /api/faculty/notes', 'POST /api/faculty/notes', 'GET /api/faculty/timetable', 'GET /api/faculty/attendance', 'POST /api/faculty/attendance', 'GET /api/faculty/students'],
          admin: [
            'GET /api/admin/summary',
            'GET /api/admin/database',
            'GET /api/admin/enrollments',
            'PATCH /api/admin/enrollments/:id',
            'GET /api/admin/documents',
            'GET /api/admin/documents/:id/file',
            'PATCH /api/admin/documents/:id',
            'GET /api/admin/timetable',
            'POST /api/admin/timetable',
            'PATCH /api/admin/timetable/:id',
            'DELETE /api/admin/timetable/:id',
            'GET /api/admin/attendance',
            'GET /api/admin/attendance/summary',
            'POST /api/admin/attendance',
            'GET /api/admin/enquiries',
            'POST /api/admin/courses',
            'PATCH /api/admin/courses/:id',
            'DELETE /api/admin/courses/:id',
            'POST /api/admin/announcements',
            'POST /api/admin/certificates',
            'GET /api/admin/users',
            'POST /api/admin/users',
            'PATCH /api/admin/users/:id',
          ],
        },
      },
    });
  });

  // Public routers follow the explicit allowlist above; role-scoped routers enforce RBAC.
  app.use('/api/guidance', guidanceRoutes);
  app.use('/api', publicRoutes);
  app.use('/api/student', studentRoutes);
  app.use('/api/faculty', facultyRoutes);
  app.use('/api/admin', adminRoutes);

  app.use('/api', apiNotFound);

  // ------------------------------------------------------- React app (Vite build)
  const indexPath = resolve(config.webDistDir, 'index.html');

  app.get('/manifest.webmanifest', (_req, res) => {
    res.type('application/manifest+json');
    res.sendFile(resolve(config.staticDir, 'manifest.webmanifest'));
  });

  // Hashed bundles are immutable; everything else in the build is index.html.
  app.use(
    express.static(config.webDistDir, {
      index: false,
      maxAge: '1y',
      immutable: true,
      setHeaders: (res, filePath) => {
        if (filePath.endsWith('index.html')) res.setHeader('Cache-Control', 'no-cache');
      },
    }),
  );

  // Root-level brand images used by the catalog, icons and certificate preview.
  app.get(/^\/([A-Za-z0-9._-]+\.(?:png|jpe?g|webp|svg|ico|gif))$/, (req, res, next) => {
    res.sendFile(resolve(config.staticDir, req.params[0]), (err) => {
      if (err) next();
    });
  });

  // Single-page-app fallback: client-side routes such as /courses/fs-web and
  // /portal/student are handled by React Router.
  app.get(/.*/, (req, res, next) => {
    if (!req.accepts('html')) return next();
    if (!existsSync(indexPath)) {
      return res
        .status(503)
        .type('text/plain')
        .send('The React frontend is not built yet. Run `npm run build` and restart the server.');
    }
    res.set('Cache-Control', 'no-cache');
    return res.sendFile(indexPath);
  });

  app.use((req, res) => {
    res.status(404).type('text/plain').send(`Not found: ${req.method} ${req.originalUrl}`);
  });

  app.use(errorHandler);

  return app;
}

export default createApp;
