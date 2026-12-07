import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { randomUUID } from 'node:crypto';
import config from './config.js';
import { all, get, run, transaction } from './db.js';
import { hashPassword } from './lib/passwords.js';
import { POLICY_VERSION } from './lib/policies.js';
import { backfillCertificateSerials, nextCertificateSerial } from './lib/certificates.js';
import { campusToday, weekdayForDate } from './lib/attendance.js';

const here = dirname(fileURLToPath(import.meta.url));
const seedData = JSON.parse(readFileSync(resolve(here, 'seed-data.json'), 'utf8'));

export const DEMO_ACCOUNTS = Object.freeze({
  student: {
    email: 'student@chardho.com',
    password: 'student123',
    phone: '+919492620142',
    rollNo: 'HDP-2026-104',
  },
  faculty: { email: 'faculty@chardho.com', password: 'mentor123', phone: '+919492620143' },
  admin: { email: 'admin@chardho.com', password: 'admin123', phone: '+919492620144' },
});

function now() {
  return new Date().toISOString();
}

function amountFromDisplay(value) {
  const digits = String(value || '').replace(/[^0-9]/g, '');
  return digits ? Number.parseInt(digits, 10) : 0;
}

function createUser({ role, name, email, password, phone = null, rollNo = null, department = null }) {
  const timestamp = now();
  const id = randomUUID();
  run(
    `INSERT INTO users (id, role, name, email, phone, roll_no, department, password_hash, is_active, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, 1, ?, ?)`,
    id,
    role,
    name,
    email,
    phone,
    rollNo,
    department,
    hashPassword(password),
    timestamp,
    timestamp,
  );
  return id;
}

function seedCourses() {
  const timestamp = now();
  seedData.courses.forEach((course, index) => {
    run(
      `INSERT INTO courses (id, title, category, duration, instructor, with_placements, without_placements,
                            cert_prefix, image, summary, modules, is_published, sort_order, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?, ?, ?)`,
      course.id,
      course.title,
      course.category,
      course.duration,
      course.instructor,
      Number(course.withPlacements) || 0,
      Number(course.withoutPlacements) || 0,
      course.certPrefix,
      course.image || 'logo.png',
      course.summary || '',
      JSON.stringify(course.modules || []),
      index,
      timestamp,
      timestamp,
    );
  });
}

