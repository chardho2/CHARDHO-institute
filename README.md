# Chardho Aspire Institute — Website + Backend

The Hindupur campus site (`index1.html`) was a single static page: courses, fees,
faculty, certificate verification, enrollments, a contact form and three portal
logins were all simulated in the browser. This repository now also contains a
real backend that serves the site and persists every one of those actions.

- **Runtime:** Node.js 22.5+ (uses the built-in `node:sqlite`)
- **Framework:** Express 4
- **Database:** SQLite (single file, WAL mode)
- **Auth:** bcrypt password hashes + JWT access tokens with revocable sessions
- **Validation:** Zod schemas on every write endpoint
- **Frontend integration:** `js/chardho-api.js` upgrades the existing demo
  handlers to API calls, and falls back to the original offline behaviour if the
  API is unreachable.

---

## Quick start

```bash
npm install
cp .env.example .env        # optional in development; sane defaults exist
npm run dev                 # or: npm start
```

Open <http://localhost:3000>. The API is served from the same origin at `/api`.

The first boot creates `server/data/chardho.db` and seeds the 13 courses, 9
faculty profiles, 3 announcements, demo enrollments, certificates and accounts.

### Demo accounts (development / demo mode only)

| Portal  | Email                 | Password     | Extra                          |
| ------- | --------------------- | ------------ | ------------------------------ |
| Student | `student@chardho.com` | `student123` | Roll ID `HDP-2026-104`, OTP `515201` |
| Faculty | `faculty@chardho.com` | `mentor123`  | Any department in the picker   |
| Admin   | `admin@chardho.com`   | `admin123`   | Campus PIN `5152`              |

