import { Router } from 'express';
import { z } from 'zod';
import QRCode from 'qrcode';
import { all, get, run } from '../db.js';
import { ApiError } from '../lib/errors.js';
import { validate } from '../middleware/validate.js';
import { writeLimiter, verifyLimiter } from '../middleware/rate-limit.js';
import { reference } from '../lib/ids.js';
import { issueDocumentToken } from '../lib/tokens.js';
import { REQUIRED_DOCUMENT_TYPES } from '../lib/documents.js';
import { POLICY_UPDATED_AT, POLICY_VERSION, POLICIES } from '../lib/policies.js';
import { certificateVerificationUrl } from '../lib/certificates.js';
import {
  serializeAnnouncement,
  serializeCertificate,
  serializeClassSession,
  serializeCourse,
  serializeFaculty,
  serializeEnrollment,
} from '../lib/serialize.js';

const router = Router();

const phoneSchema = z
  .string()
  .trim()
  .min(7)
  .max(20)
  .regex(/^[+]?[\d\s()-]{7,20}$/, 'Enter a valid phone number');

const courseQuerySchema = z.object({
  category: z.string().trim().max(60).optional(),
  q: z.string().trim().max(120).optional(),
});

const timetableQuerySchema = z.object({
  courseId: z.string().trim().max(64).optional(),
  batch: z.enum(['Morning', 'Evening', 'Weekend']).optional(),
});

const verifyParamsSchema = z.object({
  credentialId: z.string().trim().min(4).max(64),
});

const verifyBodySchema = z.object({
  credentialId: z.string().trim().min(4).max(64),
});

const qrQuerySchema = z.object({
  format: z.enum(['svg', 'png']).default('svg'),
});

const enrollmentSchema = z.object({
  courseId: z.string().trim().min(1).max(64),
  track: z.enum(['With Placements', 'Without Placements']),
  studentName: z.string().trim().min(2).max(120),
  phone: phoneSchema,
  email: z.string().trim().email().max(160).optional().or(z.literal('')).transform((v) => v || null),
  paymentMethod: z.enum(['UPI / QR', 'Card', 'Bank / EMI']).default('UPI / QR'),
  notes: z.string().trim().max(500).optional(),
  qualificationLevel: z.enum([
    '10th / SSLC',
    'Intermediate / 12th',
    'Diploma',
    "Bachelor's degree",
    "Master's degree",
    'Other',
  ]),
  qualificationInstitution: z.string().trim().min(2).max(160),
  qualificationYear: z.coerce
    .number()
    .int()
    .min(1950)
    .max(new Date().getFullYear() + 1),
  acceptTerms: z.boolean().default(false).refine((value) => value === true, {
    message: 'Accept the Terms, Fee Policy and Privacy notice to reserve a seat',
  }),
});

const contactSchema = z.object({
  name: z.string().trim().min(2).max(120),
  phone: phoneSchema,
  email: z.string().trim().email().max(160).optional().or(z.literal('')).transform((v) => v || null),
  course: z.string().trim().max(160).optional(),
  message: z.string().trim().min(5).max(2000),
  consent: z.boolean().default(false).refine((value) => value === true, {
    message: 'Accept the privacy notice so we can contact you',
  }),
});

function findPublishedCourse(id) {
  const course = get('SELECT * FROM courses WHERE id = ? AND is_published = 1', id);
  if (!course) throw ApiError.notFound('That course is not available');
  return course;
}

// ------------------------------------------------------------------- Legal
router.get('/legal', (_req, res) => {
  res.json({
    data: {
      version: POLICY_VERSION,
      updatedAt: POLICY_UPDATED_AT,
      policies: POLICIES,
    },
  });
});

// ---------------------------------------------------------------- Catalog
router.get(
  '/courses',
  validate({ query: courseQuerySchema }),
  (req, res) => {
    const { category, q } = req.query;
    const conditions = ['is_published = 1'];
    const params = [];
    if (category && category !== 'All') {
      conditions.push('category = ?');
      params.push(category);
    }
    if (q) {
      conditions.push('(title LIKE ? OR summary LIKE ? OR instructor LIKE ?)');
      params.push(`%${q}%`, `%${q}%`, `%${q}%`);
    }
    const rows = all(
      `SELECT * FROM courses WHERE ${conditions.join(' AND ')} ORDER BY sort_order, title`,
      ...params,
    );
    res.json({ data: rows.map(serializeCourse), meta: { count: rows.length } });
  },
);

