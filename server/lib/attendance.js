import { randomUUID } from 'node:crypto';
import { all, get, run, transaction } from '../db.js';
import { ApiError } from './errors.js';
import { serializeClassSession } from './serialize.js';

export const ATTENDANCE_STATUSES = Object.freeze(['present', 'absent', 'late', 'excused']);

/** Calendar date in the campus timezone (Asia/Kolkata), as YYYY-MM-DD. */
export function campusToday(now = new Date()) {
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Asia/Kolkata',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(now);
  const value = Object.fromEntries(parts.map((part) => [part.type, part.value]));
  return `${value.year}-${value.month}-${value.day}`;
}

/** A real calendar date, not just a string of the right shape. */
export function isCalendarDate(value) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(String(value || ''))) return false;
  const [year, month, day] = value.split('-').map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  return (
    date.getUTCFullYear() === year &&
    date.getUTCMonth() === month - 1 &&
    date.getUTCDate() === day
  );
}

/** ISO weekday: Monday = 1 … Sunday = 7. */
export function weekdayForDate(value) {
  if (!isCalendarDate(value)) return null;
  const day = new Date(`${value}T00:00:00Z`).getUTCDay();
  return day === 0 ? 7 : day;
}

export function attendanceSummary(records = []) {
  const summary = { present: 0, absent: 0, late: 0, excused: 0, total: 0, percentage: null };
  for (const record of records) {
    if (!ATTENDANCE_STATUSES.includes(record?.status)) continue;
    summary[record.status] += 1;
    summary.total += 1;
  }
  if (summary.total > 0) {
    // Late arrival still attends the class; excused absence stays out of the
    // numerator but remains in the denominator for an honest percentage.
    summary.percentage = Math.round(((summary.present + summary.late) / summary.total) * 100);
  }
  return summary;
}

export function serializeAttendance(row) {
  if (!row) return null;
  return {
    id: row.id,
    attendanceDate: row.attendance_date,
    status: row.status,
    notes: row.notes ?? null,
    classSessionId: row.class_session_id,
    classTitle: row.class_title,
    courseId: row.course_id,
    courseTitle: row.course_title,
    batch: row.batch,
    dayOfWeek: row.day_of_week,
    startTime: row.start_time,
    endTime: row.end_time,
    room: row.room,
    enrollmentId: row.enrollment_id,
    studentName: row.student_name,
    rollNo: row.roll_no ?? null,
    markedAt: row.marked_at,
  };
}

function serializeRoster(row) {
  return {
    enrollmentId: row.enrollment_id,
    studentName: row.student_name,
    email: row.email ?? null,
    phone: row.phone ?? null,
    rollNo: row.roll_no ?? null,
    status: row.status ?? null,
    notes: row.notes ?? null,
    markedAt: row.marked_at ?? null,
  };
}

export function sessionRoster(sessionId, courseId, date) {
  return all(
    `SELECT e.id AS enrollment_id, e.student_name, e.email, e.phone,
            u.roll_no,
            a.id AS attendance_id, a.status, a.notes, a.marked_at
     FROM enrollments e
     LEFT JOIN users u ON u.id = e.user_id
     LEFT JOIN attendance a
       ON a.enrollment_id = e.id
      AND a.class_session_id = ?
      AND a.attendance_date = ?
     WHERE e.course_id = ?
       AND e.status != 'cancelled'
     ORDER BY e.student_name COLLATE NOCASE`,
    sessionId,
    date,
    courseId,
  ).map(serializeRoster);
}

function sessionsForDate({ date, instructor, courseId, courseIds }) {
  const weekday = weekdayForDate(date);
  if (!weekday) throw ApiError.unprocessable('Use a valid attendance date');

  const conditions = ['t.is_published = 1', 't.day_of_week = ?'];
  const params = [weekday];
  if (instructor) {
    conditions.push('c.instructor = ?');
    params.push(instructor);
  }
  if (courseId) {
    conditions.push('t.course_id = ?');
    params.push(courseId);
  }
  if (courseIds) {
    if (!courseIds.length) return [];
    conditions.push(`t.course_id IN (${courseIds.map(() => '?').join(',')})`);
    params.push(...courseIds);
  }

  return all(
    `SELECT t.*, c.title AS course_title, c.instructor
     FROM class_sessions t
     JOIN courses c ON c.id = t.course_id
     WHERE ${conditions.join(' AND ')}
     ORDER BY c.sort_order,
              CASE t.batch WHEN 'Morning' THEN 0 WHEN 'Evening' THEN 1 ELSE 2 END,
              t.start_time`,
    ...params,
  );
}