These accounts are **not created when `NODE_ENV=production`** unless
`DEMO_MODE=false` is explicitly overridden. See [Going to production](#going-to-production).

---

## Project structure

```
index1.html                 The site (now served by Express, wiring via js/chardho-api.js)
manifest.webmanifest        PWA manifest (installable on Android/iOS/desktop)
icon-192.png, icon-512.png  Install icons (maskable), apple-touch-icon.png, favicons
js/chardho-api.js           Browser API client + graceful offline fallback
docs/DATABASE.md            Schema, ERD, queries, backup and engine-switch guide
server/
  index.js                  Bootstrap: seed, purge sessions, listen, graceful shutdown
  app.js                    Express app: API routers, static site, error handling
  config.js                 Environment parsing + JWT secret handling
  db.js                     SQLite connection, schema, query helpers, transactions
  schema.sql                Tables and indexes
  seed.js, seed-data.json   First-boot data extracted from the original page
  routes/                   public, auth, student, faculty, admin
  middleware/               auth, validation, rate limiting, error handling
  lib/                      passwords, tokens, OTP, IDs, serializers, errors
  scripts/                  seed extraction, DB reset, demo cohort, DB stats, admin bootstrap
tests/
  api.test.js               HTTP contract, auth, RBAC, validation, hardening
  frontend.test.js          jsdom end-to-end: real page + real API
```

---

## Multi-device support

The page is responsive (Tailwind breakpoints at 640/768/1024px) and hardened for
real devices rather than just narrow browser windows:

| Concern | Handling |
| --- | --- |
| Notched phones | `viewport-fit=cover` + `env(safe-area-inset-*)` on the utility bar, footer and toasts |
| Mobile browser chrome | dialogs size against `100dvh`, so address-bar collapse cannot clip them |
| iOS focus zoom | inputs are forced to 16px below 768px |
| Touch | 44px targets in the mobile drawer/theme button, no 300ms tap delay (`touch-action`) |
| Landscape phones | tall dialogs switch to top-aligned scrolling under 560px height |
| Small screens | the admin enrollment table scrolls horizontally (540px minimum) instead of crushing |
| Long IDs/emails | credential IDs and verify results wrap instead of overflowing |
| Tap-to-call | campus number is a `tel:` link in the header, contact page and dashboards |
| Keyboards/autofill | `inputmode` + `autocomplete` on phone, OTP, PIN, email and password fields |
| Motion sensitivity | `prefers-reduced-motion` disables animations and smooth scrolling |
| Install | PWA manifest, maskable 192/512 icons, Apple touch icon and standalone display |
| Sharing | Open Graph + Twitter cards with title, description and logo image |
| Deep links | `/?page=verify`, `/?page=student`, `/?page=courses` open that page (used by PWA shortcuts) |

The install icons are generated from `logo.png` with ImageMagick; regenerate with
the same 80% logo-on-navy composition if the brand mark changes. Tests in
`tests/responsive.test.js` fail if the viewport meta, safe-area/dvh CSS, input
hints, table scrolling, tap-to-call links or icon dimensions regress.

---

## Database

A real SQLite database ships with the backend — no separate server to install.
It is created on first boot at `server/data/chardho.db`, with 10 tables covering
accounts, sessions, OTPs, the catalog, faculty, enrollments, enquiries,
certificates and study notes. The file is git-ignored runtime state; the schema
lives in [`server/schema.sql`](server/schema.sql) and full documentation, an ERD
and example queries are in [`docs/DATABASE.md`](docs/DATABASE.md).

```bash
npm run db:stats     # engine, file size, row counts, indexes, integrity
npm run seed:demo    # add a realistic cohort: students, enrollments, certs, notes
npm run db:reset     # drop and re-seed (development only)
```

Admins can read a read-only inventory at `GET /api/admin/database`. Backups are a
single file: `sqlite3 server/data/chardho.db ".backup backup.db"`.

---

## How the frontend uses the backend

`js/chardho-api.js` loads after the page's own script. It:

1. Checks `GET /api/health` (JSON + `status: ok`, so a static host that answers
   every path with `index.html` is not mistaken for the API).
2. Replaces the demo handlers with real requests:
   - catalog hydration (courses, faculty, announcements) on page load
   - enrollment form → `POST /api/enrollments`
   - contact form → `POST /api/contact`
   - certificate verification → `GET /api/certificates/:id`
   - student / faculty / admin sign-in → `POST /api/auth/*`
   - faculty notes, admin course creation and announcements
   - admin KPIs and enrollment table → live `/api/admin/*` data
   - certificate download registers the credential so the printed ID verifies
3. Stores the JWT in `sessionStorage` and restores the session on reload.
4. If the API cannot be reached, every handler falls back to the original
   browser-only demo, so opening `index1.html` from disk still works.

Contact inputs gained `id`s (`contact-name`, `contact-phone`, `contact-message`)
so the client can read them; nothing else in the page markup changed.

---

## API reference

All responses are JSON. Success bodies use `{ "data": ... }` (lists add
`"meta"`), errors use `{ "error": { "code", "message", "details?" } }`.

### Public

| Method | Path | Description |
| ------ | ---- | ----------- |
| `GET` | `/api/health` | Liveness + database check |
| `GET` | `/api` | API index |
| `GET` | `/api/courses?category=&q=` | Published catalog |
| `GET` | `/api/courses/:id` | Course detail |
| `GET` | `/api/faculty` | Public faculty directory |
| `GET` | `/api/announcements` | Published notices |
| `POST` | `/api/enrollments` | Reserve a seat (fee computed server-side) |
| `POST` | `/api/contact` | Counseling enquiry |
| `GET` | `/api/certificates/:credentialId` | Verify a credential |
| `POST` | `/api/certificates/verify` | Verify (body: `{ credentialId }`) |

```bash
curl -X POST localhost:3000/api/enrollments \
  -H 'content-type: application/json' \
  -d '{"courseId":"fs-web","track":"With Placements","studentName":"Ravi Teja","phone":"+91 90123 45678"}'
```

Response (`201`):

```json
{
  "data": {
    "reference": "CHARDHO-ENR-7F3K2M9Q",
    "courseTitle": "Full-Stack Development",
    "track": "With Placements",
    "amount": 29999,
    "status": "pending",
    "paymentMethod": "UPI / QR"
  },
  "message": "Seat reserved for Ravi Teja in Full-Stack Development (With Placements). ..."
}
```

The client cannot choose the fee: `amount` is always read from the course record.

### Auth

| Method | Path | Description |
| ------ | ---- | ----------- |
| `POST` | `/api/auth/login` | `{ role, identifier, password, pin? }` |
| `POST` | `/api/auth/otp/request` | `{ identifier }` (email or roll ID) |
| `POST` | `/api/auth/otp/verify` | `{ identifier, code }` |
| `GET` | `/api/auth/me` | Current user (Bearer token) |
| `POST` | `/api/auth/logout` | Revokes the session |

`identifier` may be an email or, for students, a roll ID. Admin login also
requires the campus `pin`. Demo mode returns `demoCode` from the OTP request so
the published demo can be exercised without an SMS gateway.

### Student (`role: student`)

| Method | Path | Description |
| ------ | ---- | ----------- |
| `GET` | `/api/student/dashboard` | User, enrollments, certificates, notes |
| `GET` | `/api/student/enrollments` | Own enrollments |
| `GET` | `/api/student/certificates` | Own credentials |
| `GET` | `/api/student/notes` | Notes for enrolled programs |
| `POST` | `/api/student/certificates` | `{ courseId }` — issue own credential |

The certificate name is taken from the account, not the request, and the
student must be enrolled in the course.

### Faculty (`role: faculty`)

| Method | Path | Description |
| ------ | ---- | ----------- |
| `GET` | `/api/faculty/profile` | Profile + assigned courses |
| `GET` | `/api/faculty/summary` | Course / student / note counts |
| `GET` | `/api/faculty/notes` | Own notes |
| `POST` | `/api/faculty/notes` | `{ title, body?, courseId? }` |
| `DELETE` | `/api/faculty/notes/:id` | Delete own note |
| `GET` | `/api/faculty/students` | Students in the mentor's courses |

### Admin (`role: admin`)

| Method | Path | Description |
| ------ | ---- | ----------- |
| `GET` | `/api/admin/summary` | KPIs, revenue, recent enrollments |
| `GET` | `/api/admin/database` | Read-only database inventory (tables, size) |
| `GET` | `/api/admin/enrollments?status=&q=&limit=&offset=` | Enrollment register |
| `PATCH` | `/api/admin/enrollments/:id` | `{ status, notes? }` |
| `GET` | `/api/admin/enquiries` | Contact requests |
| `PATCH` | `/api/admin/enquiries/:id` | `{ status }` (`new/contacted/closed`) |
| `GET` | `/api/admin/courses` | All courses (including archived) |
| `POST` | `/api/admin/courses` | Publish a course |
| `PATCH` | `/api/admin/courses/:id` | Edit a course |
| `DELETE` | `/api/admin/courses/:id` | Archive (never hard-delete) |
| `GET`/`POST` | `/api/admin/announcements` | List / broadcast |
| `DELETE` | `/api/admin/announcements/:id` | Archive a notice |
| `GET`/`POST` | `/api/admin/certificates` | List / issue credentials |
| `PATCH` | `/api/admin/certificates/:id/revoke` | Revoke a credential |
| `GET` | `/api/admin/users` | Accounts (no password hashes) |
| `PATCH` | `/api/admin/users/:id` | `{ isActive }` — also revokes sessions |

---

## Data model

`users` → `sessions`, `otp_codes`, `enrollments`, `certificates`, `faculty_notes`.
Public content lives in `courses`, `faculty`, `announcements`; enquiries in
`enquiries`. Money is stored as whole rupees (`amount_inr`); timestamps are
ISO-8601 UTC strings. Courses are archived (`is_published = 0`) instead of being
deleted so enrollment history stays intact.

---

## Configuration

Copy `.env.example` → `.env`. Key variables:

| Variable | Default | Notes |
| -------- | ------- | ----- |
| `PORT` / `HOST` | `3000` / `0.0.0.0` | |
| `TRUST_PROXY` | `1` | Set `0` if the app is exposed directly |
| `JWT_SECRET` | dev auto-generated | **Required** (16+ chars) in production |
| `JWT_EXPIRES_IN` | `12h` | |
| `ADMIN_PIN` | `5152` | Second factor on the admin login form |
| `DB_PATH` | `server/data/chardho.db` | Must be on persistent storage |
| `DEMO_MODE` | `true` in dev, `false` in prod | Demo accounts + OTP echo |
| `CORS_ORIGIN` | same-origin only | Comma-separated extra origins |
| `RATE_*` | see `.env.example` | Global, auth and write limits |

---

## Security notes

- Passwords are bcrypt-hashed (cost 10); neither hashes nor secrets appear in
  any API response.
- Every JWT is tied to a `sessions` row, so logout, account deactivation and
  admin password resets revoke tokens immediately. Sessions expire (`12h`) and
  expired rows are purged at boot.
- Role-based middleware guards `/api/student`, `/api/faculty`, `/api/admin`;
  students can only read their own records and faculty only their own notes.
- All writes are validated with Zod and use prepared SQL statements.
- Rate limits: 600 API requests / 15 min / IP, 12 auth attempts / 15 min,
  30 public writes / hour, 120 certificate lookups / 15 min. Successful logins
  are not counted. Limits are in-memory (per process).
- Helmet is applied, but CSP is intentionally disabled because the page loads
  Tailwind, Font Awesome, Google Fonts and jsPDF from CDNs and uses inline
  handlers. `X-Frame-Options` is also relaxed so the site can run inside hosted
  preview panels; re-enable `frameguard` if you need clickjacking protection.
  Tighten both at your reverse proxy if required.
- Demo mode is a demo: the advertised demo password and OTP (`515201`) are
  intentionally public. Always run production with `DEMO_MODE=false`.
- `TRUST_PROXY=1` is correct behind Render/Fly/Cloudflare/Nginx. Never set it
  higher than the number of proxies actually in front of the app.

---

## Going to production

1. `NODE_ENV=production`, `JWT_SECRET=<long random>` (the process refuses to
   boot without it), `DEMO_MODE=false`.
2. Provide an admin:
   ```bash
   ADMIN_EMAIL=director@chardho.com ADMIN_PASSWORD='long-strong-password' npm run create-admin
   ```
   (Or set `ADMIN_EMAIL`/`ADMIN_PASSWORD` before the first boot on an empty DB.)
3. Put the SQLite file (`DB_PATH`) on a persistent volume and back it up with
   `sqlite3 chardho.db ".backup backup.db"` (or snapshot the volume).
4. Run behind TLS with a process manager (`systemd`, `pm2`, Docker, or the
   platform's Node runtime). Health check: `GET /api/health`.
5. Where structural changes are expected at scale, move to Postgres: only
   `server/db.js` and the SQL dialect need to change; the API surface stays.

```bash
# Example systemd unit body
ExecStart=/usr/bin/node --disable-warning=ExperimentalWarning /srv/chardho/server/index.js
EnvironmentFile=/srv/chardho/.env
Restart=always
```

---

## Tests

```bash
npm test
```

51 tests, split across:

- `tests/api.test.js` — health, catalog/filters, database inventory, enrollment fee integrity,
  validation, contact, certificate verification/revocation, password + OTP login,
  logout revocation, student/faculty/admin RBAC, course CRUD, announcements,
  admin metrics, error envelopes, static serving.
- `tests/frontend.test.js` — loads the real `index1.html` in jsdom against a
  live server and drives the actual forms: catalog hydration, contact submit,
  certificate verification, student login, enrollment, admin course/announcement
  publishing, faculty note publishing, plus the offline fallback.
- `tests/responsive.test.js` — device readiness: viewport/safe-area metadata,
  PWA manifest and icon dimensions, dialog `dvh` handling, touch targets,
  iOS input zoom, table scrolling, tap-to-call links and deep-link handling.

Tests use an in-memory database and a throwaway JWT secret; they never touch
`server/data/chardho.db`.

---

## Maintenance

```bash
npm run db:stats       # inspect tables, row counts, size, integrity
npm run seed:demo      # add the demo cohort (students, enrollments, notes)
npm run db:reset       # drop and re-seed the local database (dev only)
npm run extract:seed   # re-extract courses/faculty/etc. from index1.html
npm run create-admin -- <email> <password>
```

---

## What is intentionally not included

- **Payments:** enrollment records a seat reservation with a `pending` status;
  connect Razorpay/Stripe and set `verified` from the webhook (the admin endpoint
  already allows it).
- **SMS/email delivery:** `POST /api/auth/otp/request` generates and logs the
  code; plug in an SMS provider there. Contact/enrollment notifications are
  stored but not sent.
- **Multi-instance scaling / managed database:** SQLite and in-memory rate
  limits assume one process. Migrate to Postgres + a shared limiter store when
  you need horizontal scaling.
- **File uploads:** course images are URLs (as the admin form already expects).
