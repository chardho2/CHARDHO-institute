-- Chardho Aspire Institute · backend schema (SQLite source of truth)
-- server/db/postgres-worker.js converts this file for PostgreSQL at boot.
-- All timestamps are ISO-8601 UTC strings. Money is stored in whole rupees.

PRAGMA foreign_keys = ON;

CREATE TABLE IF NOT EXISTS users (
  id            TEXT PRIMARY KEY,
  role          TEXT NOT NULL CHECK (role IN ('student', 'faculty', 'admin')),
  name          TEXT NOT NULL,
  email         TEXT NOT NULL COLLATE NOCASE UNIQUE,
  phone         TEXT,
  roll_no       TEXT UNIQUE,
  department    TEXT,
  password_hash TEXT NOT NULL,
  is_active     INTEGER NOT NULL DEFAULT 1,
  created_at    TEXT NOT NULL,
  updated_at    TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS sessions (
  id         TEXT PRIMARY KEY,
  user_id    TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  created_at TEXT NOT NULL,
  expires_at TEXT NOT NULL,
  revoked_at TEXT,
  ip         TEXT,
  user_agent TEXT
);
CREATE INDEX IF NOT EXISTS idx_sessions_user ON sessions(user_id);

CREATE TABLE IF NOT EXISTS otp_codes (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id     TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  code_hash   TEXT NOT NULL,
  purpose     TEXT NOT NULL DEFAULT 'login',
  attempts    INTEGER NOT NULL DEFAULT 0,
  expires_at  TEXT NOT NULL,
  consumed_at TEXT,
  created_at  TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_otp_user ON otp_codes(user_id, purpose);

CREATE TABLE IF NOT EXISTS courses (
  id                TEXT PRIMARY KEY,
  title             TEXT NOT NULL,
  category          TEXT NOT NULL,
  duration          TEXT NOT NULL,
  instructor        TEXT NOT NULL,
  with_placements   INTEGER NOT NULL CHECK (with_placements >= 0),
  without_placements INTEGER NOT NULL CHECK (without_placements >= 0),
  cert_prefix       TEXT NOT NULL,
  image             TEXT NOT NULL DEFAULT 'logo.png',
  summary           TEXT NOT NULL DEFAULT '',
  modules           TEXT NOT NULL DEFAULT '[]',
  is_published      INTEGER NOT NULL DEFAULT 1,
  sort_order        INTEGER NOT NULL DEFAULT 0,
  created_at        TEXT NOT NULL,
  updated_at        TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_courses_category ON courses(category, is_published);

CREATE TABLE IF NOT EXISTS faculty (
  id          TEXT PRIMARY KEY,
  user_id     TEXT REFERENCES users(id) ON DELETE SET NULL,
  name        TEXT NOT NULL,
  role        TEXT NOT NULL,
  experience  TEXT NOT NULL DEFAULT '',
  skills      TEXT NOT NULL DEFAULT '',
  sort_order  INTEGER NOT NULL DEFAULT 0,
  created_at  TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS announcements (
  id           TEXT PRIMARY KEY,
  tag          TEXT NOT NULL,
  title        TEXT NOT NULL,
  body         TEXT NOT NULL,
  is_published INTEGER NOT NULL DEFAULT 1,
  created_by   TEXT REFERENCES users(id) ON DELETE SET NULL,
  created_at   TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS enrollments (
  id             TEXT PRIMARY KEY,
  user_id        TEXT REFERENCES users(id) ON DELETE SET NULL,
  student_name   TEXT NOT NULL,
  phone          TEXT NOT NULL,
  email          TEXT,
  course_id      TEXT NOT NULL REFERENCES courses(id),
  course_title   TEXT NOT NULL,
  track          TEXT NOT NULL CHECK (track IN ('With Placements', 'Without Placements')),
  amount_inr     INTEGER NOT NULL CHECK (amount_inr >= 0),
  payment_method TEXT NOT NULL DEFAULT 'UPI / QR',
  status         TEXT NOT NULL DEFAULT 'pending'
                 CHECK (status IN ('pending', 'verified', 'cancelled')),
  notes          TEXT,
  terms_accepted_at TEXT,
  policy_version    TEXT,
  qualification_level        TEXT,
  qualification_institution  TEXT,
  qualification_year         INTEGER,
  created_at     TEXT NOT NULL,
  updated_at     TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_enrollments_course ON enrollments(course_id);
CREATE INDEX IF NOT EXISTS idx_enrollments_created ON enrollments(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_enrollments_user ON enrollments(user_id);

CREATE TABLE IF NOT EXISTS enquiries (
  id         TEXT PRIMARY KEY,
  name       TEXT NOT NULL,
  phone      TEXT NOT NULL,
  email      TEXT,
  course     TEXT,
  message    TEXT NOT NULL,
  status     TEXT NOT NULL DEFAULT 'new'
             CHECK (status IN ('new', 'contacted', 'closed')),
  consent_at     TEXT,
  policy_version TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_enquiries_created ON enquiries(created_at DESC);

CREATE TABLE IF NOT EXISTS certificates (
  id            TEXT PRIMARY KEY,
  serial_no     TEXT,
  user_id       TEXT REFERENCES users(id) ON DELETE SET NULL,
  student_name  TEXT NOT NULL,
  course_id     TEXT REFERENCES courses(id) ON DELETE SET NULL,
  course_title  TEXT NOT NULL,
  issued_on     TEXT NOT NULL,
  grade         TEXT NOT NULL DEFAULT 'A+ (Distinction)',
  status        TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'revoked')),
  created_by    TEXT REFERENCES users(id) ON DELETE SET NULL,
  created_at    TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_certificates_user ON certificates(user_id);

CREATE TABLE IF NOT EXISTS guidance_leads (
  id                        TEXT PRIMARY KEY,
  name                      TEXT NOT NULL,
  phone                     TEXT NOT NULL,
  email                     TEXT,
  interest                  TEXT,
  goal                      TEXT,
  background                TEXT,
  budget                    TEXT,
  maths                     TEXT,
  recommended_course_id     TEXT REFERENCES courses(id) ON DELETE SET NULL,
  recommended_course_title  TEXT,
  match_percent             INTEGER,
  answers                   TEXT NOT NULL DEFAULT '{}',
  notes                     TEXT,
  status                    TEXT NOT NULL DEFAULT 'new' CHECK (status IN ('new', 'contacted', 'closed')),
  consent_at                TEXT,
  policy_version            TEXT,
  created_at                TEXT NOT NULL,
  updated_at                TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_guidance_status ON guidance_leads(status, created_at);

CREATE TABLE IF NOT EXISTS faculty_notes (
  id               TEXT PRIMARY KEY,
  faculty_user_id  TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  course_id        TEXT REFERENCES courses(id) ON DELETE SET NULL,
  title            TEXT NOT NULL,
  body             TEXT NOT NULL DEFAULT '',
  is_published     INTEGER NOT NULL DEFAULT 1,
  created_at       TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_notes_faculty ON faculty_notes(faculty_user_id, created_at DESC);

-- Admission documents are stored as files under server/data/documents; this
-- table holds metadata, status and the audit trail. One active file per type.
CREATE TABLE IF NOT EXISTS student_documents (
  id            TEXT PRIMARY KEY,
  enrollment_id TEXT NOT NULL REFERENCES enrollments(id) ON DELETE CASCADE,
  doc_type      TEXT NOT NULL CHECK (doc_type IN ('id_proof', 'qualification_certificate', 'marksheet', 'photo')),
  original_name TEXT NOT NULL,
  mime_type     TEXT NOT NULL CHECK (mime_type IN ('application/pdf', 'image/jpeg', 'image/png')),
  size_bytes    INTEGER NOT NULL CHECK (size_bytes > 0),
  sha256        TEXT NOT NULL,
  storage_key   TEXT NOT NULL UNIQUE,
  status        TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'verified', 'rejected')),
  review_notes  TEXT,
  reviewed_by   TEXT REFERENCES users(id) ON DELETE SET NULL,
  reviewed_at   TEXT,
  uploaded_at   TEXT NOT NULL,
  updated_at    TEXT NOT NULL
);
CREATE UNIQUE INDEX IF NOT EXISTS idx_documents_enrollment_type ON student_documents(enrollment_id, doc_type);
CREATE INDEX IF NOT EXISTS idx_documents_status ON student_documents(status, uploaded_at DESC);

-- Recurring weekly class timetable. Batch is the morning/evening/weekend cohort;
-- times are campus-local IST strings so they render without timezone math.
CREATE TABLE IF NOT EXISTS class_sessions (
  id           TEXT PRIMARY KEY,
  course_id    TEXT NOT NULL REFERENCES courses(id) ON DELETE CASCADE,
  batch        TEXT NOT NULL CHECK (batch IN ('Morning', 'Evening', 'Weekend')),
  day_of_week  INTEGER NOT NULL CHECK (day_of_week BETWEEN 1 AND 7),
  start_time   TEXT NOT NULL,
  end_time     TEXT NOT NULL,
  room         TEXT NOT NULL,
  title        TEXT NOT NULL,
  is_published INTEGER NOT NULL DEFAULT 1,
  created_at   TEXT NOT NULL,
  updated_at   TEXT NOT NULL,
  CHECK (end_time > start_time)
);
CREATE UNIQUE INDEX IF NOT EXISTS idx_class_sessions_slot
  ON class_sessions(course_id, batch, day_of_week, start_time);
CREATE INDEX IF NOT EXISTS idx_class_sessions_course
  ON class_sessions(course_id, is_published, day_of_week, start_time);

-- Class attendance is recorded per scheduled slot, per calendar date and per
-- enrollment. The unique key makes the faculty save operation an idempotent
-- upsert, so correcting a status never duplicates a roll-call row.
CREATE TABLE IF NOT EXISTS attendance (
  id               TEXT PRIMARY KEY,
  class_session_id TEXT NOT NULL REFERENCES class_sessions(id) ON DELETE CASCADE,
  enrollment_id    TEXT NOT NULL REFERENCES enrollments(id) ON DELETE CASCADE,
  attendance_date  TEXT NOT NULL,
  status           TEXT NOT NULL CHECK (status IN ('present', 'absent', 'late', 'excused')),
  notes            TEXT,
  marked_by        TEXT REFERENCES users(id) ON DELETE SET NULL,
  marked_at        TEXT NOT NULL,
  created_at       TEXT NOT NULL,
  updated_at       TEXT NOT NULL,
  UNIQUE (class_session_id, enrollment_id, attendance_date)
);
CREATE INDEX IF NOT EXISTS idx_attendance_enrollment
  ON attendance(enrollment_id, attendance_date DESC);
CREATE INDEX IF NOT EXISTS idx_attendance_class_date
  ON attendance(class_session_id, attendance_date DESC);
