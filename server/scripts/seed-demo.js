#!/usr/bin/env node
/**
 * Add a realistic demo cohort on top of the base seed: more students,
 * enrollments across the catalog, issued certificates, counseling enquiries and
 * faculty notes. Idempotent — running it twice does not duplicate anything.
 *
 * Demo mode only. Usage: npm run seed:demo
 */
import { randomUUID } from 'node:crypto';
import config from '../config.js';
import { get, run, transaction } from '../db.js';
import { hashPassword } from '../lib/passwords.js';
import { POLICY_VERSION } from '../lib/policies.js';
import { nextCertificateSerial } from '../lib/certificates.js';
import { DEMO_ACCOUNTS } from '../seed.js';

if (!config.demoMode) {
  console.error('[seed:demo] Refusing to add demo data outside demo mode (DEMO_MODE=false).');
  process.exit(1);
}

const STUDENTS = [
  { name: 'Anusha Reddy', email: 'anusha.reddy@chardho.com', roll: 'HDP-2026-118', phone: '+919492600118' },
  { name: 'Mohammed Irfan', email: 'mohammed.irfan@chardho.com', roll: 'HDP-2026-121', phone: '+919492600121' },
  { name: 'Sravani Devi', email: 'sravani.devi@chardho.com', roll: 'HDP-2026-127', phone: '+919492600127' },
  { name: 'Vikram Naidu', email: 'vikram.naidu@chardho.com', roll: 'HDP-2026-133', phone: '+919492600133' },
  { name: 'Harika Sree', email: 'harika.sree@chardho.com', roll: 'HDP-2026-140', phone: '+919492600140' },
];

const ENROLLMENTS = [
  { key: 'DEMO01', student: 'Anusha Reddy', course: 'data-analytics', track: 'With Placements', status: 'verified', payment: 'UPI / QR' },
  { key: 'DEMO02', student: 'Anusha Reddy', course: 'digital-marketing', track: 'Without Placements', status: 'verified', payment: 'Card' },
  { key: 'DEMO03', student: 'Mohammed Irfan', course: 'cyber-security', track: 'With Placements', status: 'verified', payment: 'Bank / EMI' },
  { key: 'DEMO04', student: 'Mohammed Irfan', course: 'cloud-computing', track: 'With Placements', status: 'pending', payment: 'UPI / QR' },
  { key: 'DEMO05', student: 'Sravani Devi', course: 'modern-web-design', track: 'Without Placements', status: 'verified', payment: 'UPI / QR' },
  { key: 'DEMO06', student: 'Sravani Devi', course: 'animation-vfx', track: 'With Placements', status: 'pending', payment: 'Card' },
  { key: 'DEMO07', student: 'Vikram Naidu', course: 'sap-programming', track: 'With Placements', status: 'verified', payment: 'Bank / EMI' },
  { key: 'DEMO08', student: 'Vikram Naidu', course: 'core-java', track: 'Without Placements', status: 'verified', payment: 'UPI / QR' },
  { key: 'DEMO09', student: 'Harika Sree', course: 'software-testing', track: 'With Placements', status: 'pending', payment: 'UPI / QR' },
  { key: 'DEMO10', student: 'Harika Sree', course: 'data-structures-algorithms', track: 'Without Placements', status: 'verified', payment: 'Card' },
];

const CERTIFICATES = [
  { id: 'CHARDHO-DA-2026-7311', student: 'Anusha Reddy', course: 'data-analytics', grade: 'A (89%)', daysAgo: 12 },
  { id: 'CHARDHO-CS-2026-4428', student: 'Mohammed Irfan', course: 'cyber-security', grade: 'A+ (93%)', daysAgo: 20 },
  { id: 'CHARDHO-SAP-2026-6094', student: 'Vikram Naidu', course: 'sap-programming', grade: 'B+ (81%)', daysAgo: 30 },
];

const ENQUIRIES = [
  {
    key: 'DEMO01',
    name: 'Pooja Reddy',
    phone: '+919492600201',
    email: 'pooja.reddy@example.com',
    course: 'Full-Stack Web Development',
    message: 'What is the fee for the With Placements track and do you offer an EMI plan?',
    status: 'new',
    daysAgo: 1,
  },
  {
    key: 'DEMO02',
    name: 'Naresh Kumar',
    phone: '+919492600202',
    email: null,
    course: 'Cloud Computing & DevOps',
    message: 'Are the cloud batches in the evening? I am working in Bengaluru on weekdays.',
    status: 'contacted',
    daysAgo: 3,
  },
  {
    key: 'DEMO03',
    name: 'Bhavana S.',
    phone: '+919492600203',
    email: 'bhavana.s@example.com',
    course: 'Animation & VFX',
    message: 'I am a B.Sc graduate with 84%. Am I eligible for the merit fee concession?',
    status: 'closed',
    daysAgo: 6,
  },
];

const NOTES = [
  {
    title: 'Week 9 - Responsive Layout Clinic',
    body: 'Batch exercise: rebuild the campus landing hero with CSS Grid + container queries. Submit before Friday lab review.',
    course: 'modern-web-design',
  },
  {
    title: 'DSA Sprint - Sliding Window Patterns',
    body: 'Practice set uploaded for interview week. Cover fixed vs dynamic windows and the two-pointer variant.',
    course: 'data-structures-algorithms',
  },
];