router.get('/courses/:id', (req, res) => {
  const row = get('SELECT * FROM courses WHERE id = ? AND is_published = 1', req.params.id);
  if (!row) throw ApiError.notFound('Course not found');
  const timetable = all(
    `SELECT t.*, c.title AS course_title, c.instructor
     FROM class_sessions t
     JOIN courses c ON c.id = t.course_id
     WHERE t.course_id = ? AND t.is_published = 1
     ORDER BY CASE t.batch WHEN 'Morning' THEN 0 WHEN 'Evening' THEN 1 ELSE 2 END,
              t.day_of_week, t.start_time`,
    row.id,
  );
  res.json({
    data: {
      ...serializeCourse(row),
      timetable: timetable.map(serializeClassSession),
    },
  });
});

router.get('/timetable', validate({ query: timetableQuerySchema }), (req, res) => {
  const conditions = ['t.is_published = 1', 'c.is_published = 1'];
  const params = [];
  if (req.query.courseId) {
    conditions.push('t.course_id = ?');
    params.push(req.query.courseId);
  }
  if (req.query.batch) {
    conditions.push('t.batch = ?');
    params.push(req.query.batch);
  }
  const rows = all(
    `SELECT t.*, c.title AS course_title, c.instructor
     FROM class_sessions t
     JOIN courses c ON c.id = t.course_id
     WHERE ${conditions.join(' AND ')}
     ORDER BY c.sort_order,
              CASE t.batch WHEN 'Morning' THEN 0 WHEN 'Evening' THEN 1 ELSE 2 END,
              t.day_of_week, t.start_time`,
    ...params,
  );
  res.json({ data: rows.map(serializeClassSession), meta: { count: rows.length } });
});

router.get('/faculty', (_req, res) => {
  const rows = all('SELECT * FROM faculty ORDER BY sort_order, name');
  res.json({ data: rows.map(serializeFaculty), meta: { count: rows.length } });
});

router.get('/announcements', (_req, res) => {
  const rows = all(
    'SELECT * FROM announcements WHERE is_published = 1 ORDER BY created_at DESC LIMIT 50',
  );
  res.json({ data: rows.map(serializeAnnouncement), meta: { count: rows.length } });
});

// ------------------------------------------------------------- Enrollments
router.post(
  '/enrollments',
  writeLimiter,
  validate({ body: enrollmentSchema }),
  (req, res) => {
    const {
      courseId, track, studentName, phone, email, paymentMethod, notes,
      qualificationLevel, qualificationInstitution, qualificationYear,
    } = req.body;
    const course = findPublishedCourse(courseId);
    const amount = track === 'With Placements'
      ? course.with_placements
      : course.without_placements;
    const timestamp = new Date().toISOString();
    const id = reference('ENR');

    run(
      `INSERT INTO enrollments (id, user_id, student_name, phone, email, course_id, course_title,
                                track, amount_inr, payment_method, status, notes,
                                terms_accepted_at, policy_version,
                                qualification_level, qualification_institution, qualification_year,
                                created_at, updated_at)
       VALUES (?, NULL, ?, ?, ?, ?, ?, ?, ?, ?, 'pending', ?, ?, ?, ?, ?, ?, ?, ?)`,
      id,
      studentName,
      phone,
      email,
      course.id,
      course.title,
      track,
      amount,
      paymentMethod,
      notes ?? null,
      timestamp,
      POLICY_VERSION,
      qualificationLevel,
      qualificationInstitution,
      qualificationYear,
      timestamp,
      timestamp,
    );

    const row = get('SELECT * FROM enrollments WHERE id = ?', id);
    const documentsAccess = issueDocumentToken(id);
    res.status(201).json({
      data: {
        ...serializeEnrollment(row),
        documentsAccess: {
          token: documentsAccess.token,
          expiresAt: documentsAccess.expiresAt,
          required: REQUIRED_DOCUMENT_TYPES,
          path: '/documents',
        },
      },
      message: `Seat reserved for ${studentName} in ${course.title} (${track}). Our advisor will confirm on ${phone}. Next step: upload your ID and qualification certificate.`,
    });
  },
);

