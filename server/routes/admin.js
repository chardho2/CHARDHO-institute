import { Router } from 'express';
import { randomUUID } from 'node:crypto';
import { z } from 'zod';
import config from '../config.js';
import { all, get, run } from '../db.js';
import { ApiError } from '../lib/errors.js';
import { validate } from '../middleware/validate.js';
import { authenticate, requireRole } from '../middleware/auth.js';
import { credentialId } from '../lib/ids.js';
import { nextCertificateSerial } from '../lib/certificates.js';
import { hashPassword } from '../lib/passwords.js';
import { normalizePhone } from '../lib/phone.js';
import { databaseInventory } from '../lib/database-inventory.js';
import {
  ATTENDANCE_STATUSES,
  attendanceRegister,
  campusAttendanceSummary,
  campusToday,
  isCalendarDate,
  saveAttendance,
} from '../lib/attendance.js';
import {
  readDocumentFile,
  serializeDocument,
} from '../lib/documents.js';
import {
  serializeAnnouncement,
  serializeCertificate,
  serializeClassSession,
  serializeCourse,
  serializeEnrollment,
  serializeEnquiry,
  serializeGuidanceLead,
  serializeUser,
} from '../lib/serialize.js';

const router = Router();
router.use(authenticate, requireRole('admin'));

const paginationSchema = z.object({
  limit: z.coerce.number().int().min(1).max(100).default(25),
  offset: z.coerce.number().int().min(0).default(0),
});

const enrollmentQuerySchema = paginationSchema.extend({
  status: z.enum(['pending', 'verified', 'cancelled']).optional(),
  q: z.string().trim().max(120).optional(),
});

const courseInputSchema = z.object({
  title: z.string().trim().min(2).max(160),
  category: z.string().trim().min(2).max(60),
  duration: z.string().trim().min(1).max(60).default('6 Months'),
  instructor: z.string().trim().min(2).max(120),
  withPlacements: z.coerce.number().int().min(0).max(10_000_000),
  withoutPlacements: z.coerce.number().int().min(0).max(10_000_000),
  certPrefix: z
    .string()
    .trim()
    .regex(/^CHARDHO-[A-Z0-9]{1,8}(-\d{4})?$/, 'Use a prefix like CHARDHO-NEW-2026')
    .optional(),
  image: z.string().trim().max(200).default('logo.png'),
  summary: z.string().trim().max(2000).default(''),
  modules: z.array(z.string().trim().max(200)).max(60).default([]),
  isPublished: z.boolean().default(true),
});

const coursePatchSchema = courseInputSchema.partial();

const announcementSchema = z.object({
  tag: z.string().trim().min(2).max(40).default('Campus Alert'),
  title: z.string().trim().min(3).max(160),
  body: z.string().trim().min(3).max(2000),
});

const statusPatchSchema = z.object({
  status: z.enum(['pending', 'verified', 'cancelled']),
  notes: z.string().trim().max(500).optional(),
});

const enquiryPatchSchema = z.object({
  status: z.enum(['new', 'contacted', 'closed']),
});

const issueCertificateSchema = z.object({
  studentName: z.string().trim().min(2).max(120),
  courseId: z.string().trim().min(1).max(64),
  grade: z.string().trim().max(60).default('A+ (Distinction)'),
  studentEmail: z.string().trim().email().max(160).optional(),
});

const userCreateSchema = z
  .object({
    role: z.enum(['student', 'faculty']),
    name: z.string().trim().min(2).max(120),
    email: z.string().trim().email().max(160),
    phone: z
      .string()
      .trim()
      .max(25)
      .refine((value) => !value || Boolean(normalizePhone(value)), 'Enter a valid mobile number')
      .optional(),
    password: z.string().min(8, 'Use at least 8 characters').max(200),
    rollNo: z
      .string()
      .trim()
      .regex(/^[A-Za-z0-9][A-Za-z0-9-]{2,39}$/, 'Use letters, digits and dashes')
      .optional(),
    department: z.string().trim().max(120).optional(),
  })
  .superRefine((value, ctx) => {
    if (value.role === 'student' && !value.rollNo) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['rollNo'],
        message: 'A student account needs a roll number',
      });
    }
  });

const userPatchSchema = z.object({
  isActive: z.boolean(),
});

const TIME_PATTERN = /^([01]\d|2[0-3]):[0-5]\d$/;