/**
 * Sessions for one date with the active enrolment roster and any marks already
 * saved. Faculty can be scoped by instructor; admins can filter by course.
 */
export function attendanceRegister({ date, instructor = null, courseId = null, courseIds = null }) {
  const sessions = sessionsForDate({ date, instructor, courseId, courseIds });
  return {
    date,
    weekday: weekdayForDate(date),
    sessions: sessions.map((session) => {
      const roster = sessionRoster(session.id, session.course_id, date);
      return {
        ...serializeClassSession(session),
        roster,
        saved: roster.filter((entry) => entry.status).length,
        summary: attendanceSummary(roster),
      };
    }),
  };
}

/** Save (or correct) a roll call. Every record must belong to the session's course. */
export function saveAttendance({ classSessionId, date, records, actor, instructor = null }) {
  if (!isCalendarDate(date)) {
    throw ApiError.unprocessable('Use a valid attendance date (YYYY-MM-DD)');
  }
  const today = campusToday();
  if (date > today) {
    throw ApiError.unprocessable('Attendance cannot be marked for a future date');
  }

  const session = get(
    `SELECT t.*, c.title AS course_title, c.instructor
     FROM class_sessions t
     JOIN courses c ON c.id = t.course_id
     WHERE t.id = ?`,
    classSessionId,
  );
  if (!session) throw ApiError.notFound('Class session not found');
  if (instructor && session.instructor !== instructor) {
    throw ApiError.forbidden('You can only mark attendance for classes you teach');
  }
  if (!session.is_published) {
    throw ApiError.unprocessable('Publish this class before marking attendance');
  }
  if (weekdayForDate(date) !== session.day_of_week) {
    throw ApiError.unprocessable(
      `This class meets on ISO weekday ${session.day_of_week}; choose a matching date`,
      { expectedWeekday: session.day_of_week, suppliedWeekday: weekdayForDate(date) },
    );
  }

  const roster = all(
    `SELECT id FROM enrollments
     WHERE course_id = ? AND status != 'cancelled'`,
    session.course_id,
  );
  const allowed = new Set(roster.map((row) => row.id));
  for (const record of records) {
    if (!allowed.has(record.enrollmentId)) {
      throw ApiError.badRequest('One of those students is not enrolled in this programme');
    }
    if (!ATTENDANCE_STATUSES.includes(record.status)) {
      throw ApiError.unprocessable('Use present, absent, late or excused for attendance');
    }
  }

  const timestamp = new Date().toISOString();
  transaction(() => {
    for (const record of records) {
      run(
        `INSERT INTO attendance
           (id, class_session_id, enrollment_id, attendance_date, status, notes,
            marked_by, marked_at, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
         ON CONFLICT (class_session_id, enrollment_id, attendance_date)
         DO UPDATE SET
           status = excluded.status,
           notes = excluded.notes,
           marked_by = excluded.marked_by,
           marked_at = excluded.marked_at,
           updated_at = excluded.updated_at`,
        `ATT-${randomUUID()}`,
        session.id,
        record.enrollmentId,
        date,
        record.status,
        record.notes ?? null,
        actor?.id ?? null,
        timestamp,
        timestamp,
        timestamp,
      );
    }
  });

  const freshRoster = sessionRoster(session.id, session.course_id, date);
  return {
    classSessionId: session.id,
    date,
    saved: records.length,
    summary: attendanceSummary(freshRoster),
    roster: freshRoster,
  };
}

export function recordsForStudent(userId) {
  return all(
    `SELECT a.*, e.student_name, e.course_id, u.roll_no,
            t.title AS class_title, t.batch, t.day_of_week,
            t.start_time, t.end_time, t.room,
            c.title AS course_title
     FROM attendance a
     JOIN enrollments e ON e.id = a.enrollment_id
     JOIN class_sessions t ON t.id = a.class_session_id
     JOIN courses c ON c.id = t.course_id
     LEFT JOIN users u ON u.id = e.user_id
     WHERE e.user_id = ?
     ORDER BY a.attendance_date DESC, t.start_time DESC`,
    userId,
  ).map(serializeAttendance);
}

