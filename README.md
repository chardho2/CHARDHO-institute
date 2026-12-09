# Chardho Aspire Institute — React site + campus API

The Hindupur campus platform: a **React 19 + Vite** frontend (premium light/dark
design, installable PWA) on top of a real **Express + SQLite/PostgreSQL** backend that
persists the catalog, faculty, enrollments, serial-numbered certificates with
verification QR codes, enquiries, notes, the weekly class timetable, class
attendance and the three role portals. Guests can browse the public site; campus
portals and private APIs require a role-authorized session. Applicants can upload
qualification and ID documents into a private review queue that admissions staff
verify or reject.

- **Frontend:** React 19, React Router 7, Vite 8, Tailwind CSS 4, lucide-react,
  jsPDF (lazy-loaded for syllabus and certificate PDFs)
- **Guidance:** a rule-based recommendation engine + auto-reply assistant served
  by the API, with lead capture for the admissions team
- **Runtime:** Node.js 22.5+ (built-in `node:sqlite`, or `pg` when PostgreSQL is configured)
- **Backend:** Express 4, Zod validation on every write
- **Database:** SQLite by default (single file, WAL mode, 14 tables); PostgreSQL 14+ via `DATABASE_URL`
- **Auth:** bcrypt password hashes + JWT access tokens with revocable sessions,
  email/roll/mobile sign-in, Google Identity Services, HMAC-hashed OTPs for
  students/faculty/admin, campus PIN for administrators, and an admin-only
  account-provisioning screen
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

Open <http://localhost:5173> and sign in with a demo account below. For a
single-origin production-style run:

```bash
npm start                     # builds the React app, then serves it + /api on :3000
```

The first boot creates `server/data/chardho.db` and seeds the 13 courses, 9
faculty profiles, 3 announcements, 52 weekly class slots (morning + evening per
program), demo enrollments, certificates, accounts and 24 recent attendance
marks.

### Demo accounts (development / demo mode only)

| Portal  | Email                 | Mobile            | Password     | Extra                                 |
| ------- | --------------------- | ----------------- | ------------ | ------------------------------------- |
| Student | `student@chardho.com` | `+91 94926 20142` | `student123` | Roll ID `HDP-2026-104`, OTP `515201`  |
| Faculty | `faculty@chardho.com` | `+91 94926 20143` | `mentor123`  | OTP `515201`                          |
| Admin   | `admin@chardho.com`   | `+91 94926 20144` | `admin123`   | Campus PIN `5152`, OTP `515201` + PIN |

Google sign-in is **not** enabled until `GOOGLE_CLIENT_ID` is configured. It maps
a verified Google email to an existing student or faculty account; demo
`@chardho.com` addresses need matching Google identities to use it.