const timetableInputSchema = z
  .object({
    courseId: z.string().trim().min(1).max(64),
    batch: z.enum(['Morning', 'Evening', 'Weekend']),
    dayOfWeek: z.coerce.number().int().min(1).max(7),
    startTime: z.string().regex(TIME_PATTERN, 'Use a 24-hour time like 07:00'),
    endTime: z.string().regex(TIME_PATTERN, 'Use a 24-hour time like 09:00'),
    room: z.string().trim().min(1).max(60),
    title: z.string().trim().min(2).max(120),
    isPublished: z.boolean().default(true),
  })
  .superRefine((value, ctx) => {
    if (value.endTime <= value.startTime) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['endTime'],
        message: 'End time must be after start time',
      });
    }
  });

const timetablePatchSchema = z
  .object({
    courseId: z.string().trim().min(1).max(64).optional(),
    batch: z.enum(['Morning', 'Evening', 'Weekend']).optional(),
    dayOfWeek: z.coerce.number().int().min(1).max(7).optional(),
    startTime: z.string().regex(TIME_PATTERN, 'Use a 24-hour time like 07:00').optional(),
    endTime: z.string().regex(TIME_PATTERN, 'Use a 24-hour time like 09:00').optional(),
    room: z.string().trim().min(1).max(60).optional(),
    title: z.string().trim().min(2).max(120).optional(),
    isPublished: z.boolean().optional(),
  })
  .superRefine((value, ctx) => {
    if (value.startTime && value.endTime && value.endTime <= value.startTime) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['endTime'],
        message: 'End time must be after start time',
      });
    }
  });

const timetableQuerySchema = paginationSchema.extend({
  courseId: z.string().trim().max(64).optional(),
  batch: z.enum(['Morning', 'Evening', 'Weekend']).optional(),
});

const attendanceQuerySchema = z.object({
  date: z.string().trim().refine(isCalendarDate, 'Use a date like 2026-11-30').optional(),
  courseId: z.string().trim().max(64).optional(),
});

const attendanceSaveSchema = z.object({
  classSessionId: z.string().trim().min(1).max(80),
  date: z.string().trim().refine(isCalendarDate, 'Use a date like 2026-11-30'),
  records: z
    .array(
      z.object({
        enrollmentId: z.string().trim().min(1).max(80),
        status: z.enum(ATTENDANCE_STATUSES),
        notes: z.string().trim().max(240).optional(),
      }),
    )
    .min(1)
    .max(300),
});

const attendanceSummaryQuerySchema = z.object({
  courseId: z.string().trim().max(64).optional(),
});

const documentQuerySchema = paginationSchema.extend({
  status: z.enum(['pending', 'verified', 'rejected']).optional(),
  q: z.string().trim().max(120).optional(),
});

const documentReviewSchema = z
  .object({
    status: z.enum(['verified', 'rejected']),
    notes: z.string().trim().max(500).optional(),
  })
  .superRefine((value, ctx) => {
    if (value.status === 'rejected' && !value.notes) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['notes'],
        message: 'Tell the applicant why the document was rejected',
      });
    }
  });

const guidanceQuerySchema = paginationSchema.extend({
  status: z.enum(['new', 'contacted', 'closed']).optional(),
  q: z.string().trim().max(120).optional(),
});

const guidancePatchSchema = z.object({
  status: z.enum(['new', 'contacted', 'closed']),
  notes: z.string().trim().max(500).optional(),
});

function slugify(title) {
  return title
    .toLowerCase()
    .replace(/&/g, 'and')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 60) || 'course';
}

function uniqueCourseId(title) {
  const base = slugify(title);
  let candidate = base;
  let counter = 2;
  while (get('SELECT 1 AS ok FROM courses WHERE id = ?', candidate)) {
    candidate = `${base}-${counter}`;
    counter += 1;
  }
  return candidate;
}