export function attendanceByCourse(records) {
  const grouped = new Map();
  for (const record of records) {
    if (!grouped.has(record.courseId)) {
      grouped.set(record.courseId, {
        courseId: record.courseId,
        courseTitle: record.courseTitle,
        records: [],
      });
    }
    grouped.get(record.courseId).records.push(record);
  }
  return [...grouped.values()].map((group) => ({
    courseId: group.courseId,
    courseTitle: group.courseTitle,
    ...attendanceSummary(group.records),
  }));
}

/** Campus-wide course and student attendance aggregates for the admin desk. */
export function campusAttendanceSummary({ courseId = null } = {}) {
  const condition = courseId ? 'AND c.id = ?' : '';
  const params = courseId ? [courseId] : [];
  const courses = all(
    `SELECT c.id AS course_id, c.title AS course_title,
            COUNT(*) AS total,
            SUM(CASE WHEN a.status = 'present' THEN 1 ELSE 0 END) AS present,
            SUM(CASE WHEN a.status = 'absent' THEN 1 ELSE 0 END) AS absent,
            SUM(CASE WHEN a.status = 'late' THEN 1 ELSE 0 END) AS late,
            SUM(CASE WHEN a.status = 'excused' THEN 1 ELSE 0 END) AS excused,
            SUM(CASE WHEN a.status IN ('present', 'late') THEN 1 ELSE 0 END) AS attended
     FROM attendance a
     JOIN enrollments e ON e.id = a.enrollment_id
     JOIN class_sessions t ON t.id = a.class_session_id
     JOIN courses c ON c.id = t.course_id
     WHERE 1 = 1 ${condition}
     GROUP BY c.id, c.title
     ORDER BY c.title`,
    ...params,
  ).map((row) => ({
    courseId: row.course_id,
    courseTitle: row.course_title,
    present: row.present,
    absent: row.absent,
    late: row.late,
    excused: row.excused,
    total: row.total,
    percentage: row.total ? Math.round((row.attended / row.total) * 100) : null,
  }));

  const students = all(
    `SELECT e.id AS enrollment_id, e.student_name, c.id AS course_id,
            c.title AS course_title,
            COUNT(*) AS total,
            SUM(CASE WHEN a.status = 'present' THEN 1 ELSE 0 END) AS present,
            SUM(CASE WHEN a.status = 'absent' THEN 1 ELSE 0 END) AS absent,
            SUM(CASE WHEN a.status = 'late' THEN 1 ELSE 0 END) AS late,
            SUM(CASE WHEN a.status = 'excused' THEN 1 ELSE 0 END) AS excused,
            SUM(CASE WHEN a.status IN ('present', 'late') THEN 1 ELSE 0 END) AS attended
     FROM attendance a
     JOIN enrollments e ON e.id = a.enrollment_id
     JOIN class_sessions t ON t.id = a.class_session_id
     JOIN courses c ON c.id = t.course_id
     WHERE 1 = 1 ${condition}
     GROUP BY e.id, e.student_name, c.id, c.title
     ORDER BY c.title, e.student_name`,
    ...params,
  ).map((row) => ({
    enrollmentId: row.enrollment_id,
    studentName: row.student_name,
    courseId: row.course_id,
    courseTitle: row.course_title,
    present: row.present,
    absent: row.absent,
    late: row.late,
    excused: row.excused,
    total: row.total,
    percentage: row.total ? Math.round((row.attended / row.total) * 100) : null,
  }));

  const totals = courses.reduce(
    (accumulator, course) => ({
      present: accumulator.present + course.present,
      absent: accumulator.absent + course.absent,
      late: accumulator.late + course.late,
      excused: accumulator.excused + course.excused,
      total: accumulator.total + course.total,
    }),
    { present: 0, absent: 0, late: 0, excused: 0, total: 0 },
  );
  const percentage = totals.total
    ? Math.round(((totals.present + totals.late) / totals.total) * 100)
    : null;

  return {
    overall: { ...totals, percentage },
    courses,
    students,
    lowAttendance: students.filter((entry) => entry.total > 0 && entry.percentage < 75),
  };
}

export default {
  ATTENDANCE_STATUSES,
  campusToday,
  isCalendarDate,
  weekdayForDate,
  attendanceSummary,
  serializeAttendance,
  recordsForStudent,
  attendanceByCourse,
  attendanceRegister,
  saveAttendance,
  campusAttendanceSummary,
};