These accounts are **not created when `NODE_ENV=production`** unless
`DEMO_MODE=false` is explicitly overridden. See [Going to production](#going-to-production).

---

## Pages

| Route | What it does |
| ----- | ------------ |
| `/` | Hero, live noticeboard, featured programs, outcomes, FAQ, campus CTA |
| `/courses` | Full catalog with search and category filters |
| `/courses/:id` | Syllabus, **weekly class timings**, dual fee tracks, seat reservation, syllabus PDF |
| `/timetable` | Weekly timetable grouped by programme and morning/evening batch |
| `/faculty` | Mentor directory from the database |
| `/verify` | Credential registry, serial/ID lookup and QR live view (`?credential=…` or `?serial=…`) |
| `/documents` | Applicant/student document centre: upload ID + qualification files, track verification |
| `/contact` | Counselling request form + campus details |
| `/guidance` | 5-question fit check → ranked programs, fee tracks and advisor callback |
| `/terms` | Terms & Conditions (admissions, conduct, certificates, placement support) |
| `/fee-policy` | Fee & Refund Policy (two fee tracks, instalments, refund tiers, scholarships) |
| `/privacy` | Privacy & Security notice (data collected, controls, retention, rights) |
| `/portals` | Portal chooser |
| `/portal/student` | Student dashboard: timetable, attendance percentage/history, notes and certificates (role-protected) |
| `/portal/faculty` | Teaching timetable, **mark class attendance**, publish notes, batch students, profile (role-protected) |
| `/portal/admin` | KPIs, enrollments, **document review**, class timetable, **campus attendance**, catalog, certificates, enquiries, **account provisioning**, database (password + PIN session) |

Every route above is behind **`AccessGate`**: visitors first see a full-screen
campus login (`student`, `faculty` or `admin`), and only the portal matching
their role opens. The React shell and static assets are public so the login
screen can load, but there is no public sign-up. A signed-in student opening the
admin portal sees an explanation rather than any administrative data.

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
    components/             Header, Footer, Layout, AccessGate, UI kit, cards, modals, timetable, attendance register, assistant
    context/                Theme, Toast and Auth providers
    lib/                    API client, hooks, formatters, timetable helpers, PDF generators
    pages/                  Login, Home, Courses, Detail, Guidance, Faculty, Verify, Documents, Contact, Legal…
    pages/portals/          Student, Faculty and Admin workspaces
manifest.webmanifest        PWA manifest (installable on Android/iOS/desktop)
icon-192.png, icon-512.png  Install icons (incl. maskable), apple-touch-icon, favicons
*.webp, *.png               Course and brand imagery served from the repo root
docs/DATABASE.md            Schema, ERD, queries, backup and engine-switch guide
server/
  index.js                  Bootstrap: seed, purge sessions, listen, shutdown
  app.js                    Express app: API routers, React build + SPA fallback
  config.js                 Environment parsing, JWT secret, webDistDir
  db.js                     Engine facade: synchronous all/get/run/transaction surface
  db/sqlite.js              SQLite connection, schema, query helpers, transactions
  db/postgres.js            PostgreSQL adapter (pg pool in a worker, same query surface)
  db/postgres-sql.js        SQLite→PostgreSQL SQL translator
  schema.sql                Tables and indexes (converted for PostgreSQL at boot)
  seed.js, seed-data.json   First-boot campus catalog
  routes/                   public, auth, documents, student, faculty, admin
  middleware/               auth, document auth, validation, rate limiting, error handling
  lib/                      guidance engine, passwords, tokens, OTP, IDs, serializers, database inventory
  scripts/                  DB reset, demo cohort, DB stats, admin bootstrap, SQLite→Postgres migration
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
- **Login stage:** `LoginBackdrop.jsx` paints a CSS-only animated campus
  mainframe behind the sign-in card — aurora glows, a perspective grid, orbit
  rings, binary rails, packets and a scanline. It is decorative (`aria-hidden`,
  `pointer-events-none`), uses no canvas or external assets, and stops under
  `prefers-reduced-motion`.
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

## Qualification & document verification

The enrollment form captures the applicant's highest qualification (level,
institution and year) and then opens a secure document centre at `/documents`.
Applicants upload, replace or remove:

- a **government photo ID** (required),
- the **highest qualification certificate** (required),
- a latest marksheet and passport photo (optional).