// ------------------------------------------------------------------ Summary
router.get('/summary', (_req, res) => {
  const count = (sql, ...params) => get(sql, ...params).count;
  const courseCount = count('SELECT COUNT(*) AS count FROM courses WHERE is_published = 1');
  const enrollmentCount = count('SELECT COUNT(*) AS count FROM enrollments');
  const verifiedEnrollments = count("SELECT COUNT(*) AS count FROM enrollments WHERE status = 'verified'");
  const pendingEnrollments = count("SELECT COUNT(*) AS count FROM enrollments WHERE status = 'pending'");
  const placementCount = count(
    "SELECT COUNT(*) AS count FROM enrollments WHERE status = 'verified' AND track = 'With Placements'",
  );
  const activeCertificates = count("SELECT COUNT(*) AS count FROM certificates WHERE status = 'active'");
  const newEnquiries = count("SELECT COUNT(*) AS count FROM enquiries WHERE status = 'new'");
  const pendingDocuments = count(
    "SELECT COUNT(*) AS count FROM student_documents WHERE status = 'pending'",
  );
  const verifiedDocuments = count(
    "SELECT COUNT(*) AS count FROM student_documents WHERE status = 'verified'",
  );
  const weeklyClasses = count(
    'SELECT COUNT(*) AS count FROM class_sessions WHERE is_published = 1',
  );
  const attendanceRecords = count('SELECT COUNT(*) AS count FROM attendance');
  const attendedRecords = count(
    "SELECT COUNT(*) AS count FROM attendance WHERE status IN ('present', 'late')",
  );
  const guidanceLeads = count('SELECT COUNT(*) AS count FROM guidance_leads');
  const newGuidanceLeads = count("SELECT COUNT(*) AS count FROM guidance_leads WHERE status = 'new'");
  const revenue = get(
    "SELECT COALESCE(SUM(amount_inr), 0) AS total FROM enrollments WHERE status = 'verified'",
  ).total;

  const recent = all('SELECT * FROM enrollments ORDER BY created_at DESC LIMIT 5');

  res.json({
    data: {
      courses: courseCount,
      enrollments: enrollmentCount,
      verifiedEnrollments,
      pendingEnrollments,
      placementRatio: verifiedEnrollments
        ? Math.round((placementCount / verifiedEnrollments) * 100)
        : 0,
      activeCertificates,
      newEnquiries,
      pendingDocuments,
      verifiedDocuments,
      weeklyClasses,
      attendanceRecords,
      attendanceRate: attendanceRecords
        ? Math.round((attendedRecords / attendanceRecords) * 100)
        : null,
      guidanceLeads,
      newGuidanceLeads,
      revenueInr: revenue,
      recentEnrollments: recent.map(serializeEnrollment),
    },
  });
});

// ----------------------------------------------------------------- Database
/** Read-only inventory of the installed database (admin only). */
router.get('/database', (_req, res) => {
  res.json({ data: databaseInventory() });
});

// ---------------------------------------------------------- Guidance leads
router.get('/guidance', validate({ query: guidanceQuerySchema }), (req, res) => {
  const { limit, offset, status, q } = req.query;
  const conditions = [];
  const params = [];
  if (status) {
    conditions.push('status = ?');
    params.push(status);
  }
  if (q) {
    conditions.push('(name LIKE ? OR phone LIKE ? OR recommended_course_title LIKE ? OR interest LIKE ?)');
    params.push(`%${q}%`, `%${q}%`, `%${q}%`, `%${q}%`);
  }
  const where = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';
  const total = get(`SELECT COUNT(*) AS count FROM guidance_leads ${where}`, ...params).count;
  const rows = all(
    `SELECT * FROM guidance_leads ${where} ORDER BY created_at DESC LIMIT ? OFFSET ?`,
    ...params,
    limit,
    offset,
  );
  res.json({
    data: rows.map(serializeGuidanceLead),
    meta: { total, limit, offset, newCount: get("SELECT COUNT(*) AS count FROM guidance_leads WHERE status = 'new'").count },
  });
});

router.patch('/guidance/:id', validate({ body: guidancePatchSchema }), (req, res) => {
  const row = get('SELECT * FROM guidance_leads WHERE id = ?', req.params.id);
  if (!row) throw ApiError.notFound('Guidance lead not found');
  run(
    'UPDATE guidance_leads SET status = ?, notes = COALESCE(?, notes), updated_at = ? WHERE id = ?',
    req.body.status,
    req.body.notes ?? null,
    new Date().toISOString(),
    row.id,
  );
  res.json({ data: serializeGuidanceLead(get('SELECT * FROM guidance_leads WHERE id = ?', row.id)) });
});

// -------------------------------------------------------------- Enrollments
router.get('/enrollments', validate({ query: enrollmentQuerySchema }), (req, res) => {
  const { limit, offset, status, q } = req.query;
  const conditions = [];
  const params = [];
  if (status) {
    conditions.push('status = ?');
    params.push(status);
  }
  if (q) {
    conditions.push('(student_name LIKE ? OR phone LIKE ? OR id LIKE ?)');
    params.push(`%${q}%`, `%${q}%`, `%${q}%`);
  }
  const where = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';
  const total = get(`SELECT COUNT(*) AS count FROM enrollments ${where}`, ...params).count;
  const rows = all(
    `SELECT * FROM enrollments ${where} ORDER BY created_at DESC LIMIT ? OFFSET ?`,
    ...params,
    limit,
    offset,
  );
  res.json({
    data: rows.map(serializeEnrollment),
    meta: { total, limit, offset },
  });
});

