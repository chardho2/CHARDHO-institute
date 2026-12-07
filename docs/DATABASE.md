# Database

The institute's data lives in **SQLite by default**, created and managed by the
backend itself. There is no separate database server to install, no connection
string to configure, and no seed script to remember to run: the first time the
API boots it creates `server/data/chardho.db`, applies the schema and seeds the
catalog plus demo accounts.

Set `DATABASE_URL` and the same API runs on **PostgreSQL 14+** instead. The
adapter creates the tables on boot, translates the SQLite query dialect, and
keeps the synchronous `all` / `get` / `run` / `transaction` surface used by every
route.

| | |
| --- | --- |
| Engine | SQLite (`node:sqlite`) by default; PostgreSQL 14+ when `DATABASE_URL` is set |
| Location | SQLite: `server/data/chardho.db` (`DB_PATH`); PostgreSQL: the `DATABASE_URL` host/database |
| Schema | [`server/schema.sql`](../server/schema.sql) — applied idempotently at boot for both engines |
| Mode | SQLite: WAL journal, `foreign_keys = ON`, synchronous NORMAL. PostgreSQL: standard MVCC, foreign keys on |
| Tables | 14 |
| Access | Prepared statements only, through the `server/db.js` facade |

The SQLite file, its `-wal`/`-shm` companions, and the development JWT secret
are git-ignored — the database is runtime state, not source code.

---

## Why SQLite

- **Zero operations.** The same `npm start` works on a laptop, a VPS or a PaaS
  with a persistent disk; there is no managed database to provision or pay for.
- **Real transactions and constraints.** Foreign keys, CHECK constraints,
  unique indexes and `BEGIN IMMEDIATE` transactions behave the same as in a
  server database.
- **Enough for one campus site.** This workload is small (hundreds of rows) and
  read-heavy. SQLite handles it far beyond the institute's scale.