function isoDaysAgo(days) {
  return new Date(Date.now() - days * 86_400_000).toISOString();
}

function ensureStudent(student) {
  const existing = get('SELECT * FROM users WHERE email = ? COLLATE NOCASE', student.email);
  if (existing) return existing.id;
  const id = randomUUID();
  const timestamp = new Date().toISOString();
  run(
    `INSERT INTO users (id, role, name, email, phone, roll_no, department, password_hash, is_active, created_at, updated_at)
     VALUES (?, 'student', ?, ?, ?, ?, ?, ?, 1, ?, ?)`,
    id,
    student.name,
    student.email,
    student.phone,
    student.roll,
    'Chardho Aspire Institute',
    hashPassword('student123'),
    timestamp,
    timestamp,
  );
  return id;
}

const summary = transaction(() => {
  const created = { students: 0, enrollments: 0, certificates: 0, enquiries: 0, notes: 0 };
  const studentsByName = new Map();

  // The original demo student (from the base seed) participates too.
  const baseStudent = get('SELECT * FROM users WHERE email = ? COLLATE NOCASE', DEMO_ACCOUNTS.student.email);
  if (baseStudent) studentsByName.set(baseStudent.name, { id: baseStudent.id, email: baseStudent.email });

  for (const student of STUDENTS) {
    const before = get('SELECT 1 AS ok FROM users WHERE email = ? COLLATE NOCASE', student.email);
    const id = ensureStudent(student);
    if (!before) created.students += 1;
    studentsByName.set(student.name, { id, email: student.email });
  }

  for (const item of ENROLLMENTS) {
    const course = get('SELECT * FROM courses WHERE id = ?', item.course);
    if (!course) continue;
    const owner = studentsByName.get(item.student);
    if (!owner) continue;
    const id = `CHARDHO-ENR-${item.key}`;
    if (get('SELECT 1 AS ok FROM enrollments WHERE id = ?', id)) continue;
    const amount = item.track === 'With Placements' ? course.with_placements : course.without_placements;
    const createdAt = isoDaysAgo(ENROLLMENTS.indexOf(item) + 2);
    run(
      `INSERT INTO enrollments (id, user_id, student_name, phone, email, course_id, course_title,
                                track, amount_inr, payment_method, status, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      id,
      owner.id,
      item.student,
      get('SELECT phone FROM users WHERE id = ?', owner.id).phone,
      owner.email,
      course.id,
      course.title,
      item.track,
      amount,
      item.payment,
      item.status,
      createdAt,
      createdAt,
    );
    created.enrollments += 1;
  }

  for (const certificate of CERTIFICATES) {
    if (get('SELECT 1 AS ok FROM certificates WHERE id = ?', certificate.id)) continue;
    const course = get('SELECT * FROM courses WHERE id = ?', certificate.course);
    if (!course) continue;
    const owner = studentsByName.get(certificate.student);
    if (!owner) continue;
    const issued = new Date(Date.now() - certificate.daysAgo * 86_400_000);
    run(
      `INSERT INTO certificates (id, serial_no, user_id, student_name, course_id, course_title, issued_on, grade, status, created_by, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'active', NULL, ?)`,
      certificate.id,
      nextCertificateSerial(Number(issued.toISOString().slice(0, 4))),
      owner.id,
      certificate.student,
      course.id,
      course.title,
      issued.toLocaleDateString('en-IN', { year: 'numeric', month: 'long', day: 'numeric' }),
      certificate.grade,
      issued.toISOString(),
    );
    created.certificates += 1;
  }

  for (const enquiry of ENQUIRIES) {
    const id = `CHARDHO-ENQ-${enquiry.key}`;
    if (get('SELECT 1 AS ok FROM enquiries WHERE id = ?', id)) continue;
    run(
      `INSERT INTO enquiries (id, name, phone, email, course, message, status,
                              consent_at, policy_version, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      id,
      enquiry.name,
      enquiry.phone,
      enquiry.email,
      enquiry.course,
      enquiry.message,
      enquiry.status,
      isoDaysAgo(enquiry.daysAgo),
      POLICY_VERSION,
      isoDaysAgo(enquiry.daysAgo),
      isoDaysAgo(enquiry.daysAgo),
    );
    created.enquiries += 1;
  }

  const faculty = get("SELECT * FROM users WHERE role = 'faculty' AND is_active = 1 LIMIT 1");
  if (faculty) {
    for (const note of NOTES) {
      if (get('SELECT 1 AS ok FROM faculty_notes WHERE faculty_user_id = ? AND title = ?', faculty.id, note.title)) {
        continue;
      }
      run(
        `INSERT INTO faculty_notes (id, faculty_user_id, course_id, title, body, is_published, created_at)
         VALUES (?, ?, ?, ?, ?, 1, ?)`,
        randomUUID(),
        faculty.id,
        note.course,
        note.title,
        note.body,
        isoDaysAgo(NOTES.indexOf(note) + 1),
      );
      created.notes += 1;
    }
  }

  return created;
});

console.log('[seed:demo] Added:', summary);
console.log(
  '[seed:demo] Demo students sign in with the same password as the campus demo student: ' +
    'student123 (for example anusha.reddy@chardho.com).',
);
