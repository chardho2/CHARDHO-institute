# Chardho Aspire Institute — React site + campus API

The Hindupur campus platform: a **React 19 + Vite** frontend (premium light/dark
design, installable PWA) on top of a real **Express + SQLite** backend that
persists the catalog, faculty, enrollments, certificates, enquiries, notes and
the three role portals.

- **Frontend:** React 19, React Router 7, Vite 8, Tailwind CSS 4, lucide-react,
  jsPDF (lazy-loaded for syllabus and certificate PDFs)
- **Guidance:** a rule-based recommendation engine + auto-reply assistant served
  by the API, with lead capture for the admissions team
- **Runtime:** Node.js 22.5+ (uses the built-in `node:sqlite`)
- **Backend:** Express 4, Zod validation on every write
- **Database:** SQLite (single file, WAL mode, 11 tables)
- **Auth:** bcrypt password hashes + JWT access tokens with revocable sessions,
  HMAC-hashed OTPs, campus PIN for admin
- **Serving:** Express serves the Vite build (`web/site`) with SPA fallback, so
  `/courses/fs-web`, `/verify` and `/portal/student` are real URLs

---

## Quick start

```bash
npm install
cp .env.example .env          # optional in development; sane defaults exist
npm run dev:api               # terminal 1 — API + database on :3000
npm run dev                   # terminal 2 — Vite dev server on :5173 (proxies /api)
```

Open <http://localhost:5173>. For a single-origin production-style run:

```bash
npm start                     # builds the React app, then serves it + /api on :3000
```

The first boot creates `server/data/chardho.db` and seeds the 13 courses, 9
faculty profiles, 3 announcements, demo enrollments, certificates and accounts.

### Demo accounts (development / demo mode only)

| Portal  | Email                 | Password     | Extra                                 |
| ------- | --------------------- | ------------ | ------------------------------------- |
| Student | `student@chardho.com` | `student123` | Roll ID `HDP-2026-104`, OTP `515201`  |
| Faculty | `faculty@chardho.com` | `mentor123`  | Assigned to the Full-Stack programs   |
| Admin   | `admin@chardho.com`   | `admin123`   | Campus PIN `5152`                     |