PostgreSQL is the right choice when you need managed backups, point-in-time
recovery, multiple app instances or analytics replicas. The API surface is
unchanged. See [Switching engines](#switching-engines).

---

## Entity relationships

```mermaid
erDiagram
  users {
    TEXT id PK
    TEXT role "student | faculty | admin"
    TEXT name
    TEXT email UK
    TEXT roll_no UK
    TEXT password_hash "bcrypt"
    INTEGER is_active
  }
  sessions {
    TEXT id PK "JWT jti"
    TEXT user_id FK
    TEXT expires_at
    TEXT revoked_at
  }
  otp_codes {
    INTEGER id PK
    TEXT user_id FK
    TEXT code_hash "HMAC-SHA256"
    TEXT expires_at
    TEXT consumed_at
    INTEGER attempts
  }
  courses {
    TEXT id PK "slug"
    TEXT title
    TEXT category
    INTEGER with_placements "INR"
    INTEGER without_placements "INR"
    TEXT cert_prefix
    TEXT modules "JSON array"
    INTEGER is_published
  }
  faculty {
    TEXT id PK
    TEXT user_id FK "nullable"
    TEXT name
    TEXT role
    TEXT skills
  }
  announcements {
    TEXT id PK
    TEXT tag
    TEXT title
    TEXT body
    INTEGER is_published
  }
  enrollments {
    TEXT id PK "CHARDHO-ENR-..."
    TEXT user_id FK "nullable"
    TEXT course_id FK
    TEXT track
    INTEGER amount_inr
    TEXT status "pending | verified | cancelled"
    TEXT terms_accepted_at "ISO timestamp"
    TEXT policy_version "e.g. 2026-11-30"
    TEXT qualification_level
    TEXT qualification_institution
    INTEGER qualification_year
  }
  enquiries {
    TEXT id PK "CHARDHO-ENQ-..."
    TEXT name
    TEXT phone
    TEXT message
    TEXT status "new | contacted | closed"
    TEXT consent_at "ISO timestamp"
    TEXT policy_version
  }
  certificates {
    TEXT id PK "CHARDHO-XX-YYYY-NNNN"
    TEXT serial_no UK "CHARDHO-CERT-YYYY-NNNNNN"
    TEXT user_id FK "nullable"
    TEXT course_id FK
    TEXT status "active | revoked"
  }
  faculty_notes {
    TEXT id PK
    TEXT faculty_user_id FK
    TEXT course_id FK "nullable"
    TEXT title
    TEXT body
    INTEGER is_published
  }
  guidance_leads {
    TEXT id PK "CHARDHO-GUI-..."
    TEXT name
    TEXT phone
    TEXT interest
    TEXT recommended_course_id FK "nullable"
    INTEGER match_percent
    TEXT answers "JSON profile"
    TEXT status "new | contacted | closed"
    TEXT consent_at "ISO timestamp"
    TEXT policy_version
  }
  class_sessions {
    TEXT id PK "CLS-..."
    TEXT course_id FK
    TEXT batch "Morning | Evening | Weekend"
    INTEGER day_of_week "ISO 1=Mon … 7=Sun"
    TEXT start_time "HH:MM"
    TEXT end_time "HH:MM"
    TEXT room
    TEXT title
    INTEGER is_published
  }
  attendance {
    TEXT id PK "ATT-..."
    TEXT class_session_id FK
    TEXT enrollment_id FK
    TEXT attendance_date "YYYY-MM-DD (IST)"
    TEXT status "present | absent | late | excused"
    TEXT marked_by FK "nullable"
    TEXT marked_at
  }
  student_documents {
    TEXT id PK "DOC-..."
    TEXT enrollment_id FK
    TEXT doc_type "id_proof | qualification_certificate | marksheet | photo"
    TEXT original_name
    TEXT mime_type "application/pdf | image/jpeg | image/png"
    INTEGER size_bytes
    TEXT sha256
    TEXT storage_key UK "file under server/data/documents"
    TEXT status "pending | verified | rejected"
    TEXT review_notes "required on rejection"
    TEXT reviewed_by FK "nullable"
    TEXT reviewed_at
  }

  users ||--o{ sessions : "signs in"
  users ||--o{ otp_codes : "requests"
  users ||--o{ enrollments : "studies"
  users ||--o{ certificates : "earns"
  users ||--o{ faculty_notes : "authors"
  users ||--o| faculty : "directory profile"
  users ||--o{ announcements : "publishes"
  courses ||--o{ enrollments : "receives"
  courses ||--o{ certificates : "backs"
  courses ||--o{ faculty_notes : "covers"
  courses ||--o{ guidance_leads : "recommended"
  courses ||--o{ class_sessions : "scheduled"
  class_sessions ||--o{ attendance : "roll call"
  enrollments ||--o{ attendance : "attends"
  users ||--o{ attendance : "marks"
  enrollments ||--o{ student_documents : "supports"
  users ||--o{ student_documents : "reviews"
```

`faculty` rows are linked to a login through `faculty.user_id` (nullable, so the
public directory can list mentors who have no account). There is no
`course_id → faculty` foreign key: a mentor's courses are matched on
`courses.instructor = users.name`, mirroring how the original page attributes
programs.

---

## Tables

| Table | Holds | Notes |
| --- | --- | --- |
| `users` | Students, faculty and administrators | `email` unique (case-insensitive); `roll_no` unique; bcrypt `password_hash`; never exposed by the API |
| `sessions` | One row per issued JWT | `id` is the token's `jti`; row presence = live session; logout sets `revoked_at` |
| `otp_codes` | Hashed login OTPs | HMAC-SHA256 hash, 10-minute expiry, 5 attempts, consumed on success |
| `courses` | Catalog | Fee pairs in whole rupees; `modules` is a JSON array; archived via `is_published = 0` |
| `faculty` | Public mentor directory | `experience`/`skills` are display strings |
| `announcements` | Home-page notices | Archived instead of deleted |
| `enrollments` | Seat reservations | Fee snapshot (`amount_inr`) and `course_title` at booking time; `user_id` linked when known; `terms_accepted_at` + `policy_version` record the accepted policy |
| `enquiries` | Contact-form requests | Triaged `new → contacted → closed`; `consent_at` + `policy_version` record the privacy consent |
| `certificates` | Credential register | Primary key **is** the public credential ID; `serial_no` is the sequential yearly register number; `revoked` status makes verification fail |
| `faculty_notes` | Study material | Visible to students enrolled in `course_id` (or all, when null) |
| `guidance_leads` | Fit-check completions | Stores the five quiz answers, the recommended course and a match score; triaged `new → contacted → closed` by the admin; `consent_at` + `policy_version` gate the callback request |
| `class_sessions` | Weekly class timetable | One row per programme + batch + weekday + start time; `day_of_week` is ISO (Monday = 1); times are 24-hour `HH:MM`; drafts are hidden by `is_published = 0` |
| `attendance` | Class roll calls | One row per `class_session_id` + `enrollment_id` + `attendance_date` (`UNIQUE`), so a correction is an upsert; `present/late/absent/excused`; keeps `marked_by`/`marked_at` |
| `student_documents` | Admission file metadata | One row per enrollment + document type (`UNIQUE`), SHA-256 checksum, reviewer decision/note; bytes stay on disk under `DOCUMENTS_DIR` |

### Constraints worth knowing

- `enrollments.status` and `certificates.status` are constrained by `CHECK`;
  anything else is rejected by the database as well as by Zod.
- `class_sessions` constrains `batch` to `Morning|Evening|Weekend`, `day_of_week`
  to 1–7 and `start_time`/`end_time` to `HH:MM`, and requires
  `end_time > start_time`. A unique index on
  `(course_id, batch, day_of_week, start_time)` prevents accidental duplicate
  slots; deleting a course cascades to its timetable.
- `attendance` constrains `status` to `present|absent|late|excused` and enforces
  one row per class slot, enrollment and date. It cascades with both the class
  slot and enrollment. Future dates are rejected at the API layer; dates are
  campus calendar dates in IST.
- `student_documents` constrains `doc_type`, `mime_type` and `status`, enforces
  one file per type per enrollment, and cascades when an enrollment is deleted.
  Rejections require `review_notes` at the API layer; only the checksum and
  metadata are in the database — the file itself is on disk.
- `enrollments.course_id` and `certificates.course_id` reference `courses`, so a
  course with history can never be hard-deleted — the API archives it instead.
- Deleting a user cascades to `sessions`, `otp_codes` and `faculty_notes`; their
  enrollments and certificates are kept (`ON DELETE SET NULL`) so institute
  records survive staff or student removal.
- Money is an integer number of rupees (`amount_inr`) — no floating point fees.

### Policy consent audit

`enrollments.terms_accepted_at`, `enquiries.consent_at` and
`guidance_leads.consent_at` are written by the API at the moment the public form
is accepted — never supplied by the browser. Each row also stores the current
`policy_version` (`2026-11-30` for Terms & Conditions, Fee & Refund Policy and
Privacy & Security), so an acceptance can be tied to the exact text the student
saw. Requests without `acceptTerms: true` / `consent: true` are rejected with
`422 validation_failed` and are not inserted. The columns are nullable because
rows created before the policy pages existed are kept for history; the admin
portal flags those as “consent not recorded”. The SQLite adapter calls
`ensureColumn()` at boot; PostgreSQL uses `ALTER TABLE … ADD COLUMN IF NOT
EXISTS`, so either engine upgrades an existing database in place.

### Indexes

Beyond the primary keys and uniques: `courses(category, is_published)`,
`enrollments(course_id)`, `enrollments(created_at DESC)`,
`enrollments(user_id)`, `enquiries(created_at DESC)`,
`certificates(user_id)`, `certificates(serial_no)` (unique), `sessions(user_id)`, `otp_codes(user_id, purpose)`,
`faculty_notes(faculty_user_id, created_at DESC)`, `guidance_leads(status, created_at)`,
`class_sessions(course_id, batch, day_of_week, start_time)` (unique),
`class_sessions(course_id, is_published, day_of_week, start_time)`,
`attendance(class_session_id, enrollment_id, attendance_date)` (unique),
`attendance(enrollment_id, attendance_date DESC)`,
`attendance(class_session_id, attendance_date DESC)`,
`student_documents(enrollment_id, doc_type)` (unique) and
`student_documents(status, uploaded_at DESC)`.

### Conventions

- Timestamps are ISO-8601 UTC strings (`2026-11-30T09:45:55.475Z`), sortable as text.
- `attendance.attendance_date` is a campus calendar date (`YYYY-MM-DD`, IST), not a
  UTC timestamp, because a roll call belongs to a local teaching day.
- Display dates (`issued_on`) are stored as the human string shown on the certificate.
- Public reference IDs are readable: `CHARDHO-ENR-XXXXXXXX`, `CHARDHO-ENQ-XXXXXXXX`,
  `CHARDHO-GUI-XXXXXXXX` for guidance leads, `CHARDHO-<PREFIX>-<4 digits>` for credentials.
- Certificate serials use `CHARDHO-CERT-<year>-<6 digits>` and restart at `000001`
  each calendar year. The API allocates them before insert; `server/lib/certificates.js`
  backfills legacy rows on boot and the unique index prevents duplicates.
- "Delete" means archive/unpublish wherever history matters.

---

## Seeding

| Command | What it does |
| --- | --- |
| `npm start` | Creates the schema and, **only on an empty database**, seeds 13 courses, 9 mentors, 3 announcements, 52 weekly class slots, demo accounts, 3 enrollments, 2 certificates, 3 sample guidance leads and 24 recent attendance marks |
| `npm run seed:demo` | Adds a realistic cohort: 5 more students, 10 enrollments across categories, 3 certificates, 3 enquiries, 2 faculty notes. Idempotent. Demo mode only |
| `npm run db:reset` | Drops the file and re-seeds from scratch (refuses in production) |

Demo students added by `seed:demo` use `student123`, e.g.
`anusha.reddy@chardho.com`. In production (`DEMO_MODE=false`) no demo accounts or
demo records are created at all.

On an existing demo database the seeder fills `class_sessions` once when the
table is empty (four slots per program: Monday/Wednesday morning and
Tuesday/Thursday evening), then leaves admin edits alone on later boots. It also
seeds `attendance` once when that table is empty, using the last two matching
weekdays for each enrolled programme, so the faculty register and student
attendance tab have data immediately.

---

## Inspecting the data

```bash
npm run db:stats
```

```
# SQLite (default)
Engine        SQLite 3.x (node:sqlite)
Database      /srv/chardho/server/data/chardho.db
Size          168.0 KB
Mode          development · journal=wal · foreign_keys=on
Integrity     ok

# PostgreSQL (DATABASE_URL set)
Engine        PostgreSQL 19.0
Database      postgresql://db.internal:5432/chardho
Size          8.8 MB
Mode          development · postgres · foreign_keys=on
Integrity     ok

TABLE              ROWS
courses              13
enrollments          13
...
```

Or query it directly:

```bash
# SQLite
sqlite3 server/data/chardho.db
sqlite> .tables
sqlite> .schema enrollments
sqlite> SELECT id, student_name, course_title, status FROM enrollments ORDER BY created_at DESC LIMIT 5;
sqlite> .quit

# PostgreSQL
psql "$DATABASE_URL"
chardho=# \dt
chardho=# SELECT id, student_name, course_title, status FROM enrollments ORDER BY created_at DESC LIMIT 5;
```

Administrators can also read a read-only inventory over HTTP:

```bash
GET /api/admin/database      # requires an admin Bearer token
{
  "data": {
    "engine": "sqlite",
    "version": "3.49.1",
    "path": "server/data/chardho.db",
    "sizeBytes": 172032,
    "tables": { "users": 8, "courses": 13, "enrollments": 13, "...": 0 }
  }
}
```

---

## Backup and restore

SQLite's online backup API is the safe way to copy a live database:

```bash
sqlite3 server/data/chardho.db ".backup '/backups/chardho-$(date +%F).db'"
```

Or stop the process and copy `chardho.db` (plus `-wal` if present). Restore by
placing the file at `DB_PATH` and starting the app.

For PostgreSQL use a custom-format dump, which can be restored into a new
database with `pg_restore`:

```bash
pg_dump "$DATABASE_URL" --format=custom --file="/backups/chardho-$(date +%F).pgdump"
pg_restore --clean --if-exists --dbname="$DATABASE_URL" /backups/chardho-2026-11-30.pgdump
```

Set `sslmode=require` (or `verify-full`) for remote backups, and keep the dump
encrypted.

Uploaded documents live in `server/data/documents` (or `DOCUMENTS_DIR`). Back
that directory up together with the database — metadata without files leaves
rows pointing at missing bytes:

```bash
tar -czf "/backups/chardho-documents-$(date +%F).tgz" -C server/data documents
```

Suggested policy for the campus: nightly `.backup` plus a document archive to
off-box storage, keep 30 daily and 12 monthly copies, and test a restore each
term.

---

## Common queries

```sql
-- Revenue by program (verified enrollments only)
SELECT course_title, COUNT(*) AS seats, SUM(amount_inr) AS revenue_inr
FROM enrollments WHERE status = 'verified'
GROUP BY course_title ORDER BY revenue_inr DESC;

-- Placement-track share of verified seats
SELECT ROUND(100.0 * SUM(track = 'With Placements') / COUNT(*), 1) AS placement_pct
FROM enrollments WHERE status = 'verified';

-- Students per mentor's course (name-based attribution)
SELECT c.instructor, c.title, COUNT(e.id) AS students
FROM courses c LEFT JOIN enrollments e ON e.course_id = c.id
GROUP BY c.id ORDER BY students DESC;

-- Weekly timetable for one programme, grouped like the public page
SELECT batch, day_of_week, start_time, end_time, room, title
FROM class_sessions
WHERE course_id = 'fs-web' AND is_published = 1
ORDER BY batch, day_of_week, start_time;

-- Enquiries awaiting a callback
SELECT id, name, phone, course, created_at
FROM enquiries WHERE status = 'new' ORDER BY created_at;

-- Credential lookup as used by the public verification page
SELECT student_name, course_title, issued_on, grade, status
FROM certificates WHERE id = 'CHARDHO-FS-2026-8841';
```

---

## Privacy and retention

- `users` contains PII (name, email, phone, roll number) and `enquiries`,
  `enrollments` and `guidance_leads` contain contact details. The API never returns hashes, and only
  admins can list accounts.
- OTPs are stored only as HMACs and are consumed on use; expired sessions are
  purged at boot and on logout.
- A student removal request should set `users.is_active = 0` (revokes sessions
  immediately) and anonymise name/phone/email on enrollments and enquiries if
  the institute's policy requires it; financial history stays in place.
- Keep consent timestamps and `policy_version` when anonymising a record: they
  are the audit trail showing which policy text was accepted, not contact data.
- `student_documents` holds identity-document metadata and reviewer notes. Keep
  each file and its metadata row together; remove both when the admission file
  is closed. Document downloads are authenticated and never public.
- Keep a SQLite database file and `server/data/documents` readable only by the
  application user (`0600`), encrypt PostgreSQL dumps, and keep both out of
  backups that leave the campus unencrypted.

---

## Schema changes

`CREATE TABLE IF NOT EXISTS` makes boot-time schema application safe for the
initial tables, but it does not alter existing ones. For a change to a live
database, add a numbered migration (`server/migrations/002-….sql`), apply it in a
transaction, and record it in a `schema_migrations` table. Keep the API's
serializers in sync — they are the only place rows become JSON.

---

## Switching engines

The PostgreSQL path is implemented; there is no second schema file to maintain.

1. Set `DATABASE_URL` (and usually `sslmode=require`):
   ```bash
   DATABASE_URL='postgresql://user:password@host:5432/chardho?sslmode=require' npm start
   ```
   `server/db.js` selects `server/db/postgres.js`; the worker applies
   `schema.sql` with these conversions:
   - `INTEGER PRIMARY KEY AUTOINCREMENT` → identity column
   - `COLLATE NOCASE` removed; a unique `LOWER(email)` index preserves
     case-insensitive email uniqueness
   - the same tables, foreign keys, CHECK constraints and indexes
2. Copy existing data from the local SQLite file:
   ```bash
   DATABASE_URL='postgresql://…' npm run db:migrate-pg
   DATABASE_URL='postgresql://…' npm run db:migrate-pg -- --force  # replace target
   ```
3. The translator in `server/db/postgres-sql.js` converts `?` placeholders to
   `$1…$n`, `LIKE` to `ILIKE` (SQLite LIKE is case-insensitive for ASCII), and
   strips `COLLATE NOCASE` outside quoted strings/comments.
4. Verify with the normal and PostgreSQL suites:
   ```bash
   npm test
   DATABASE_URL='postgresql://…test…' npm run test:pg
   ```
   `test:pg` clears the target schema first, so point it at a disposable
   database.

### Adapter notes

- `server/db/postgres.js` runs a `pg` pool in a worker and blocks the main
  thread on a `SharedArrayBuffer` for each result. This is deliberate: it keeps
  the rest of the codebase synchronous and the migration small. The campus
  workload is small and read-heavy. For very high concurrency, replace the
  helper surface with async calls rather than increasing the pool.
- No password is printed: the admin inventory exposes only `host:port/database`.
- `sslmode=require` encrypts but does not verify a CA (matching libpq). Use
  `sslmode=verify-full` or `PGSSL_STRICT=1` when your provider supplies a
  verifiable certificate.
- Back up PostgreSQL with `pg_dump "$DATABASE_URL" --format=custom`.
  `server/data/documents` still needs a filesystem backup either way.
