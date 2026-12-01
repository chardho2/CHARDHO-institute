import { Router } from 'express';
import { z } from 'zod';
import { all, get, run } from '../db.js';
import { ApiError } from '../lib/errors.js';
import { validate } from '../middleware/validate.js';
import { authenticate, requireRole } from '../middleware/auth.js';
import {
  serializeClassSession,
  serializeEnrollment,
  serializeNote,
  serializeUser,
} from '../lib/serialize.js';
import { randomUUID } from 'node:crypto';
import {
  ATTENDANCE_STATUSES,
  attendanceRegister,
  campusToday,
  isCalendarDate,
  saveAttendance,
} from '../lib/attendance.js';

const router = Router();
router.use(authenticate, requireRole('faculty'));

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

const noteSchema = z.object({
  title: z.string().trim().min(3).max(200),
  body: z.string().trim().max(5000).optional().default(''),
  courseId: z.string().trim().max(64).optional().nullable(),
});

function facultyNotes(userId) {
  return all(
    `SELECT n.*, c.title AS course_title
     FROM faculty_notes n
     LEFT JOIN courses c ON c.id = n.course_id
     WHERE n.faculty_user_id = ?
     ORDER BY n.created_at DESC`,
    userId,
  );
}

/** Courses the mentor is assigned to, matched on the instructor name. */
function taughtCourses(name) {
  return all('SELECT * FROM courses WHERE instructor = ? ORDER BY sort_order', name);
}

function timetableForFaculty(name) {
  return all(
    `SELECT t.*, c.title AS course_title, c.instructor
     FROM class_sessions t
     JOIN courses c ON c.id = t.course_id
     WHERE c.instructor = ? AND t.is_published = 1
     ORDER BY c.sort_order,
              CASE t.batch WHEN 'Morning' THEN 0 WHEN 'Evening' THEN 1 ELSE 2 END,
              t.day_of_week, t.start_time`,
    name,
  );
}

router.get('/profile', (req, res) => {
  const directory = get('SELECT * FROM faculty WHERE user_id = ?', req.user.id);
  res.json({
    data: {
      user: serializeUser(req.user),
      directory: directory
        ? {
            id: directory.id,
            name: directory.name,
            role: directory.role,
            experience: directory.experience,
            skills: directory.skills,
          }
        : null,
      courses: taughtCourses(req.user.name).map((course) => ({
        id: course.id,
        title: course.title,
        category: course.category,
      })),
    },
  });
});

router.get('/timetable', (req, res) => {
  res.json({ data: timetableForFaculty(req.user.name).map(serializeClassSession) });
});

router.get('/summary', (req, res) => {
  const courses = taughtCourses(req.user.name);
  const courseIds = courses.map((course) => course.id);
  const placeholders = courseIds.map(() => '?').join(',');
  const studentCount = courseIds.length
    ? get(
      `SELECT COUNT(DISTINCT student_name) AS count FROM enrollments WHERE course_id IN (${placeholders})`,
      ...courseIds,
    ).count
    : 0;
  const noteCount = get(
    'SELECT COUNT(*) AS count FROM faculty_notes WHERE faculty_user_id = ?',
    req.user.id,
  ).count;
  res.json({
    data: {
      courses: courses.length,
      students: studentCount,
      publishedNotes: noteCount,
      courseIds,
    },
  });
});

router.get('/notes', (req, res) => {
  const rows = facultyNotes(req.user.id);
  res.json({
    data: rows.map((note) => ({ ...serializeNote(note), courseTitle: note.course_title ?? null })),
  });
});

router.post('/notes', validate({ body: noteSchema }), (req, res) => {
  const { title, body, courseId } = req.body;
  if (courseId && !get('SELECT 1 AS ok FROM courses WHERE id = ?', courseId)) {
    throw ApiError.badRequest('Unknown course for that note');
  }
  const id = randomUUID();
  run(
    `INSERT INTO faculty_notes (id, faculty_user_id, course_id, title, body, is_published, created_at)
     VALUES (?, ?, ?, ?, ?, 1, ?)`,
    id,
    req.user.id,
    courseId ?? null,
    title,
    body,
    new Date().toISOString(),
  );
  const row = get('SELECT * FROM faculty_notes WHERE id = ?', id);
  res.status(201).json({
    data: { ...serializeNote(row), courseTitle: null },
    message: `Published "${title}" to the student batch.`,
  });
});

router.delete('/notes/:id', (req, res) => {
  const row = get('SELECT * FROM faculty_notes WHERE id = ?', req.params.id);
  if (!row) throw ApiError.notFound('Note not found');
  if (row.faculty_user_id !== req.user.id) {
    throw ApiError.forbidden('You can only delete your own notes');
  }
  run('DELETE FROM faculty_notes WHERE id = ?', row.id);
  res.json({ data: { deleted: true, id: row.id } });
});

router.get('/attendance', validate({ query: attendanceQuerySchema }), (req, res) => {
  const date = req.query.date || campusToday();
  res.json({
    data: attendanceRegister({
      date,
      instructor: req.user.name,
      courseId: req.query.courseId ?? null,
    }),
  });
});

router.post('/attendance', validate({ body: attendanceSaveSchema }), (req, res) => {
  const result = saveAttendance({
    ...req.body,
    actor: req.user,
    instructor: req.user.name,
  });
  res.json({
    data: result,
    message: `Attendance saved for ${result.saved} student${result.saved === 1 ? '' : 's'} on ${result.date}.`,
  });
});

router.get('/students', (req, res) => {
  const courses = taughtCourses(req.user.name);
  if (!courses.length) return res.json({ data: [], meta: { count: 0 } });
  const placeholders = courses.map(() => '?').join(',');
  const rows = all(
    `SELECT * FROM enrollments WHERE course_id IN (${placeholders}) ORDER BY created_at DESC LIMIT 100`,
    ...courses.map((course) => course.id),
  );
  return res.json({ data: rows.map(serializeEnrollment), meta: { count: rows.length } });
});

export default router;