Files are limited to 5 MB, accepted only as real PDF/JPEG/PNG bytes (the server
checks file signatures, not the browser's MIME header), stored under
`server/data/documents` outside the web root with `0600` permissions, and given a
SHA-256 checksum. One file of each type is kept per enrollment. Verified files
are locked; rejected files show the reviewer's note and can be replaced.

Admissions staff open **Admin → Documents**, filter by status, download the file
and mark it verified or rejected. Rejection requires a note. Applicants see the
status checklist immediately; the two required files must both be verified for
the summary to read **Verified**.

If an applicant loses the tab, `/documents` can reopen the session with the
enrollment reference plus the phone number used. Signed-in students can open the
same page from the student portal without re-entering the reference.

---

## Weekly class timetable

Every program has a recurring weekly schedule at the Hindupur campus. Each slot
records the programme, batch (`Morning`, `Evening` or `Weekend`), weekday
(ISO 1 = Monday), start/end time in 24-hour `HH:MM`, lab/room and a class title
such as *Core concepts* or *Guided lab*. Times are campus IST.

- **Site:** `/timetable` lists every published slot grouped by programme and
  batch, with search and batch filters. Program pages (`/courses/:id`) show the
  same schedule for that course.
- **Students:** the student portal adds a **Timetable** tab and a *weekly
  classes* counter, limited to the programmes they are enrolled in.
- **Faculty:** mentors see the classes for programs where
  `courses.instructor` matches their name.
- **Admin:** **Admin → Timetable** adds, edits, publishes/hides and deletes
  slots. Drafts stay out of every site and portal response until published.

The API validates that the end time is after the start time and enforces one
slot per programme + batch + weekday + start time. Existing demo databases are
upgraded on boot with the default four slots per program; admin edits are never
overwritten.

---

## Certificate serial numbers & QR codes

Every issued certificate has two identifiers:

- a **serial number** from the institute register, allocated sequentially per
  calendar year: `CHARDHO-CERT-2026-000001`, `…-000002`, and so on;
- a **credential ID** tied to the course prefix, e.g.
  `CHARDHO-FS-2026-8841`, used by the campus verification registry.

Both resolve on `/verify`. The registry response includes `serialNumber`,
`verificationPath` and `qrCodePath`.

QR codes are generated by the API at
`GET /api/certificates/:credentialId/qr` (SVG by default, `?format=png` for the
PDF). They encode the absolute verification URL for the serial number,
`https://<your-site>/verify?serial=CHARDHO-CERT-YYYY-NNNNNN`; certificates that
predate serials fall back to `?credential=<credential-id>`. Set
`PUBLIC_SITE_URL` in production so the QR always points at the canonical public
domain; otherwise the incoming request host is used.

Admins see the serial, a live QR thumbnail and a **PDF** button in
**Admin → Certificates**. Students see the serial on each credential and the
downloaded PDF contains the serial, credential ID and a `SCAN TO VERIFY` QR.
Existing certificates are backfilled with serial numbers once on boot.

Scanning a certificate QR opens the public `/verify?serial=…` page. The QR image and certificate verification endpoints do not require a campus account.

---

## Database

The backend ships with a real **SQLite** database — no separate server to
install. It is created on first boot at `server/data/chardho.db`, with 14 tables
covering accounts, sessions, OTPs, the catalog, faculty, enrollments, enquiries,
certificates, study notes, guidance leads, admission document metadata, the
weekly class timetable and class attendance. Enrollment, enquiry and guidance
rows also carry the consent timestamp and accepted `policy_version`.

Set `DATABASE_URL` to switch the **same API** to PostgreSQL 14+ (Neon, Supabase,
Render, RDS, or a local server). The tables are created idempotently on boot, and
the existing SQLite file can be copied across:

```bash
# .env
DATABASE_URL=postgresql://user:password@host:5432/chardho?sslmode=require

DATABASE_URL='postgresql://…' npm run db:migrate-pg          # copy SQLite data
DATABASE_URL='postgresql://…' npm run db:migrate-pg -- --force # replace target data
```

The schema lives in [`server/schema.sql`](server/schema.sql); the PostgreSQL
adapter converts it at boot and translates `?` placeholders, `LIKE` and
`COLLATE NOCASE` automatically. Full documentation, an ERD and example queries
are in [`docs/DATABASE.md`](docs/DATABASE.md).

For a local server without a managed account:

```bash
docker run --rm --name chardho-pg -e POSTGRES_PASSWORD=postgres \
  -e POSTGRES_DB=chardho -p 5432:5432 postgres:16
DATABASE_URL='postgresql://postgres:postgres@localhost:5432/chardho' npm start
```

```bash
npm run db:stats       # engine, host/file, row counts, indexes, integrity
npm run seed:demo      # add a realistic cohort: students, enrollments, certs, notes
npm run db:reset       # drop and re-seed (development only)
npm run test:pg        # full API suite against DATABASE_URL
```

Admins can read a read-only inventory at `GET /api/admin/database` and the
**Database** tab in the admin portal renders it live (engine, version, host/file,
size and per-table counts). Back up **both** the database and the private
document directory:

```bash
# SQLite
sqlite3 server/data/chardho.db ".backup backup.db"
# PostgreSQL
pg_dump "$DATABASE_URL" --format=custom --file=chardho.pgdump
# either engine
tar -czf documents-backup.tgz -C server/data documents
```

---

## How the frontend uses the backend

- `web/src/lib/api.js` is the only place that talks to `/api`: it adds the Bearer
  token from memory or `sessionStorage`, times out stalled requests, emits typed
  `ApiError`s and clears the session on a `401` for the *current* token, which
  sends the app back to the login gate. A slow `401` from an older session can
  never wipe a newer sign-in. Sign-in also sets the HttpOnly
  `chardho_session` cookie, so the API keeps working in embedded previews where
  Web Storage is blocked; the cookie is only used when no Bearer header is sent.
- `AuthProvider` restores the session from `GET /api/auth/me` on load and exposes
  `login`, `loginWithOtp`, `requestOtp` and `logout`.
- `AccessGate` wraps the router, waits for `AuthProvider` to restore the session
  and renders the login screen until a campus account is signed in. Header and
  portal sign-out return to the gate.
- Site pages read `GET /api/courses`, `/api/faculty`, `/api/announcements` after
  the session is restored.
- The enrollment modal and contact form post to `/api/enrollments` and
  `/api/contact`; fees are always computed server-side.
- Verification calls `GET /api/certificates/:id` (credential ID or serial); the
  result renders the live registry record, its QR code and a jsPDF certificate.
  The PDF fetches the server-generated PNG QR from `/api/certificates/:id/qr` and
  prints the serial number beside it.
- Enrollment returns a seven-day, enrollment-scoped document token. The
  documents page sends it in the `Authorization` header (never the URL), uploads
  raw PDF/JPEG/PNG bytes, and shows the live verified/rejected status. Signed-in
  students use their normal portal session instead.
- The guidance page posts the five answers to `/api/guidance/recommend`, and the
  assistant posts questions to `/api/guidance/ask`; completed plans go to
  `/api/guidance/leads` (with `consent: true`) and appear in the admin queue.
- The student, faculty and admin dashboards call their role-scoped endpoints;
  notes, enrollment statuses, courses, certificates and enquiries are written to
  the database and reflected immediately.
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

The site sends a restrictive CSP (same-origin by default, inline styles, Google
Fonts and Google Identity Services for sign-in), `nosniff`, `no-referrer`, a permissions policy, no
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

All routes except the open paths below require `Authorization: Bearer <token>`
or the HttpOnly `chardho_session` cookie that sign-in sets. The login screen
itself is served by the React shell; the API gate rejects unauthenticated calls
with `401 unauthorized` and a friendly `Sign in to continue` message.

### Open before login

| Method | Path | Description |
| ------ | ---- | ----------- |
| `GET` | `/api/health` | Liveness + database check (uptime monitors) |
| `POST` | `/api/auth/login` | Password + optional admin PIN |
| `POST` | `/api/auth/otp/request` | Generate an OTP for a student, faculty or admin account |
| `POST` | `/api/auth/otp/verify` | Exchange an OTP for a session (admin also supplies PIN) |
| `GET` | `/api/auth/google/config` | Public Google client configuration/availability |
| `POST` | `/api/auth/google` | Verify a Google ID token and open an existing account |
| `POST` | `/api/documents/session` | Reopen an applicant document session with `{ reference, phone }` |
| `GET` | `/api/certificates/:credentialId/qr?format=svg\|png` | QR image embedded by `<img>`/PDF; contains only the verification URL |
| `GET`/`POST`/`DELETE` | `/api/documents...` | Requires its own enrollment document token or a student session |

### Public website APIs (no sign-in required)

The catalog, legal, timetable, faculty directory, announcements, certificate
verification, enrollment, contact and guidance routes below are available to
guests. The API index itself still requires a session.

| Method | Path | Description |
| ------ | ---- | ----------- |
| `GET` | `/api` | API index (requires sign-in) |
| `GET` | `/api/legal` | Published policy version + links |
| `GET` | `/api/courses?category=&q=` | Published catalog |
| `GET` | `/api/courses/:id` | Course detail, including published `timetable[]` |
| `GET` | `/api/timetable?courseId=&batch=` | Published weekly class slots |
| `GET` | `/api/faculty` | Faculty directory |
| `GET` | `/api/announcements` | Published notices |
| `POST` | `/api/enrollments` | Reserve a seat (fee computed server-side; requires `acceptTerms: true`) |
| `POST` | `/api/contact` | Counseling enquiry (requires `consent: true`) |
| `GET` | `/api/certificates/:credentialId` | Verify by credential ID or serial number |
| `POST` | `/api/certificates/verify` | Verify (body: `{ credentialId }` — ID or serial) |
| `POST` | `/api/guidance/recommend` | Rank the catalog for a 5-answer profile |
| `POST` | `/api/guidance/ask` | Automated course-guide reply |
| `POST` | `/api/guidance/leads` | Store a fit-check plan / callback request |

```bash
# 1) sign in and capture the campus session token
TOKEN=$(curl -s -X POST localhost:3000/api/auth/login \
  -H 'content-type: application/json' \
  -d '{"role":"student","identifier":"student@chardho.com","password":"student123"}' \
  | node -pe 'JSON.parse(require("fs").readFileSync(0)).data.token')

# 2) every site API now requires that Bearer token
curl -X POST localhost:3000/api/enrollments \
  -H "authorization: Bearer $TOKEN" \
  -H 'content-type: application/json' \
  -d '{"courseId":"fs-web","track":"With Placements","studentName":"Ravi Teja","phone":"+91 90123 45678","qualificationLevel":"Diploma","qualificationInstitution":"Sri Sathya Sai Institute","qualificationYear":2024,"acceptTerms":true}'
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
    "policyVersion": "2026-11-30",
    "qualification": { "level": "Bachelor's degree", "institution": "Sri Sathya Sai Institute", "year": 2024 },
    "documentsAccess": {
      "token": "<7-day scoped JWT>",
      "expiresAt": "2026-12-07T12:47:45.834Z",
      "required": ["id_proof", "qualification_certificate"],
      "path": "/documents"
    }
  },
  "message": "Seat reserved for Ravi Teja in Full-Stack Development (With Placements). ..."
}
```

The client cannot choose the fee: `amount` is always read from the course record. It also cannot choose the consent timestamp or policy version — both are written by the server.

### Documents (applicant document token **or** `role: student`)

Uploads use the raw request body, so no multipart parser is needed. Send
`content-type: application/pdf|image/jpeg|image/png`, `x-document-type:
id_proof|qualification_certificate|marksheet|photo`, and an optional
`x-file-name` (URL-encoded). The body must be the file bytes, max 5 MB.

| Method | Path | Description |
| ------ | ---- | ----------- |
| `GET` | `/api/documents` | Checklist, qualification and documents for the scoped enrollment |
| `POST` | `/api/documents` | Upload/replace one file (raw body; headers above) |
| `GET` | `/api/documents/:id/file` | Authenticated download (`Content-Disposition: attachment`, no-store) |
| `DELETE` | `/api/documents/:id` | Remove a pending/rejected file |

```bash
curl -X POST localhost:3000/api/documents \
  -H "authorization: Bearer $DOC_TOKEN" \
  -H 'content-type: application/pdf' \
  -H 'x-document-type: id_proof' \
  -H 'x-file-name: aadhaar.pdf' \
  --data-binary @aadhaar.pdf
```

### Auth

| Method | Path | Description |
| ------ | ---- | ----------- |
| `POST` | `/api/auth/login` | `{ role, identifier, password, pin? }` |
| `POST` | `/api/auth/otp/request` | `{ identifier, role? }` — student, faculty or admin |
| `POST` | `/api/auth/otp/verify` | `{ identifier, code, role?, pin? }` — admin also needs the PIN |
| `GET` | `/api/auth/google/config` | `{ enabled, clientId }` for the browser button |
| `POST` | `/api/auth/google` | `{ credential }` — verified Google ID token |
| `GET` | `/api/auth/me` | Current user (Bearer token) |
| `POST` | `/api/auth/logout` | Revokes the session |

`identifier` may be the campus email, the mobile number on the account, or
(for students) the roll ID. Mobile numbers may be typed as `+91 94926 20142`,
`9492620142`, `09492620142` or `919492620142`; the server normalises them before
matching. Administrators still need the campus `pin` for password and OTP
sign-in, and cannot use Google sign-in. Demo mode returns `demoCode` from the
OTP request so the published demo can be exercised without an SMS provider.

Signed-in administrators create student and faculty logins from **Admin →
Accounts** (`POST /api/admin/users`). Staff enter the name, email, optional
mobile number, student roll number, department and an initial password; the
password is hashed immediately and never returned by the API. The same screen
can disable or re-enable an account, which also revokes its sessions. There is
still no public self-signup, and administrator accounts are created with
`npm run create-admin`.

Google sign-in requires `GOOGLE_CLIENT_ID` (a public Web application OAuth
client ID) and that the Google account's verified email matches an existing
student or faculty row. The browser receives a Google ID token and the server
verifies it with Google's tokeninfo endpoint; no Google client secret or access
tokens are stored. Add the site origins to **Authorized JavaScript origins** in
Google Cloud Console. Admin accounts are deliberately rejected and must use
password + PIN.

### Student (`role: student`)

| Method | Path | Description |
| ------ | ---- | ----------- |
| `GET` | `/api/student/dashboard` | User, enrollments, timetable, attendance summary, certificates, notes |
| `GET` | `/api/student/enrollments` | Own enrollments |
| `GET` | `/api/student/certificates` | Own credentials |
| `GET` | `/api/student/notes` | Notes for enrolled programs |
| `GET` | `/api/student/timetable` | Published classes for the student's enrolled programs |
| `GET` | `/api/student/attendance` | Own attendance summary, per-course percentage and roll-call history |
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
| `GET` | `/api/faculty/timetable` | Published classes for the mentor's courses |
| `GET` | `/api/faculty/attendance?date=YYYY-MM-DD` | Register: own classes on that weekday + active programme roster |
| `POST` | `/api/faculty/attendance` | `{ classSessionId, date, records: [{ enrollmentId, status, notes? }] }` |

Attendance statuses are `present`, `late`, `absent` and `excused`. Late counts as
attended; excused absence remains in the denominator. Dates are campus calendar
dates in IST, cannot be in the future, and must match the class slot's weekday.
The roster contains every active enrollment in that programme. Saves are
idempotent, so marking the same class and date again corrects the previous row.

### Admin (`role: admin`)

| Method | Path | Description |
| ------ | ---- | ----------- |
| `GET` | `/api/admin/summary` | KPIs, revenue, recent enrollments |
| `GET` | `/api/admin/database` | Read-only database inventory (tables, size) |
| `GET` | `/api/admin/guidance?status=&q=` | Guidance leads with quiz answers |
| `PATCH` | `/api/admin/guidance/:id` | `{ status, notes? }` triage |
| `GET` | `/api/admin/enrollments?status=&q=&limit=&offset=` | Enrollment register |
| `PATCH` | `/api/admin/enrollments/:id` | `{ status, notes? }` |
| `GET` | `/api/admin/documents?status=&q=&limit=&offset=` | Document review queue + status counts |
| `GET` | `/api/admin/documents/:id/file` | Download a document for review |
| `PATCH` | `/api/admin/documents/:id` | `{ status: verified\|rejected, notes? }` — rejection requires notes |
| `GET` | `/api/admin/timetable?courseId=&batch=&limit=&offset=` | Weekly class slots (drafts included) |
| `POST` | `/api/admin/timetable` | `{ courseId, batch, dayOfWeek, startTime, endTime, room, title, isPublished? }` |
| `PATCH` | `/api/admin/timetable/:id` | Partial edit; end must stay after start |
| `DELETE` | `/api/admin/timetable/:id` | Remove a class slot |
| `GET` | `/api/admin/attendance?date=&courseId=` | Campus register with roster and saved marks |
| `GET` | `/api/admin/attendance/summary?courseId=` | Overall, per-course and per-student percentages |
| `POST` | `/api/admin/attendance` | Save or correct any class roll call |
| `GET` | `/api/admin/enquiries` | Contact requests |
| `PATCH` | `/api/admin/enquiries/:id` | `{ status }` (`new/contacted/closed`) |
| `GET` | `/api/admin/courses` | All courses (including archived) |
| `POST` | `/api/admin/courses` | Publish a course |
| `PATCH` | `/api/admin/courses/:id` | Edit a course |
| `DELETE` | `/api/admin/courses/:id` | Archive (never hard-delete) |
| `GET`/`POST` | `/api/admin/announcements` | List / broadcast |
| `DELETE` | `/api/admin/announcements/:id` | Archive a notice |
| `GET`/`POST` | `/api/admin/certificates` | List / issue credentials (serial allocated server-side) |
| `PATCH` | `/api/admin/certificates/:id/revoke` | Revoke a credential |
| `GET` | `/api/admin/users` | Accounts (no password hashes) |
| `POST` | `/api/admin/users` | `{ role, name, email, phone?, password, rollNo?, department? }` — create a student/faculty login |
| `PATCH` | `/api/admin/users/:id` | `{ isActive }` — also revokes sessions |

---

## Data model

`users` → `sessions`, `otp_codes`, `enrollments`, `certificates`, `faculty_notes`.
Catalog content lives in `courses`, `faculty`, `announcements`; enquiries in
`enquiries`; structured fit-check answers and recommendations in
`guidance_leads`; weekly recurring classes in `class_sessions`; daily roll calls
in `attendance` (one row per class slot + enrollment + date, with an idempotent
upsert for corrections); admission file metadata, checksums and review decisions
in `student_documents` (one row per enrollment + document type). Money is stored as
whole rupees (`amount_inr`); timestamps are ISO-8601 UTC strings. Courses are archived (`is_published = 0`) instead of being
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
| `GOOGLE_CLIENT_ID` | unset | Public OAuth client ID; enables Google sign-in |
| `DB_PATH` | `server/data/chardho.db` | SQLite file; must be on persistent storage |
| `DATABASE_URL` | unset | PostgreSQL URL; when set, PostgreSQL replaces SQLite |
| `PGSSLMODE` | from the URL | `require` (encrypt, no CA check), `verify-full`, or `disable` |
| `PUBLIC_SITE_URL` | request host | Canonical origin printed inside certificate QR codes |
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
  expired rows are purged at boot. The same JWT is mirrored into an HttpOnly,
  `SameSite=Lax` cookie (Secure on HTTPS) so browser storage cannot lock a
  signed-in user out; logout revokes the session and clears the cookie.
- Role-based middleware guards `/api/student`, `/api/faculty`, `/api/admin`;
  students can only read their own records and faculty only their own notes.
- Google sign-in accepts only ID tokens minted for this site's client ID, from
  `accounts.google.com`, with a verified, unexpired email that matches an
  existing account. It never accepts Google access tokens and never creates
  accounts. Administrators cannot use Google sign-in.
- OTPs are HMAC-hashed, expire in 10 minutes and allow 5 attempts. Admin OTP
  verification also requires the campus PIN. Codes are returned only in demo
  mode; production needs an SMS/email delivery gateway.
- Attendance is scoped by role: students can read only their own marks; faculty
  can mark only classes whose course lists them as instructor; admins can review
  and correct the whole campus. Future dates, weekday mismatches and students
  outside the programme are rejected. Saves are an audit-stamped upsert, never a
  duplicate row.
- All writes are validated with Zod and use prepared SQL statements.
- The whole site is gated: `server/app.js` runs `authenticate` across `/api`
  after the auth and document routers, so catalog, guidance, verification and
  portal data all need a valid session. Only health checks, login/OTP, embedded
  QR images and the independently scoped document flow are open.
- Rate limits: 600 API requests / 15 min / IP, 12 auth attempts / 15 min,
  30 form writes / hour, 120 certificate lookups / 15 min. Successful logins
  are not counted. Limits are in-memory (per process).
- Admission files are signature-checked (PDF/JPEG/PNG), capped at 5 MB, written
  with `0600` under `server/data/documents` (git-ignored, outside the web root)
  and never served inline. Metadata, SHA-256, reviewer and status live in the database;
  downloads require a student session or a seven-day token scoped to one
  enrollment. Rejection notes are required so applicants always see why.
- Helmet is applied with a restrictive CSP (same-origin scripts, images, fonts
  and connections; inline styles for the theme bootstrap; the Google Identity
  Services origin allowed only for the sign-in button). Inter and Sora are
  self-hosted, so loading a page makes no request to Google Fonts.
  `X-Frame-Options`/`frame-ancestors` are deliberately relaxed so the site can
  run inside hosted preview panels; add `frame-ancestors 'none'` and re-enable
  `frameguard` at the reverse proxy for production clickjacking protection.
  `X-Permitted-Cross-Domain-Policies: none`, `Permissions-Policy` (camera,
  microphone and geolocation disabled) and `no-referrer` are sent with every
  response, and authenticated API responses are marked `Cache-Control: no-store`.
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
4. Choose the database:
   - **SQLite:** put `DB_PATH` **and** `server/data/documents`
     (`DOCUMENTS_DIR`) on a persistent volume; back up with
     `sqlite3 chardho.db ".backup backup.db"` and a filesystem snapshot.
   - **PostgreSQL:** set `DATABASE_URL` (with `sslmode=require` for managed
     providers), migrate with `npm run db:migrate-pg`, and back up with
     `pg_dump`. Keep `DOCUMENTS_DIR` on persistent storage either way.
5. Run behind TLS with a process manager (`systemd`, `pm2`, Docker, or the
   platform's Node runtime). Health check: `GET /api/health` reports the
   database connection.

```bash
# Example systemd unit body
ExecStart=/usr/bin/node --disable-warning=ExperimentalWarning /srv/chardho/server/index.js
EnvironmentFile=/srv/chardho/.env
Restart=always
```

---

## Tests

```bash
npm test        # runs a Vite build first, then the suites on in-memory SQLite
DATABASE_URL='postgresql://…test…' npm run test:pg  # same suites on PostgreSQL
```

- `tests/api.test.js` — health, catalog/filters, database inventory, enrollment
  fee integrity, validation, contact, certificate verification/revocation,
  password + OTP login for all roles, Google token validation, logout revocation,
  student/faculty/admin RBAC, attendance roll-call permissions and corrections,
  course
  CRUD, announcements, admin metrics, error envelopes, and the React build being
  served with SPA fallback (including immutable asset caching), the HttpOnly
  session cookie working on its own, plus document
  upload signature checks, token scoping, rejection reasons, admin review and the
  PostgreSQL SQL translator (`?` → `$n`, `LIKE` → `ILIKE`).
- `tests/frontend.test.js` — verifies the React toolchain and design tokens,
  every route, the API client's token handling, page→endpoint wiring, legal
  policy pages, consent enforcement, security headers, accessibility
  affordances, PWA icons/manifest, the site-wide guidance assistant, attendance
  register wiring, document upload/review wiring and the removal of the legacy
  static implementation.
- `tests/session.test.js` — loads the real API client through Vite with Web
  Storage throwing, proving that sign-in tokens travel from memory in the
  sandboxed preview iframe and that a slow 401 cannot clear a newer session.

Tests use an in-memory SQLite database and a throwaway JWT secret by default;
they never touch `server/data/chardho.db`. `npm run test:pg` first clears the
schema at `DATABASE_URL`, so only point it at a disposable PostgreSQL database.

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
- **SMS/email delivery:** `POST /api/auth/otp/request` generates, hashes and logs
  the code; plug in an SMS or email provider there to deliver it. Google
  sign-in works without a delivery provider. Contact/enrollment notifications
  are stored but not sent.
- **Multi-instance scaling / managed database:** PostgreSQL is supported via
  `DATABASE_URL`; the in-memory rate limiter still assumes one process, so add a
  shared limiter store before running many replicas.
- **Cloud document scanning / OCR:** uploads are type- and size-checked and
  reviewed by a human, but there is no antivirus, OCR or third-party KYC
  integration. Course images remain URLs (as the admin form expects).