router.patch(
  '/enrollments/:id',
  validate({ body: statusPatchSchema }),
  (req, res) => {
    const row = get('SELECT * FROM enrollments WHERE id = ?', req.params.id);
    if (!row) throw ApiError.notFound('Enrollment not found');
    run(
      'UPDATE enrollments SET status = ?, notes = COALESCE(?, notes), updated_at = ? WHERE id = ?',
      req.body.status,
      req.body.notes ?? null,
      new Date().toISOString(),
      row.id,
    );
    res.json({ data: serializeEnrollment(get('SELECT * FROM enrollments WHERE id = ?', row.id)) });
  },
);

// ---------------------------------------------------------------- Enquiries
router.get('/enquiries', validate({ query: paginationSchema }), (req, res) => {
  const { limit, offset } = req.query;
  const total = get('SELECT COUNT(*) AS count FROM enquiries').count;
  const rows = all(
    'SELECT * FROM enquiries ORDER BY created_at DESC LIMIT ? OFFSET ?',
    limit,
    offset,
  );
  res.json({ data: rows.map(serializeEnquiry), meta: { total, limit, offset } });
});

router.patch(
  '/enquiries/:id',
  validate({ body: enquiryPatchSchema }),
  (req, res) => {
    const row = get('SELECT * FROM enquiries WHERE id = ?', req.params.id);
    if (!row) throw ApiError.notFound('Enquiry not found');
    run(
      'UPDATE enquiries SET status = ?, updated_at = ? WHERE id = ?',
      req.body.status,
      new Date().toISOString(),
      row.id,
    );
    res.json({ data: serializeEnquiry(get('SELECT * FROM enquiries WHERE id = ?', row.id)) });
  },
);

// ------------------------------------------------------------- Attendance
router.get('/attendance', validate({ query: attendanceQuerySchema }), (req, res) => {
  const date = req.query.date || campusToday();
  res.json({
    data: attendanceRegister({
      date,
      courseId: req.query.courseId ?? null,
    }),
  });
});

router.get('/attendance/summary', validate({ query: attendanceSummaryQuerySchema }), (req, res) => {
  res.json({
    data: campusAttendanceSummary({ courseId: req.query.courseId ?? null }),
  });
});

router.post('/attendance', validate({ body: attendanceSaveSchema }), (req, res) => {
  const result = saveAttendance({ ...req.body, actor: req.user });
  res.json({
    data: result,
    message: `Attendance saved for ${result.saved} student${result.saved === 1 ? '' : 's'} on ${result.date}.`,
  });
});

// ------------------------------------------------------------- Timetable
const TIMETABLE_SELECT = `
  SELECT t.*, c.title AS course_title, c.instructor
  FROM class_sessions t
  JOIN courses c ON c.id = t.course_id
`;

router.get('/timetable', validate({ query: timetableQuerySchema }), (req, res) => {
  const { limit, offset, courseId, batch } = req.query;
  const conditions = [];
  const params = [];
  if (courseId) {
    conditions.push('t.course_id = ?');
    params.push(courseId);
  }
  if (batch) {
    conditions.push('t.batch = ?');
    params.push(batch);
  }
  const where = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';
  const rows = all(
    `${TIMETABLE_SELECT} ${where}
     ORDER BY c.sort_order,
              CASE t.batch WHEN 'Morning' THEN 0 WHEN 'Evening' THEN 1 ELSE 2 END,
              t.day_of_week, t.start_time
     LIMIT ? OFFSET ?`,
    ...params,
    limit,
    offset,
  );
  const total = get(
    `SELECT COUNT(*) AS count FROM class_sessions t ${where}`,
    ...params,
  ).count;
  res.json({
    data: rows.map(serializeClassSession),
    meta: { count: rows.length, total, limit, offset },
  });
});

/**
 * The unique index on (course_id, batch, day_of_week, start_time) is the final
 * guard, but checking first keeps an expected clash out of the database error
 * log and returns a message that names the actual problem.
 */