// ----------------------------------------------------------------- Contact
router.post(
  '/contact',
  writeLimiter,
  validate({ body: contactSchema }),
  (req, res) => {
    const { name, phone, email, course, message } = req.body;
    const id = reference('ENQ');
    const timestamp = new Date().toISOString();
    run(
      `INSERT INTO enquiries (id, name, phone, email, course, message, status, consent_at, policy_version, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, 'new', ?, ?, ?, ?)`,
      id,
      name,
      phone,
      email,
      course ?? null,
      message,
      timestamp,
      POLICY_VERSION,
      timestamp,
      timestamp,
    );
    res.status(201).json({
      data: { id, status: 'new', consentAt: timestamp, policyVersion: POLICY_VERSION, createdAt: timestamp },
      message: 'Counseling request received! Our Hindupur advisor will call you shortly.',
    });
  },
);

// ------------------------------------------------------------ Credentials
function normalizeCredential(value) {
  let raw = value ?? '';
  try {
    raw = decodeURIComponent(String(raw));
  } catch {
    /* Express already decoded it; unusual input just stays as-is */
  }
  return String(raw).trim().toUpperCase();
}

function verifyCredential(req, res) {
  const credentialId = normalizeCredential(req.params.credentialId ?? req.body?.credentialId);
  const row = get(
    'SELECT * FROM certificates WHERE id = ? OR serial_no = ?',
    credentialId,
    credentialId,
  );

  if (!row) {
    return res.status(200).json({
      data: {
        verified: false,
        credentialId,
        message: `No active certificate found for "${credentialId}".`,
      },
    });
  }

  const certificate = serializeCertificate(row);
  return res.status(200).json({
    data: {
      verified: row.status === 'active',
      certificateId: row.id,
      serialNumber: row.serial_no ?? null,
      status: row.status,
      student: row.student_name,
      course: row.course_title,
      issuedOn: row.issued_on,
      grade: row.grade,
      certificate,
    },
  });
}

router.get(
  '/certificates/:credentialId',
  verifyLimiter,
  validate({ params: verifyParamsSchema }),
  verifyCredential,
);

router.post(
  '/certificates/verify',
  verifyLimiter,
  validate({ body: verifyBodySchema }),
  (req, res) => {
    // Reuse the GET flow by hydrating what it reads.
    req.params = { credentialId: req.body.credentialId };
    verifyCredential(req, res);
  },
);

/**
 * QR code for a credential: an image encoding the absolute public verify URL.
 * `?format=svg` is the default (sharp at any print size); `?format=png` is used
 * by the client-side certificate PDF generator.
 */
router.get(
  '/certificates/:credentialId/qr',
  // QR images are loaded in bulk by the admin register, so the lookup limiter
  // would throttle the table. The global API limiter still applies.
  validate({ params: verifyParamsSchema, query: qrQuerySchema }),
  async (req, res, next) => {
    try {
      const token = normalizeCredential(req.params.credentialId);
      const row = get(
        'SELECT id, serial_no FROM certificates WHERE id = ? OR serial_no = ?',
        token,
        token,
      );
      if (!row) throw ApiError.notFound('Certificate not found');

      const target = certificateVerificationUrl(req, row.id, row.serial_no);
      const options = {
        errorCorrectionLevel: 'M',
        margin: 1,
        width: 512,
        color: { dark: '#0f172a', light: '#ffffff' },
      };
      res.setHeader('Cache-Control', 'public, max-age=86400');

      if (req.query.format === 'png') {
        const buffer = await QRCode.toBuffer(target, { ...options, type: 'png' });
        res.type('image/png').send(buffer);
        return;
      }
      const svg = await QRCode.toString(target, { ...options, type: 'svg' });
      res.type('image/svg+xml').send(svg);
    } catch (error) {
      next(error);
    }
  },
);

export default router;