These accounts are **not created when `NODE_ENV=production`** unless
`DEMO_MODE=false` is explicitly overridden. See [Going to production](#going-to-production).

---

## Pages

| Route | What it does |
| ----- | ------------ |
| `/` | Hero, live noticeboard, featured programs, outcomes, FAQ, campus CTA |
| `/courses` | Full catalog with search and category filters |
| `/courses/:id` | Syllabus, dual fee tracks, seat reservation, syllabus PDF |
| `/faculty` | Public mentor directory from the database |
| `/verify` | Public credential registry (`?credential=CHARDHO-…` deep links) |
| `/contact` | Counselling request form + campus details |
| `/guidance` | 5-question fit check → ranked programs, fee tracks and advisor callback |
| `/terms` | Terms & Conditions (admissions, conduct, certificates, placement support) |
| `/fee-policy` | Fee & Refund Policy (two fee tracks, instalments, refund tiers, scholarships) |
| `/privacy` | Privacy & Security notice (data collected, controls, retention, rights) |
| `/portals` | Portal chooser |
| `/portal/student` | Sign in (password or OTP) → dashboard, notes, certificates |
| `/portal/faculty` | Sign in → publish notes, batch students, profile |
| `/portal/admin` | Password + PIN → KPIs, enrollments, catalog, certificates, enquiries, database |

The three dashboards are protected by role: a signed-in student opening the admin
portal sees an explanation rather than any administrative data.

---

## Project structure

```
web/                        React frontend (Vite root)
  index.html                Document shell: metadata, fonts, theme bootstrap
  vite.config.js            Root web/, build → web/site, /api proxy, allowed hosts
  src/
    main.jsx                Providers + BrowserRouter + mount
    App.jsx                 Route table
    index.css               Tailwind v4 theme tokens, dark variant, components
    components/             Header, Footer, Layout, UI kit, cards, modals, assistant
    context/                Theme, Toast and Auth providers
    lib/                    API client, hooks, formatters, PDF generators
    pages/                  Home, Courses, Detail, Guidance, Faculty, Verify, Contact, Legal…
    pages/portals/          Student, Faculty and Admin workspaces
manifest.webmanifest        PWA manifest (installable on Android/iOS/desktop)
icon-192.png, icon-512.png  Install icons (incl. maskable), apple-touch-icon, favicons
*.webp, *.png               Course and brand imagery served from the repo root
docs/DATABASE.md            Schema, ERD, queries, backup and engine-switch guide
server/
  index.js                  Bootstrap: seed, purge sessions, listen, shutdown
  app.js                    Express app: API routers, React build + SPA fallback
  config.js                 Environment parsing, JWT secret, webDistDir
  db.js                     SQLite connection, schema, query helpers, transactions
  schema.sql                Tables and indexes
  seed.js, seed-data.json   First-boot campus catalog
  routes/                   public, auth, student, faculty, admin
  middleware/               auth, validation, rate limiting, error handling
  lib/                      guidance engine, passwords, tokens, OTP, IDs, serializers
  scripts/                  DB reset, demo cohort, DB stats, admin bootstrap
tests/
  api.test.js               HTTP contract, auth, RBAC, validation, static serving
  frontend.test.js          React build, routing, API wiring, a11y, PWA checks
```

---

## Design system

The UI is built as a small design system rather than page-by-page CSS:

- **Tokens** in `web/src/index.css` (`@theme`): brand indigo, cyan accent, gold,
  a dedicated near-black `ink` scale, Inter for UI and Sora for display.
- **Dark mode** via a `.dark` class on `<html>`; the saved theme is applied by an
  inline script before first paint so there is no flash. The toggle lives in the
  header on every device.
- **Components:** gradient primary / secondary / gold buttons, badges, stat
  cards, skeletons with shimmer, empty states, glass sticky header, focus-trapped
  dialogs, toast stack, reveal animations.
- **Course cards** show both fee tracks side by side; the detail page explains
  what each track includes and carries the chosen track into the enrollment modal.
- **Loading and failure states** exist for every fetch (skeletons or retry copy),
  plus an error boundary that keeps the rest of the site usable.

### Devices and accessibility

| Concern | Handling |
| --- | --- |
| Notched phones | `viewport-fit=cover` + `env(safe-area-inset-*)` on bars, toasts, footer |
| Mobile browser chrome | dialogs use `100dvh`, so the address bar cannot clip them |
| iOS focus zoom | inputs are forced to 16px below 768px |
| Touch | 44px nav targets, full-width mobile CTAs, no hover-only actions |
| Landscape phones | dialogs fall back to top-aligned scrolling under short heights |
| Data tables | admin tables scroll horizontally instead of crushing columns |
| Long IDs/emails | credential IDs and emails wrap (`break-word`) instead of overflowing |
| Tap-to-call | `tel:+919492620142` in the utility bar, footer, contact and dashboards |
| Keyboards/autofill | `inputmode` + `autocomplete` on phone, OTP, PIN, email, password |
| Keyboard use | visible focus rings, skip link, Escape/Tab handling in dialogs |
| Screen readers | labelled controls, `aria-live` toasts, `aria-current` nav, dialog roles |
| Motion sensitivity | `prefers-reduced-motion` disables animation and smooth scrolling |
| Install | standalone manifest, maskable icons, Apple touch icon, app shortcuts |
| Sharing | Open Graph + Twitter cards with title, description and logo |

---

## Automated course guidance

The site answers “which course is best for me now?” in two ways, both powered by
`server/lib/guidance.js` and the live catalog:

- **The fit check (`/guidance`)** asks five questions — interest, background,
  maths comfort, goal and budget — then scores every published program on
  interest affinity, 2026 hiring demand, goal/background fit and fee
  practicality. The top three are returned with a match percentage, reasons,
  typical roles, salary band, market note and both fee tracks. Students can send
  the plan to admissions; the lead, answers and recommendation are stored.
- **The course guide assistant** (floating on every page) auto-answers questions
  about the best courses right now, fees, duration, placements, certificates,
  campus visits, batches and specific programs. Replies include suggested
  programs and quick follow-up chips. It never invents a course: suggestions are
  pulled from the published catalog.

Admissions staff triage guidance leads in **Admin → Guidance** (`new`,
`contacted`, `closed`), with the student's answers and recommended program on
each card.

---

## Voice assistance

Voice access is built into the site-wide course guide (`GuidanceAssistant`) and
opens from a **Voice** pill on every page. It uses only browser-native APIs —
`SpeechRecognition` / `webkitSpeechRecognition` for input and
`speechSynthesis` for output — so there is no extra service, key or dependency:

- **Opens with the website** — on the home page the guide opens once per browser
  session with a **Voice command is ready** prompt. Browsers forbid recording
  without a gesture, so it never starts the microphone by itself: tap **Start
  voice** (or the microphone). `?voice=1` forces the prompt on any page for
  demos and kiosks.
- **Speak a question** — tap the microphone, speak, and the final transcript is
  sent as a normal `/api/guidance/ask` question. Interim words appear live.
- **Voice commands** — short spoken directions navigate the site:
  “open courses”, “start the fit check”, “show the fee policy”, “contact the
  campus”, “verify a certificate”, “open the student portal”, “open privacy”,
  “go home” or “stop”. Anything else — including “which course is best?”,
  “fees and duration” and placement questions — stays a question for the guide.
  `web/src/lib/voiceCommands.js` is the exported command matcher and is covered
  by unit tests.
- **Listen to replies** — the speaker toggle in the guide header reads every new
  reply aloud; each assistant bubble also has its own **Listen** button.
- **Preferences** — the spoken-replies setting is remembered in `localStorage`
  (`chardho.voice.auto`). Installed PWAs get a **Voice guide** shortcut that opens
  `/?voice=1`.
- **Graceful fallback** — unsupported browsers simply keep the text box; blocked
  microphones show a plain-language message with the campus phone number still
  available.
- **Privacy** — audio is handled by the browser's speech service and never
  reaches Chardho. Only the final transcript is sent as text. The microphone
  starts only after a user tap, stops on Stop/send/close, and the site's
  `Permissions-Policy` permits the microphone for this origin only
  (`camera=(), microphone=(self), geolocation=()`).

Hosted previews/iframes must also grant `allow="microphone"` on the iframe for
voice input to work; typing and spoken replies continue to work without it.

---

## Database

A real SQLite database ships with the backend — no separate server to install.
It is created on first boot at `server/data/chardho.db`, with 11 tables covering
accounts, sessions, OTPs, the catalog, faculty, enrollments, enquiries,
certificates, study notes and guidance leads. Enrollment, enquiry and guidance
rows also carry the consent timestamp and accepted `policy_version`. The file is git-ignored runtime state; the schema
lives in [`server/schema.sql`](server/schema.sql) and full documentation, an ERD
and example queries are in [`docs/DATABASE.md`](docs/DATABASE.md).

```bash
npm run db:stats     # engine, file size, row counts, indexes, integrity
npm run seed:demo    # add a realistic cohort: students, enrollments, certs, notes
npm run db:reset     # drop and re-seed (development only)
```

Admins can read a read-only inventory at `GET /api/admin/database` and the
**Database** tab in the admin portal renders it live. Backups are a single file:
`sqlite3 server/data/chardho.db ".backup backup.db"`.

---

## How the frontend uses the backend

- `web/src/lib/api.js` is the only place that talks to `/api`: it adds the Bearer
  token from `sessionStorage`, times out stalled requests, emits typed
  `ApiError`s and clears the session on `401`.
- `AuthProvider` restores the session from `GET /api/auth/me` on load and exposes
  `login`, `loginWithOtp`, `requestOtp` and `logout`.
- Public pages read `GET /api/courses`, `/api/faculty`, `/api/announcements`.
- The enrollment modal and contact form post to `/api/enrollments` and
  `/api/contact`; fees are always computed server-side.
- Verification calls `GET /api/certificates/:id`; the result renders the live
  registry record and can download a PDF built with jsPDF.
- The guidance page posts the five answers to `/api/guidance/recommend`, and the
  assistant posts questions to `/api/guidance/ask`; completed plans go to
  `/api/guidance/leads` (with `consent: true`) and appear in the admin queue.
- The student, faculty and admin dashboards call their role-scoped endpoints;
  notes, enrollment statuses, courses, certificates and enquiries are written to
  SQLite and reflected immediately.
- Syllabus and certificate PDFs are generated in the browser (`web/src/lib/pdf.js`)
  and jsPDF is imported on demand, so it never blocks the initial page load.

---

## Terms, fee policy and consent

Three policy pages are published at `/terms`, `/fee-policy` and `/privacy` and
linked from the footer of every page. The current version lives in
`server/lib/policies.js` / `web/src/lib/policies.js` and `GET /api/legal`
exposes it for clients.

Consent is enforced, not decorative: the enrollment modal requires acceptance of
all three policies, the contact form and guidance callback require privacy
consent, and the API rejects any request without `acceptTerms: true` /
`consent: true` with `422` before touching the database. Accepted rows store the
server timestamp and policy version, which the admin portal shows on enrollment,
enquiry and guidance cards. `server/db.js` migrates existing databases with
`ensureColumn` so history is preserved (legacy rows show “consent not recorded”).

The site sends a restrictive CSP (same-origin scripts/images, inline styles,
Google Fonts only), `nosniff`, `no-referrer`, a permissions policy, no
cross-domain policy files and `Cache-Control: no-store` on authenticated API
responses. Framing stays available for hosted previews; add
`frame-ancestors 'none'` at the reverse proxy in production.

The policy text reflects the campus rules implemented in this repository
(₹1,000 cancellation fee, refund tiers, seven-day seat hold, 20-seat labs,
75% attendance, seven-year financial retention). Have it reviewed by the
institute's legal adviser before a public production launch; update
`POLICY_VERSION` in both policy modules whenever the text changes so new
acceptances are distinguishable from old ones.

---

## API reference

All responses are JSON. Success bodies use `{ "data": ... }` (lists add
`"meta"`), errors use `{ "error": { "code", "message", "details?" } }`.

### Public

| Method | Path | Description |
| ------ | ---- | ----------- |
| `GET` | `/api/health` | Liveness + database check |
| `GET` | `/api` | API index |
| `GET` | `/api/legal` | Published policy version + links |
| `GET` | `/api/courses?category=&q=` | Published catalog |
| `GET` | `/api/courses/:id` | Course detail |
| `GET` | `/api/faculty` | Public faculty directory |
| `GET` | `/api/announcements` | Published notices |
| `POST` | `/api/enrollments` | Reserve a seat (fee computed server-side; requires `acceptTerms: true`) |
| `POST` | `/api/contact` | Counseling enquiry (requires `consent: true`) |
| `GET` | `/api/certificates/:credentialId` | Verify a credential |
| `POST` | `/api/certificates/verify` | Verify (body: `{ credentialId }`) |
| `POST` | `/api/guidance/recommend` | Rank the catalog for a 5-answer profile |
| `POST` | `/api/guidance/ask` | Automated course-guide reply |
| `POST` | `/api/guidance/leads` | Store a fit-check plan / callback request |

```bash
curl -X POST localhost:3000/api/enrollments \
  -H 'content-type: application/json' \
  -d '{"courseId":"fs-web","track":"With Placements","studentName":"Ravi Teja","phone":"+91 90123 45678","acceptTerms":true}'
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
    "paymentMethod": "UPI / QR",
    "termsAcceptedAt": "2026-11-30T12:47:45.834Z",
    "policyVersion": "2026-11-30"
  },
  "message": "Seat reserved for Ravi Teja in Full-Stack Development (With Placements). ..."
}
```

The client cannot choose the fee: `amount` is always read from the course record. It also cannot choose the consent timestamp or policy version — both are written by the server.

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
| `GET` | `/api/admin/guidance?status=&q=` | Guidance leads with quiz answers |
| `PATCH` | `/api/admin/guidance/:id` | `{ status, notes? }` triage |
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
`enquiries`; structured fit-check answers and recommendations in `guidance_leads`. Money is stored as whole rupees (`amount_inr`); timestamps are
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

The frontend reads `VITE_API_BASE` at build time if you host it separately; by
default it uses same-origin `/api` (Vite proxies to `localhost:3000` in dev).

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
- Helmet is applied with a restrictive CSP (same-origin scripts, images and
  connections; inline styles for the theme bootstrap; Google Fonts allowed).
  `X-Frame-Options`/`frame-ancestors` are deliberately relaxed so the site can
  run inside hosted preview panels; add `frame-ancestors 'none'` and re-enable
  `frameguard` at the reverse proxy for production clickjacking protection.
  `X-Permitted-Cross-Domain-Policies: none`, `Permissions-Policy` (camera and
  geolocation disabled; microphone allowed for this origin's user-initiated
  voice guide) and `no-referrer` are sent with every response, and authenticated
  API responses are marked `Cache-Control: no-store`.
- Policy consent is stored server-side with the exact policy version
  (`2026-11-30`); clients cannot backdate or choose a version. Forms missing
  consent are rejected with `422` before any insert.
- Demo mode is a demo: the advertised demo password and OTP (`515201`) are
  intentionally public. Always run production with `DEMO_MODE=false`.
- `TRUST_PROXY=1` is correct behind Render/Fly/Cloudflare/Nginx. Never set it
  higher than the number of proxies actually in front of the app.

---

## Going to production

1. `npm ci`, then `npm run build` (React → `web/site`). `npm start` also builds
   first via `prestart`.
2. Run with `NODE_ENV=production`, `JWT_SECRET=<long random>` (the process refuses
   to boot without it), `DEMO_MODE=false`.
3. Provide an admin:
   ```bash
   ADMIN_EMAIL=director@chardho.com ADMIN_PASSWORD='long-strong-password' npm run create-admin
   ```
   (Or set `ADMIN_EMAIL`/`ADMIN_PASSWORD` before the first boot on an empty DB.)
4. Put the SQLite file (`DB_PATH`) on a persistent volume and back it up with
   `sqlite3 chardho.db ".backup backup.db"` (or snapshot the volume).
5. Run behind TLS with a process manager (`systemd`, `pm2`, Docker, or the
   platform's Node runtime). Health check: `GET /api/health`.
6. Where structural changes are expected at scale, move to Postgres: only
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
npm test        # runs a Vite build first, then the suites
```

- `tests/api.test.js` — health, catalog/filters, database inventory, enrollment
  fee integrity, validation, contact, certificate verification/revocation,
  password + OTP login, logout revocation, student/faculty/admin RBAC, course
  CRUD, announcements, admin metrics, error envelopes, and the React build being
  served with SPA fallback (including immutable asset caching).
- `tests/frontend.test.js` — verifies the React toolchain and design tokens,
  every route, the API client's token handling, page→endpoint wiring, legal
  policy pages, consent enforcement, security headers, voice assistance,
  accessibility affordances, PWA icons/manifest, the site-wide guidance assistant
  and the removal of the legacy static implementation.

Tests use an in-memory database and a throwaway JWT secret; they never touch
`server/data/chardho.db`.

---

## Maintenance

```bash
npm run db:stats       # inspect tables, row counts, size, integrity
npm run seed:demo      # add the demo cohort (students, enrollments, notes)
npm run db:reset       # drop and re-seed the local database (dev only)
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