function ensureSlotAvailable({ courseId, batch, dayOfWeek, startTime, excludeId = null }) {
  const clash = excludeId
    ? get(
        `SELECT id FROM class_sessions
         WHERE course_id = ? AND batch = ? AND day_of_week = ? AND start_time = ? AND id != ?
         LIMIT 1`,
        courseId,
        batch,
        dayOfWeek,
        startTime,
        excludeId,
      )
    : get(
        `SELECT id FROM class_sessions
         WHERE course_id = ? AND batch = ? AND day_of_week = ? AND start_time = ?
         LIMIT 1`,
        courseId,
        batch,
        dayOfWeek,
        startTime,
      );
  if (clash) {
    throw ApiError.conflict('That batch already has a class at this day and time.');
  }
}

router.post('/timetable', validate({ body: timetableInputSchema }), (req, res) => {
  const body = req.body;
  const course = get('SELECT * FROM courses WHERE id = ?', body.courseId);
  if (!course) throw ApiError.notFound('Course not found');
  ensureSlotAvailable({
    courseId: course.id,
    batch: body.batch,
    dayOfWeek: body.dayOfWeek,
    startTime: body.startTime,
  });
  const id = `CLS-${randomUUID()}`;
  const timestamp = new Date().toISOString();
  run(
    `INSERT INTO class_sessions
       (id, course_id, batch, day_of_week, start_time, end_time, room, title,
        is_published, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    id,
    course.id,
    body.batch,
    body.dayOfWeek,
    body.startTime,
    body.endTime,
    body.room,
    body.title,
    body.isPublished ? 1 : 0,
    timestamp,
    timestamp,
  );
  const row = get(`${TIMETABLE_SELECT} WHERE t.id = ?`, id);
  res.status(201).json({
    data: serializeClassSession(row),
    message: `${course.title} · ${body.batch} class added to the timetable.`,
  });
});

router.patch(
  '/timetable/:id',
  validate({ body: timetablePatchSchema }),
  (req, res) => {
    const row = get('SELECT * FROM class_sessions WHERE id = ?', req.params.id);
    if (!row) throw ApiError.notFound('Class session not found');
    const body = req.body;
    if (body.courseId && !get('SELECT 1 AS ok FROM courses WHERE id = ?', body.courseId)) {
      throw ApiError.notFound('Course not found');
    }
    const startTime = body.startTime ?? row.start_time;
    const endTime = body.endTime ?? row.end_time;
    if (endTime <= startTime) {
      throw new ApiError(422, 'validation_failed', 'End time must be after start time');
    }
    ensureSlotAvailable({
      courseId: body.courseId ?? row.course_id,
      batch: body.batch ?? row.batch,
      dayOfWeek: body.dayOfWeek ?? row.day_of_week,
      startTime,
      excludeId: row.id,
    });
    run(
      `UPDATE class_sessions
       SET course_id = ?, batch = ?, day_of_week = ?, start_time = ?, end_time = ?,
           room = ?, title = ?, is_published = ?, updated_at = ?
       WHERE id = ?`,
      body.courseId ?? row.course_id,
      body.batch ?? row.batch,
      body.dayOfWeek ?? row.day_of_week,
      startTime,
      endTime,
      body.room ?? row.room,
      body.title ?? row.title,
      body.isPublished === undefined ? row.is_published : (body.isPublished ? 1 : 0),
      new Date().toISOString(),
      row.id,
    );
    const updated = get(`${TIMETABLE_SELECT} WHERE t.id = ?`, row.id);
    res.json({
      data: serializeClassSession(updated),
      message: body.isPublished === undefined
        ? 'Class timing updated.'
        : `Class ${body.isPublished ? 'published' : 'hidden'} from the public timetable.`,
    });
  },
);

router.delete('/timetable/:id', (req, res) => {
  const row = get('SELECT * FROM class_sessions WHERE id = ?', req.params.id);
  if (!row) throw ApiError.notFound('Class session not found');
  run('DELETE FROM class_sessions WHERE id = ?', row.id);
  res.json({ data: { deleted: true, id: row.id }, message: 'Class removed from the timetable.' });
});

// --------------------------------------------------------- Document review
const DOCUMENT_SELECT = `
  SELECT d.*, e.student_name, e.id AS enrollment_reference, e.course_title,
         e.qualification_level, e.qualification_institution, e.qualification_year
  FROM student_documents d
  JOIN enrollments e ON e.id = d.enrollment_id
`;

router.get('/documents', validate({ query: documentQuerySchema }), (req, res) => {
  const { limit, offset, status, q } = req.query;
  const conditions = [];
  const params = [];
  if (status) {
    conditions.push('d.status = ?');
    params.push(status);
  }
  if (q) {
    conditions.push(`(
      e.student_name LIKE ? OR e.id LIKE ? OR e.course_title LIKE ?
      OR d.original_name LIKE ? OR e.qualification_institution LIKE ?
    )`);
    params.push(`%${q}%`, `%${q}%`, `%${q}%`, `%${q}%`, `%${q}%`);
  }
  const where = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';
  const rows = all(
    `${DOCUMENT_SELECT} ${where}
     ORDER BY CASE d.status WHEN 'pending' THEN 0 WHEN 'rejected' THEN 1 ELSE 2 END,
              d.uploaded_at DESC
     LIMIT ? OFFSET ?`,
    ...params,
    limit,
    offset,
  );
  const total = get(
    `SELECT COUNT(*) AS count FROM student_documents d
     JOIN enrollments e ON e.id = d.enrollment_id ${where}`,
    ...params,
  ).count;
  const counts = {
    pending: get("SELECT COUNT(*) AS count FROM student_documents WHERE status = 'pending'").count,
    verified: get("SELECT COUNT(*) AS count FROM student_documents WHERE status = 'verified'").count,
    rejected: get("SELECT COUNT(*) AS count FROM student_documents WHERE status = 'rejected'").count,
  };
  res.json({
    data: rows.map(serializeDocument),
    meta: { count: rows.length, total, limit, offset, counts },
  });
});

router.get('/documents/:id/file', (req, res) => {
  const row = get('SELECT * FROM student_documents WHERE id = ?', req.params.id);
  if (!row) throw ApiError.notFound('Document not found');
  const file = readDocumentFile(row.storage_key);
  const asciiName = row.original_name.replace(/[^\x20-\x7e]/g, '_').replace(/["\\]/g, '_');
  res.setHeader('Content-Type', row.mime_type);
  res.setHeader('Content-Disposition', `attachment; filename="${asciiName}"; filename*=UTF-8''${encodeURIComponent(row.original_name)}`);
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.sendFile(file.path);
});

router.patch(
  '/documents/:id',
  validate({ body: documentReviewSchema }),
  (req, res) => {
    const row = get('SELECT * FROM student_documents WHERE id = ?', req.params.id);
    if (!row) throw ApiError.notFound('Document not found');
    const { status, notes } = req.body;
    const timestamp = new Date().toISOString();
    run(
      `UPDATE student_documents
       SET status = ?, review_notes = ?, reviewed_by = ?, reviewed_at = ?, updated_at = ?
       WHERE id = ?`,
      status,
      notes ?? null,
      req.user.id,
      timestamp,
      timestamp,
      row.id,
    );
    const updated = get(`${DOCUMENT_SELECT} WHERE d.id = ?`, row.id);
    res.json({
      data: serializeDocument(updated),
      message: status === 'verified'
        ? 'Document verified. The applicant can see the updated status.'
        : 'Document rejected. The applicant has been shown your note and can upload a replacement.',
    });
  },
);

// ------------------------------------------------------------------- Courses
router.get('/courses', (_req, res) => {
  const rows = all('SELECT * FROM courses ORDER BY sort_order, title');
  res.json({ data: rows.map(serializeCourse), meta: { count: rows.length } });
});

router.post('/courses', validate({ body: courseInputSchema }), (req, res) => {
  const body = req.body;
  const id = uniqueCourseId(body.title);
  const timestamp = new Date().toISOString();
  const certPrefix = body.certPrefix || `CHARDHO-${slugify(body.title)
    .split('-')
    .map((part) => part[0])
    .join('')
    .slice(0, 3)
    .toUpperCase()}-2026`;
  run(
    `INSERT INTO courses (id, title, category, duration, instructor, with_placements, without_placements,
                          cert_prefix, image, summary, modules, is_published, sort_order, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    id,
    body.title,
    body.category,
    body.duration,
    body.instructor,
    body.withPlacements,
    body.withoutPlacements,
    certPrefix,
    body.image,
    body.summary,
    JSON.stringify(body.modules),
    body.isPublished ? 1 : 0,
    0,
    timestamp,
    timestamp,
  );
  res.status(201).json({
    data: serializeCourse(get('SELECT * FROM courses WHERE id = ?', id)),
    message: `"${body.title}" is now live in the catalog.`,
  });
});

router.patch('/courses/:id', validate({ body: coursePatchSchema }), (req, res) => {
  const existing = get('SELECT * FROM courses WHERE id = ?', req.params.id);
  if (!existing) throw ApiError.notFound('Course not found');
  const body = req.body;
  const columnFor = {
    title: 'title',
    category: 'category',
    duration: 'duration',
    instructor: 'instructor',
    withPlacements: 'with_placements',
    withoutPlacements: 'without_placements',
    certPrefix: 'cert_prefix',
    image: 'image',
    summary: 'summary',
    isPublished: 'is_published',
  };
  const sets = [];
  const params = [];
  for (const [key, column] of Object.entries(columnFor)) {
    if (body[key] !== undefined) {
      sets.push(`${column} = ?`);
      params.push(typeof body[key] === 'boolean' ? Number(body[key]) : body[key]);
    }
  }
  if (body.modules !== undefined) {
    sets.push('modules = ?');
    params.push(JSON.stringify(body.modules));
  }
  if (!sets.length) throw ApiError.badRequest('Nothing to update');
  sets.push('updated_at = ?');
  params.push(new Date().toISOString(), req.params.id);
  run(`UPDATE courses SET ${sets.join(', ')} WHERE id = ?`, ...params);
  res.json({ data: serializeCourse(get('SELECT * FROM courses WHERE id = ?', req.params.id)) });
});

/** Courses are archived, never hard-deleted, to keep enrollment history intact. */
router.delete('/courses/:id', (req, res) => {
  const existing = get('SELECT * FROM courses WHERE id = ?', req.params.id);
  if (!existing) throw ApiError.notFound('Course not found');
  run(
    'UPDATE courses SET is_published = 0, updated_at = ? WHERE id = ?',
    new Date().toISOString(),
    existing.id,
  );
  res.json({ data: { archived: true, id: existing.id } });
});

// ------------------------------------------------------------- Announcements
router.get('/announcements', (_req, res) => {
  const rows = all('SELECT * FROM announcements ORDER BY created_at DESC LIMIT 100');
  res.json({ data: rows.map(serializeAnnouncement) });
});

router.post('/announcements', validate({ body: announcementSchema }), (req, res) => {
  const { tag, title, body } = req.body;
  const id = randomUUID();
  run(
    `INSERT INTO announcements (id, tag, title, body, is_published, created_by, created_at)
     VALUES (?, ?, ?, ?, 1, ?, ?)`,
    id,
    tag,
    title,
    body,
    req.user.id,
    new Date().toISOString(),
  );
  res.status(201).json({
    data: serializeAnnouncement(get('SELECT * FROM announcements WHERE id = ?', id)),
    message: 'Announcement broadcast to the home noticeboard.',
  });
});

router.delete('/announcements/:id', (req, res) => {
  const row = get('SELECT * FROM announcements WHERE id = ?', req.params.id);
  if (!row) throw ApiError.notFound('Announcement not found');
  run('UPDATE announcements SET is_published = 0 WHERE id = ?', row.id);
  res.json({ data: { archived: true, id: row.id } });
});

// -------------------------------------------------------------- Certificates
router.get('/certificates', validate({ query: paginationSchema }), (req, res) => {
  const { limit, offset } = req.query;
  const total = get('SELECT COUNT(*) AS count FROM certificates').count;
  const rows = all(
    'SELECT * FROM certificates ORDER BY created_at DESC LIMIT ? OFFSET ?',
    limit,
    offset,
  );
  res.json({ data: rows.map(serializeCertificate), meta: { total, limit, offset } });
});

router.post('/certificates', validate({ body: issueCertificateSchema }), (req, res) => {
  const { studentName, courseId, grade, studentEmail } = req.body;
  const course = get('SELECT * FROM courses WHERE id = ?', courseId);
  if (!course) throw ApiError.notFound('Course not found');

  let ownerId = null;
  if (studentEmail) {
    const student = get(
      "SELECT id FROM users WHERE LOWER(email) = LOWER(?) AND role = 'student'",
      studentEmail,
    );
    if (student) ownerId = student.id;
  }

  let id = credentialId(course.cert_prefix);
  for (let i = 0; i < 8 && get('SELECT 1 AS ok FROM certificates WHERE id = ?', id); i += 1) {
    id = credentialId(course.cert_prefix);
  }
  if (get('SELECT 1 AS ok FROM certificates WHERE id = ?', id)) {
    throw ApiError.conflict('Could not allocate a credential ID. Please retry.');
  }

  const issuedOn = new Date().toLocaleDateString('en-IN', {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  });
  const serial = nextCertificateSerial();
  run(
    `INSERT INTO certificates (id, serial_no, user_id, student_name, course_id, course_title, issued_on, grade, status, created_by, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'active', ?, ?)`,
    id,
    serial,
    ownerId,
    studentName,
    course.id,
    course.title,
    issuedOn,
    grade,
    req.user.id,
    new Date().toISOString(),
  );
  res.status(201).json({
    data: serializeCertificate(get('SELECT * FROM certificates WHERE id = ?', id)),
    message: `Issued credential ${id} (serial ${serial}) for ${studentName}.`,
  });
});

router.patch('/certificates/:id/revoke', (req, res) => {
  const row = get('SELECT * FROM certificates WHERE id = ?', req.params.id.toUpperCase());
  if (!row) throw ApiError.notFound('Certificate not found');
  run("UPDATE certificates SET status = 'revoked' WHERE id = ?", row.id);
  res.json({ data: serializeCertificate(get('SELECT * FROM certificates WHERE id = ?', row.id)) });
});

// --------------------------------------------------------------------- Users
router.get('/users', validate({ query: paginationSchema }), (req, res) => {
  const { limit, offset } = req.query;
  const total = get('SELECT COUNT(*) AS count FROM users').count;
  const rows = all(
    'SELECT * FROM users ORDER BY created_at DESC LIMIT ? OFFSET ?',
    limit,
    offset,
  );
  res.json({ data: rows.map(serializeUser), meta: { total, limit, offset } });
});

function accountByPhone(phone) {
  const target = normalizePhone(phone);
  if (!target) return null;
  return all('SELECT id, email, phone FROM users WHERE phone IS NOT NULL').find(
    (user) => normalizePhone(user.phone) === target,
  ) ?? null;
}

router.post('/users', validate({ body: userCreateSchema }), (req, res) => {
  const body = req.body;
  const email = body.email.trim().toLowerCase();
  const phone = body.phone ? normalizePhone(body.phone) : null;
  const rollNo = body.role === 'student' ? body.rollNo.trim().toUpperCase() : null;

  if (get('SELECT id FROM users WHERE LOWER(email) = LOWER(?)', email)) {
    throw ApiError.conflict('An account with that email address already exists.');
  }
  if (rollNo && get('SELECT id FROM users WHERE UPPER(roll_no) = UPPER(?)', rollNo)) {
    throw ApiError.conflict('That roll number is already in use.');
  }
  if (phone) {
    // Keep the mobile number unambiguous: sign-in treats it as an identifier.
    const owner = accountByPhone(phone);
    if (owner) throw ApiError.conflict('That mobile number is already linked to another account.');
  }

  const id = randomUUID();
  const timestamp = new Date().toISOString();
  const department = body.department?.trim()
    || (body.role === 'faculty' ? 'Faculty' : 'Chardho Aspire Institute');

  run(
    `INSERT INTO users
       (id, role, name, email, phone, roll_no, department, password_hash, is_active, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, 1, ?, ?)`,
    id,
    body.role,
    body.name.trim(),
    email,
    phone,
    rollNo,
    department,
    hashPassword(body.password),
    timestamp,
    timestamp,
  );

  const row = get('SELECT * FROM users WHERE id = ?', id);
  res.status(201).json({
    data: serializeUser(row),
    message: `${row.name} can now sign in as a ${row.role} with the password you set.`,
  });
});

router.patch('/users/:id', validate({ body: userPatchSchema }), (req, res) => {
  const user = get('SELECT * FROM users WHERE id = ?', req.params.id);
  if (!user) throw ApiError.notFound('User not found');
  if (user.id === req.user.id && !req.body.isActive) {
    throw ApiError.badRequest('You cannot deactivate your own account');
  }
  run(
    'UPDATE users SET is_active = ?, updated_at = ? WHERE id = ?',
    req.body.isActive ? 1 : 0,
    new Date().toISOString(),
    user.id,
  );
  if (!req.body.isActive) {
    run('UPDATE sessions SET revoked_at = ? WHERE user_id = ? AND revoked_at IS NULL', new Date().toISOString(), user.id);
  }
  res.json({ data: serializeUser(get('SELECT * FROM users WHERE id = ?', user.id)) });
});

export default router;
