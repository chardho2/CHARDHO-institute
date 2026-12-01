import { Router } from 'express';
import { z } from 'zod';
import { all, get, run } from '../db.js';
import { ApiError } from '../lib/errors.js';
import { validate } from '../middleware/validate.js';
import { authenticate, requireRole } from '../middleware/auth.js';
import { nextCertificateSerial } from '../lib/certificates.js';
import {
  attendanceByCourse,
  attendanceSummary,
  recordsForStudent,
} from '../lib/attendance.js';
import {
  serializeCertificate,
  serializeClassSession,
  serializeEnrollment,
  serializeNote,
  serializeUser,
} from '../lib/serialize.js';

const router = Router();
router.use(authenticate, requireRole('student'));

const certificateRequestSchema = z.object({
  courseId: z.string().trim().min(1).max(64),
});

function myEnrollments(userId) {
  return all(
    'SELECT * FROM enrollments WHERE user_id = ? ORDER BY created_at DESC',
    userId,
  );
}

function myCertificates(userId) {
  return all('SELECT * FROM certificates WHERE user_id = ? ORDER BY created_at DESC', userId);
}

/** Published notes for the courses this student is enrolled in. */
function notesForStudent(userId) {
  return all(
    `SELECT n.*, c.title AS course_title
     FROM faculty_notes n
     LEFT JOIN courses c ON c.id = n.course_id
     WHERE n.is_published = 1
       AND (n.course_id IS NULL OR n.course_id IN (
         SELECT course_id FROM enrollments WHERE user_id = ?
       ))
     ORDER BY n.created_at DESC
     LIMIT 50`,
    userId,
  );
}

function timetableForStudent(userId) {
  return all(
    `SELECT t.*, c.title AS course_title, c.instructor
     FROM class_sessions t
     JOIN courses c ON c.id = t.course_id
     WHERE t.is_published = 1
       AND t.course_id IN (
         SELECT course_id FROM enrollments WHERE user_id = ? AND status != 'cancelled'
       )
     ORDER BY c.sort_order,
              CASE t.batch WHEN 'Morning' THEN 0 WHEN 'Evening' THEN 1 ELSE 2 END,
              t.day_of_week, t.start_time`,
    userId,
  );
}

router.get('/dashboard', (req, res) => {
  const enrollments = myEnrollments(req.user.id);
  const certificates = myCertificates(req.user.id);
  const notes = notesForStudent(req.user.id);
  const timetable = timetableForStudent(req.user.id);
  const attendance = recordsForStudent(req.user.id);
  res.json({
    data: {
      user: serializeUser(req.user),
      enrollments: enrollments.map(serializeEnrollment),
      certificates: certificates.map(serializeCertificate),
      notes: notes.map((note) => ({
        ...serializeNote(note),
        courseTitle: note.course_title ?? null,
      })),
      timetable: timetable.map(serializeClassSession),
      attendance: {
        summary: attendanceSummary(attendance),
        byCourse: attendanceByCourse(attendance),
      },
    },
  });
});

router.get('/attendance', (req, res) => {
  const records = recordsForStudent(req.user.id);
  res.json({
    data: {
      summary: attendanceSummary(records),
      byCourse: attendanceByCourse(records),
      records,
    },
  });
});

router.get('/timetable', (req, res) => {
  res.json({ data: timetableForStudent(req.user.id).map(serializeClassSession) });
});

router.get('/enrollments', (req, res) => {
  res.json({ data: myEnrollments(req.user.id).map(serializeEnrollment) });
});

router.get('/certificates', (req, res) => {
  res.json({ data: myCertificates(req.user.id).map(serializeCertificate) });
});

router.get('/notes', (req, res) => {
  const rows = notesForStudent(req.user.id);
  res.json({
    data: rows.map((note) => ({ ...serializeNote(note), courseTitle: note.course_title ?? null })),
  });
});

/**
 * Register a course-completion credential for the signed-in student.
 * The name is taken from the account (never the request) so a student cannot
 * mint a certificate in someone else's name, and enrollment is required.
 */
router.post('/certificates', validate({ body: certificateRequestSchema }), (req, res) => {
  const { courseId } = req.body;
  const enrollment = get(
    "SELECT * FROM enrollments WHERE user_id = ? AND course_id = ? AND status != 'cancelled'",
    req.user.id,
    courseId,
  );
  if (!enrollment) {
    throw ApiError.forbidden('You are not enrolled in that program');
  }

  const course = get('SELECT * FROM courses WHERE id = ?', courseId);
  if (!course) throw ApiError.notFound('Course not found');

  let credentialId = `${course.cert_prefix}-${1000 + Math.floor(Math.random() * 9000)}`;
  for (let i = 0; i < 8 && get('SELECT 1 AS ok FROM certificates WHERE id = ?', credentialId); i += 1) {
    credentialId = `${course.cert_prefix}-${1000 + Math.floor(Math.random() * 9000)}`;
  }
  if (get('SELECT 1 AS ok FROM certificates WHERE id = ?', credentialId)) {
    throw ApiError.conflict('Could not allocate a credential ID. Please retry.');
  }

  const issuedOn = new Date().toLocaleDateString('en-IN', {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  });
  const timestamp = new Date().toISOString();
  const serial = nextCertificateSerial();
  run(
    `INSERT INTO certificates (id, serial_no, user_id, student_name, course_id, course_title, issued_on, grade, status, created_by, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, 'A+ (Distinction)', 'active', ?, ?)`,
    credentialId,
    serial,
    req.user.id,
    req.user.name,
    course.id,
    course.title,
    issuedOn,
    req.user.id,
    timestamp,
  );

  const row = get('SELECT * FROM certificates WHERE id = ?', credentialId);
  res.status(201).json({
    data: serializeCertificate(row),
    message: `Credential ${credentialId} (serial ${serial}) issued. It is verifiable on the public verification page.`,
  });
});

export default router;
