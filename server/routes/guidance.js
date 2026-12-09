import { Router } from 'express';
import { z } from 'zod';
import { all, get, run } from '../db.js';
import { ApiError } from '../lib/errors.js';
import { validate } from '../middleware/validate.js';
import { writeLimiter } from '../middleware/rate-limit.js';
import { reference } from '../lib/ids.js';
import { POLICY_VERSION } from '../lib/policies.js';
import { serializeCourse, serializeGuidanceLead } from '../lib/serialize.js';
import { answerQuestion, recommend } from '../lib/guidance.js';

const router = Router();

const interest = z.enum(['software', 'data-ai', 'security', 'cloud', 'design', 'marketing']);
const background = z.enum(['school', 'graduate', 'working', 'non-tech']);
const maths = z.enum(['strong', 'average', 'weak']);
const goal = z.enum(['first-job', 'switch', 'salary', 'freelance', 'upskill']);
const budget = z.enum(['value', 'standard', 'premium', 'flexible']);

const profileSchema = z.object({
  interest,
  background,
  maths,
  goal,
  budget,
});

const phoneSchema = z
  .string()
  .trim()
  .min(7)
  .max(20)
  .regex(/^[+]?[\d\s()-]{7,20}$/, 'Enter a valid phone number');

const leadSchema = z.object({
  name: z.string().trim().min(2).max(120),
  phone: phoneSchema,
  email: z.string().trim().email().max(160).optional().or(z.literal('')).transform((v) => v || null),
  recommendedCourseId: z.string().trim().max(64).optional(),
  answers: profileSchema.partial().optional(),
  notes: z.string().trim().max(500).optional(),
  consent: z.boolean().default(false).refine((value) => value === true, {
    message: 'Accept the privacy notice so an advisor can contact you',
  }),
});

function publishedCourses() {
  return all('SELECT * FROM courses WHERE is_published = 1 ORDER BY sort_order, title').map(serializeCourse);
}

// ------------------------------------------------------------ Recommendations
router.post('/recommend', writeLimiter, validate({ body: profileSchema }), (req, res) => {
  const courses = publishedCourses();
  if (!courses.length) throw ApiError.notFound('The course catalog is being updated');
  const result = recommend(courses, req.body);
  res.json({
    data: result,
    message: result.top.length
      ? `Best fit: ${result.top[0].course.title} (${result.top[0].matchPercent}% match)`
      : 'No programs matched that profile',
  });
});

// ------------------------------------------------------------- Auto replies
router.post(
  '/ask',
  writeLimiter,
  validate({ body: z.object({ message: z.string().trim().min(1).max(500) }) }),
  (req, res) => {
    const courses = publishedCourses();
    res.json({ data: answerQuestion(courses, req.body.message) });
  },
);

// ------------------------------------------------------------------ Callback
router.post('/leads', writeLimiter, validate({ body: leadSchema }), (req, res) => {
  const { name, phone, email, recommendedCourseId, answers, notes } = req.body;
  const courses = publishedCourses();
  const completeProfile = answers && answers.interest && answers.background && answers.maths && answers.goal && answers.budget
    ? answers
    : null;

  let course = recommendedCourseId
    ? courses.find((item) => item.id === recommendedCourseId)
    : null;
  let matchPercent = null;

  if (completeProfile) {
    const result = recommend(courses, completeProfile);
    if (!course) course = result.top[0]?.course ?? null;
    const matching = result.top.find((entry) => entry.course.id === course?.id);
    matchPercent = matching?.matchPercent ?? result.top[0]?.matchPercent ?? null;
  }
  if (!course) course = courses[0] ?? null;
  if (recommendedCourseId && !courses.some((item) => item.id === recommendedCourseId)) {
    throw ApiError.badRequest('That program is not available for guidance');
  }

  const id = reference('GUI');
  const timestamp = new Date().toISOString();
  run(
    `INSERT INTO guidance_leads (id, name, phone, email, interest, goal, background, budget, maths,
                                 recommended_course_id, recommended_course_title, match_percent,
                                 answers, notes, status, consent_at, policy_version, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'new', ?, ?, ?, ?)`,
    id,
    name,
    phone,
    email,
    completeProfile?.interest ?? answers?.interest ?? null,
    completeProfile?.goal ?? answers?.goal ?? null,
    completeProfile?.background ?? answers?.background ?? null,
    completeProfile?.budget ?? answers?.budget ?? null,
    completeProfile?.maths ?? answers?.maths ?? null,
    course?.id ?? null,
    course?.title ?? null,
    matchPercent,
    JSON.stringify(answers ?? {}),
    notes ?? null,
    timestamp,
    POLICY_VERSION,
    timestamp,
    timestamp,
  );

  const row = get('SELECT * FROM guidance_leads WHERE id = ?', id);
  res.status(201).json({
    data: serializeGuidanceLead(row),
    message: `Thanks ${name.split(' ')[0]} — an admissions advisor will call ${phone} within one working day with your ${course?.title ?? 'course'} plan.`,
  });
});

export default router;