function seedFaculty(facultyUserId, facultyDepartment) {
  const timestamp = now();
  seedData.faculty.forEach((member, index) => {
    run(
      `INSERT INTO faculty (id, user_id, name, role, experience, skills, sort_order, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      randomUUID(),
      member.name === 'T. Divya' ? facultyUserId : null,
      member.name,
      member.role,
      member.exp,
      member.skills,
      index,
      timestamp,
    );
  });
  // Make sure the demo faculty account has a directory entry even if the name
  // above ever changes.
  if (!facultyUserId) return;
  const linked = get('SELECT 1 AS ok FROM faculty WHERE user_id = ?', facultyUserId);
  if (!linked) {
    run(
      `INSERT INTO faculty (id, user_id, name, role, experience, skills, sort_order, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      randomUUID(),
      facultyUserId,
      'T. Divya',
      facultyDepartment || 'Lead Full-Stack Engineering',
      '6+ Yrs Industry',
      'React · Node.js · System Design',
      seedData.faculty.length,
      timestamp,
    );
  }
}

function seedAnnouncements(adminId) {
  const base = Date.now();
  seedData.announcements.forEach((item, index) => {
    run(
      `INSERT INTO announcements (id, tag, title, body, is_published, created_by, created_at)
       VALUES (?, ?, ?, ?, 1, ?, ?)`,
      randomUUID(),
      item.tag,
      item.title,
      item.desc,
      adminId,
      new Date(base - index * 86_400_000).toISOString(),
    );
  });
}

function findCourseIdForTitle(title) {
  const exact = get('SELECT id FROM courses WHERE title = ?', title);
  if (exact) return exact.id;
  const rows = get('SELECT id FROM courses WHERE title LIKE ? ORDER BY sort_order LIMIT 1', `%${title.split(' ')[0]}%`);
  return rows ? rows.id : get('SELECT id FROM courses ORDER BY sort_order LIMIT 1')?.id;
}

function seedEnrollments(studentId) {
  const base = Date.now();
  seedData.enrollments.forEach((item, index) => {
    const courseId = findCourseIdForTitle(item.course);
    if (!courseId) return;
    const course = get('SELECT title FROM courses WHERE id = ?', courseId);
    const isDemoStudent = item.student === 'Karthik Reddy';
    const createdAt = new Date(base - (index + 1) * 36_00_000).toISOString();
    run(
      `INSERT INTO enrollments (id, user_id, student_name, phone, email, course_id, course_title,
                                track, amount_inr, payment_method, status,
                                terms_accepted_at, policy_version,
                                qualification_level, qualification_institution, qualification_year,
                                created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      `CHARDHO-ENR-SEED${String(index + 1).padStart(4, '0')}`,
      isDemoStudent ? studentId : null,
      item.student,
      isDemoStudent ? '+919492620142' : '+919000000000',
      isDemoStudent ? DEMO_ACCOUNTS.student.email : null,
      courseId,
      course.title,
      item.track,
      amountFromDisplay(item.amount),
      'UPI / QR',
      'verified',
      createdAt,
      POLICY_VERSION,
      "Bachelor's degree",
      'Sri Sathya Sai Institute of Higher Learning',
      2020 + index,
      createdAt,
      createdAt,
    );
  });
}

function seedCertificates(studentId, adminId) {
  const base = Date.now();
  Object.entries(seedData.certificates).forEach(([credentialId, record], index) => {
    const courseId = get('SELECT id FROM courses WHERE title = ?', record.course)?.id ?? null;
    run(
      `INSERT INTO certificates (id, serial_no, user_id, student_name, course_id, course_title, issued_on, grade, status, created_by, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'active', ?, ?)`,
      credentialId,
      nextCertificateSerial(),
      record.student === 'Karthik Reddy' ? studentId : null,
      record.student,
      courseId,
      record.course,
      record.date,
      record.grade,
      adminId,
      new Date(base - index * 3_600_000).toISOString(),
    );
  });
}

function seedFacultyNote(facultyUserId) {
  run(
    `INSERT INTO faculty_notes (id, faculty_user_id, course_id, title, body, is_published, created_at)
     VALUES (?, ?, ?, ?, ?, 1, ?)`,
    randomUUID(),
    facultyUserId,
    'fs-web',
    'Week 8 - JWT Authentication & Deployment Guide',
    'Session recording and lab worksheet uploaded for the Hindupur morning batch. Covers access vs refresh tokens, role guards, and a Render deployment checklist.',
    now(),
  );
}

function seedGuidanceLeads() {
  const base = Date.now();
  const leads = [
    {
      name: 'Sneha Rao',
      phone: '+919876501234',
      email: 'sneha.rao@example.com',
      interest: 'data-ai',
      goal: 'first-job',
      background: 'graduate',
      budget: 'standard',
      maths: 'strong',
      courseId: 'data-analytics',
      match: 96,
      status: 'new',
      ageHours: 5,
    },
    {
      name: 'Ravi Teja',
      phone: '+919246813579',
      email: null,
      interest: 'software',
      goal: 'switch',
      background: 'working',
      budget: 'standard',
      maths: 'average',
      courseId: 'fs-web',
      match: 92,
      status: 'contacted',
      ageHours: 28,
    },
    {
      name: 'Ayesha Khan',
      phone: '+919701234567',
      email: 'ayesha.k@example.com',
      interest: 'design',
      goal: 'freelance',
      background: 'non-tech',
      budget: 'value',
      maths: 'weak',
      courseId: 'modern-web-design',
      match: 94,
      status: 'new',
      ageHours: 52,
    },
  ];

  leads.forEach((lead, index) => {
    const course = get('SELECT id, title FROM courses WHERE id = ?', lead.courseId);
    const createdAt = new Date(base - lead.ageHours * 3_600_000).toISOString();
    run(
      `INSERT INTO guidance_leads (id, name, phone, email, interest, goal, background, budget, maths,
                                   recommended_course_id, recommended_course_title, match_percent,
                                   answers, notes, status, consent_at, policy_version, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, NULL, ?, ?, ?, ?, ?)`,
      `CHARDHO-GUI-SEED${String(index + 1).padStart(4, '0')}`,
      lead.name,
      lead.phone,
      lead.email,
      lead.interest,
      lead.goal,
      lead.background,
      lead.budget,
      lead.maths,
      course?.id ?? null,
      course?.title ?? null,
      lead.match,
      JSON.stringify({
        interest: lead.interest,
        goal: lead.goal,
        background: lead.background,
        budget: lead.budget,
        maths: lead.maths,
      }),
      lead.status,
      createdAt,
      POLICY_VERSION,
      createdAt,
      createdAt,
    );
  });
}

const TIMETABLE_TEMPLATE = [
  { batch: 'Morning', dayOfWeek: 1, startTime: '07:00', endTime: '09:00', title: 'Core concepts' },
  { batch: 'Morning', dayOfWeek: 3, startTime: '07:00', endTime: '09:00', title: 'Guided lab' },
  { batch: 'Evening', dayOfWeek: 2, startTime: '18:00', endTime: '20:00', title: 'Core concepts' },
  { batch: 'Evening', dayOfWeek: 4, startTime: '18:00', endTime: '20:00', title: 'Guided lab' },
];

/**
 * Weekly class timetable for every seeded program. Morning batches meet
 * Monday/Wednesday and evening batches Tuesday/Thursday. Only runs when the
 * table is empty, so admin edits survive restarts.
 */
function seedTimetable() {
  if (get('SELECT COUNT(*) AS count FROM class_sessions').count > 0) return 0;
  const timestamp = now();
  let count = 0;
  seedData.courses.forEach((course, index) => {
    for (const slot of TIMETABLE_TEMPLATE) {
      run(
        `INSERT INTO class_sessions
           (id, course_id, batch, day_of_week, start_time, end_time, room, title,
            is_published, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, 1, ?, ?)`,
        `CLS-${randomUUID()}`,
        course.id,
        slot.batch,
        slot.dayOfWeek,
        slot.startTime,
        slot.endTime,
        `Lab ${(index % 3) + 1}`,
        slot.title,
        timestamp,
        timestamp,
      );
      count += 1;
    }
  });
  return count;
}

function shiftDate(date, days) {
  const value = new Date(`${date}T00:00:00Z`);
  value.setUTCDate(value.getUTCDate() + days);
  return value.toISOString().slice(0, 10);
}

/**
 * Demo roll calls so the faculty register and student attendance tab have
 * realistic data on first boot. Idempotent: an existing roll call is preserved.
 */
function seedAttendance() {
  if (get('SELECT COUNT(*) AS count FROM attendance').count > 0) return 0;
  const today = campusToday();
  const enrollments = all(
    "SELECT * FROM enrollments WHERE status != 'cancelled' ORDER BY created_at",
  );
  if (!enrollments.length) return 0;
  const marker = get("SELECT id FROM users WHERE role = 'admin' ORDER BY created_at LIMIT 1");
  const pattern = ['present', 'present', 'late', 'present', 'absent', 'present', 'present', 'excused'];
  const timestamp = new Date().toISOString();
  let count = 0;

  enrollments.forEach((enrollment, enrollmentIndex) => {
    const sessions = all(
      `SELECT * FROM class_sessions
       WHERE course_id = ? AND is_published = 1
       ORDER BY day_of_week, start_time`,
      enrollment.course_id,
    );
    sessions.forEach((session, sessionIndex) => {
      const dates = [];
      for (let back = 0; back < 28 && dates.length < 2; back += 1) {
        const date = shiftDate(today, -back);
        if (weekdayForDate(date) === session.day_of_week) dates.push(date);
      }
      dates.forEach((date, dateIndex) => {
        const status = pattern[(enrollmentIndex * 3 + sessionIndex + dateIndex) % pattern.length];
        run(
          `INSERT INTO attendance
             (id, class_session_id, enrollment_id, attendance_date, status, notes,
              marked_by, marked_at, created_at, updated_at)
           VALUES (?, ?, ?, ?, ?, NULL, ?, ?, ?, ?)`,
          `ATT-${randomUUID()}`,
          session.id,
          enrollment.id,
          date,
          status,
          marker?.id ?? null,
          timestamp,
          timestamp,
          timestamp,
        );
        count += 1;
      });
    });
  });
  return count;
}

/**
 * Demo databases created before mobile sign-in existed have no phone number on
 * the published accounts. Fill only an empty phone, so a number edited by the
 * campus office is never overwritten.
 */
function backfillDemoPhones() {
  if (!config.demoMode) return;
  const timestamp = now();
  for (const account of Object.values(DEMO_ACCOUNTS)) {
    if (!account.phone) continue;
    run(
      `UPDATE users SET phone = ?, updated_at = ?
       WHERE LOWER(email) = LOWER(?) AND (phone IS NULL OR phone = '')`,
      account.phone,
      timestamp,
      account.email,
    );
  }
}

/**
 * Populate a brand-new database with the institute's catalog and demo accounts.
 * Returns a summary of what was created; safe to call on every boot.
 */
export function seedDatabase({ force = false } = {}) {
  const backfilledSerials = backfillCertificateSerials();
  backfillDemoPhones();
  const existingUsers = get('SELECT COUNT(*) AS count FROM users').count;
  const existingCourses = get('SELECT COUNT(*) AS count FROM courses').count;
  if (!force && (existingUsers > 0 || existingCourses > 0)) {
    let timetable = 0;
    let attendance = 0;
    if (config.demoMode && existingCourses > 0) {
      timetable = seedTimetable();
      attendance = seedAttendance();
    }
    // Older demo databases predate the guidance feature. Give them the sample
    // leads once so the admin queue is not empty on an upgraded install.
    if (config.demoMode && existingCourses > 0 && get('SELECT COUNT(*) AS count FROM guidance_leads').count === 0) {
      seedGuidanceLeads();
      return {
        seeded: false,
        guidanceLeads: 3,
        timetable,
        attendance,
        backfilledSerials,
      };
    }
    return {
      seeded: false,
      backfilledSerials,
      ...(timetable ? { timetable } : {}),
      ...(attendance ? { attendance } : {}),
    };
  }

  return transaction(() => {
    seedCourses();
    const timetableCount = seedTimetable();

    // Demo accounts (and the demo enrollments/certificates attached to them)
    // are only created in demo mode. A production database gets an admin from
    // ADMIN_EMAIL / ADMIN_PASSWORD, or via `npm run create-admin`.
    const demo = config.demoMode;
    let adminId = null;
    let facultyId = null;
    let studentId = null;

    if (demo) {
      adminId = createUser({
        role: 'admin',
        name: 'Campus Administrator',
        email: DEMO_ACCOUNTS.admin.email,
        password: DEMO_ACCOUNTS.admin.password,
        phone: DEMO_ACCOUNTS.admin.phone,
        department: 'Chardho LLP · Hindupur Operations',
      });

      facultyId = createUser({
        role: 'faculty',
        name: 'T. Divya',
        email: DEMO_ACCOUNTS.faculty.email,
        password: DEMO_ACCOUNTS.faculty.password,
        phone: DEMO_ACCOUNTS.faculty.phone,
        department: 'Lead Full-Stack Engineering',
      });

      studentId = createUser({
        role: 'student',
        name: 'Karthik Reddy',
        email: DEMO_ACCOUNTS.student.email,
        password: DEMO_ACCOUNTS.student.password,
        phone: DEMO_ACCOUNTS.student.phone,
        rollNo: DEMO_ACCOUNTS.student.rollNo,
        department: 'Full-Stack Web Development',
      });
    } else if (process.env.ADMIN_EMAIL && process.env.ADMIN_PASSWORD) {
      adminId = createUser({
        role: 'admin',
        name: process.env.ADMIN_NAME || 'Campus Administrator',
        email: process.env.ADMIN_EMAIL,
        password: process.env.ADMIN_PASSWORD,
        department: 'Chardho LLP · Hindupur Operations',
      });
    }

    seedFaculty(facultyId, 'Lead Full-Stack Engineering');
    seedAnnouncements(adminId);

    if (demo) {
      seedEnrollments(studentId);
      seedCertificates(studentId, adminId);
      seedFacultyNote(facultyId);
      seedGuidanceLeads();
    }

    const attendanceCount = demo ? seedAttendance() : 0;

    return {
      seeded: true,
      timetable: timetableCount,
      attendance: attendanceCount,
      backfilledSerials,
      courses: seedData.courses.length,
      faculty: seedData.faculty.length,
      announcements: seedData.announcements.length,
      adminCreated: Boolean(adminId),
      demoAccounts: demo ? DEMO_ACCOUNTS : undefined,
    };
  });
}

export default seedDatabase;
