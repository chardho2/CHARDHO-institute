import { after, before, test } from 'node:test';
import assert from 'node:assert/strict';
import { once } from 'node:events';
import { rmSync } from 'node:fs';
import { createApp } from '../server/app.js';
import config from '../server/config.js';
import { seedDatabase, DEMO_ACCOUNTS } from '../server/seed.js';
import { closeDatabase } from '../server/db.js';
import { certificateVerificationUrl } from '../server/lib/certificates.js';
import { verifyGoogleIdToken } from '../server/lib/google.js';
import { toPostgresSql } from '../server/db/postgres-sql.js';

let server;
let baseUrl;
const state = {};

before(async () => {
  seedDatabase({ force: true });
  const app = createApp();
  server = app.listen(0, '127.0.0.1');
  await once(server, 'listening');
  baseUrl = `http://127.0.0.1:${server.address().port}`;

  // Keep a signed-in student for role-specific integration tests.
  const gateLogin = await fetch(`${baseUrl}/api/auth/login`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({
      role: 'student',
      identifier: DEMO_ACCOUNTS.student.email,
      password: DEMO_ACCOUNTS.student.password,
    }),
  });
  const gatePayload = await gateLogin.json();
  assert.equal(gateLogin.status, 200, JSON.stringify(gatePayload));
  state.siteToken = gatePayload.data.token;
});

after(() => {
  server?.close();
  closeDatabase();
  rmSync(config.documentsDir, { recursive: true, force: true });
});

async function api(path, { method = 'GET', body, token, raw = false } = {}) {
  const headers = {};
  if (body !== undefined) headers['content-type'] = 'application/json';
  const publicAuthPath = path.startsWith('/api/auth/') || path === '/api/health';
  const sessionToken = token === undefined && !publicAuthPath ? state.siteToken : token;
  if (sessionToken) headers.authorization = `Bearer ${sessionToken}`;
  const response = await fetch(`${baseUrl}${path}`, {
    method,
    headers,
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  if (raw) return response;
  let json = null;
  try {
    json = await response.json();
  } catch {
    /* empty body */
  }
  return { status: response.status, body: json };
}

const QUALIFICATION = {
  qualificationLevel: "Bachelor's degree",
  qualificationInstitution: 'Sri Sathya Sai Institute of Higher Learning',
  qualificationYear: 2024,
};

const PDF_BYTES = Buffer.from('%PDF-1.4\n1 0 obj\n<<>>\nendobj\ntrailer\n<<>>\n%%EOF');
const PNG_BYTES = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00, 0x00, 0x0d]);

async function uploadDocument({
  token,
  type = 'id_proof',
  body = PDF_BYTES,
  contentType = 'application/pdf',
  filename = 'id-proof.pdf',
}) {
  const response = await fetch(`${baseUrl}/api/documents`, {
    method: 'POST',
    headers: {
      authorization: `Bearer ${token}`,
      'content-type': contentType,
      'x-document-type': type,
      'x-file-name': encodeURIComponent(filename),
    },
    body,
  });
  let json = null;
  try {
    json = await response.json();
  } catch {
    /* empty body */
  }
  return { status: response.status, body: json };
}

async function login(role, identifier, password, extra = {}) {
  const res = await api('/api/auth/login', {
    method: 'POST',
    body: { role, identifier, password, ...extra },
  });
  assert.equal(res.status, 200, JSON.stringify(res.body));
  return res.body.data;
}

// ------------------------------------------------------------------ Public
test('health endpoint reports a working database', async () => {
  const res = await api('/api/health');
  assert.equal(res.status, 200);
  assert.equal(res.body.data.status, 'ok');
  assert.equal(res.body.data.database, 'ok');
});

test('guest access is limited to public website APIs', async () => {
  for (const path of ['/api/courses', '/api/legal', '/api/timetable', '/api/faculty', '/api/announcements', '/api/certificates/CHARDHO-FS-2026-8841']) {
    const response = await api(path, { token: null });
    assert.equal(response.status, 200, `${path} must be public`);
  }
  for (const path of ['/api/student/dashboard', '/api/student/attendance', '/api/faculty/profile', '/api/faculty/students', '/api/admin/summary', '/api/admin/documents', '/api/admin/users', '/api/documents']) {
    const response = await api(path, { token: null });
    assert.equal(response.status, 401, `${path} must require a session`);
  }
  const invalidContact = await api('/api/contact', { method: 'POST', body: {}, token: null });
  assert.equal(invalidContact.status, 422, 'guests can reach validation on public forms');
  const invalidGuidance = await api('/api/guidance/recommend', { method: 'POST', body: {}, token: null });
  assert.notEqual(invalidGuidance.status, 401, 'guests can use guidance');
  const qr = await fetch(`${baseUrl}/api/certificates/CHARDHO-FS-2026-8841/qr`);
  assert.equal(qr.status, 200);
  assert.match(qr.headers.get('content-type') || '', /image\/svg\+xml/);
});

test('API index lists resources', async () => {
  const res = await api('/api');
  assert.equal(res.status, 200);
  assert.ok(res.body.data.endpoints.catalog.length >= 4);
  assert.equal(res.body.data.endpoints.guidance.length, 3);
  assert.deepEqual(res.body.data.endpoints.legal, ['GET /api/legal']);
});

test('legal policies are published with a stable version', async () => {
  const res = await api('/api/legal');
  assert.equal(res.status, 200);
  assert.match(res.body.data.version, /^\d{4}-\d{2}-\d{2}$/);
  assert.ok(res.body.data.updatedAt);
  const slugs = res.body.data.policies.map((policy) => policy.slug);
  assert.deepEqual(slugs, ['terms', 'fee-policy', 'privacy']);
  for (const policy of res.body.data.policies) {
    assert.ok(policy.title.length > 3);
    assert.equal(policy.href, `/${policy.slug}`);
    assert.ok(policy.summary.length > 20);
  }
});

test('security headers are hardened and authenticated API responses are not cached', async () => {
  const response = await api('/api/legal', { raw: true });
  assert.equal(response.headers.get('x-content-type-options'), 'nosniff');
  assert.equal(response.headers.get('x-permitted-cross-domain-policies'), 'none');
  assert.ok(response.headers.get('permissions-policy'), 'permissions policy should be set');
  assert.ok(response.headers.get('content-security-policy'), 'a CSP should be present for API responses');
  assert.match(response.headers.get('referrer-policy') || '', /no-referrer|strict-origin/);

  const admin = await login('admin', DEMO_ACCOUNTS.admin.email, DEMO_ACCOUNTS.admin.password, { pin: '5152' });
  const authed = await api('/api/admin/enrollments?limit=1', { token: admin.token, raw: true });
  assert.equal(authed.headers.get('cache-control'), 'no-store');
});

test('course catalog is seeded with the site catalog', async () => {
  const res = await api('/api/courses');
  assert.equal(res.status, 200);
  assert.equal(res.body.meta.count, 13);
  const fs = res.body.data.find((course) => course.id === 'fs-web');
  assert.ok(fs);
  assert.equal(fs.withPlacements, 29999);
  assert.ok(Array.isArray(fs.modules) && fs.modules.length > 0);
  assert.ok(!('cert_prefix' in fs), 'API should expose camelCase fields only');
});

test('course catalog can be filtered and searched', async () => {
  const data = await api('/api/courses?category=Data');
  assert.ok(data.body.data.length > 0);
  assert.ok(data.body.data.every((course) => course.category === 'Data'));

  const search = await api('/api/courses?q=cyber');
  assert.ok(search.body.data.some((course) => course.id === 'cyber-security'));
});

test('course detail returns 404 for unknown courses', async () => {
  const res = await api('/api/courses/does-not-exist');
  assert.equal(res.status, 404);
  assert.equal(res.body.error.code, 'not_found');
});

test('published class timings are available per course and batch', async () => {
  const all = await api('/api/timetable');
  assert.equal(all.status, 200);
  assert.equal(all.body.meta.count, 52, 'every seeded program has morning and evening slots');
  const slot = all.body.data[0];
  assert.ok(slot.id.startsWith('CLS-'));
  assert.equal(slot.isPublished, true);
  assert.ok(slot.courseTitle);
  assert.ok(Number.isInteger(slot.dayOfWeek) && slot.dayOfWeek >= 1 && slot.dayOfWeek <= 7);
  assert.match(slot.startTime, /^\d{2}:\d{2}$/);
  assert.match(slot.endTime, /^\d{2}:\d{2}$/);
  assert.ok(slot.endTime > slot.startTime);

  const morning = await api('/api/timetable?batch=Morning');
  assert.equal(morning.status, 200);
  assert.ok(morning.body.data.length > 0);
  assert.ok(morning.body.data.every((entry) => entry.batch === 'Morning'));

  const detail = await api('/api/courses/fs-web');
  assert.equal(detail.status, 200);
  assert.equal(detail.body.data.timetable.length, 4);
  assert.ok(detail.body.data.timetable.every((entry) => entry.courseId === 'fs-web'));

  const invalid = await api('/api/timetable?batch=Noon');
  assert.equal(invalid.status, 422);
  assert.equal(invalid.body.error.code, 'validation_failed');
});

test('faculty directory and announcements are public', async () => {
  const faculty = await api('/api/faculty');
  assert.equal(faculty.status, 200);
  assert.equal(faculty.body.data.length, 9);

  const announcements = await api('/api/announcements');
  assert.equal(announcements.status, 200);
  assert.equal(announcements.body.data.length, 3);
});

test('guidance recommendations rank the right program for each interest', async () => {
  const profiles = [
    ['software', 'strong', 'salary', 'fs-web'],
    ['data-ai', 'strong', 'first-job', 'data-analytics'],
    ['security', 'average', 'first-job', 'cyber-security'],
    ['cloud', 'average', 'salary', 'cloud-computing'],
    ['design', 'weak', 'freelance', 'modern-web-design'],
    ['marketing', 'weak', 'freelance', 'digital-marketing'],
  ];

  for (const [interest, maths, goal, expected] of profiles) {
    const res = await api('/api/guidance/recommend', {
      method: 'POST',
      body: { interest, background: 'graduate', maths, goal, budget: 'standard' },
    });
    assert.equal(res.status, 200, `${interest}: ${JSON.stringify(res.body)}`);
    const data = res.body.data;
    assert.equal(data.top[0].course.id, expected, `${interest} should lead to ${expected}`);
    assert.ok(data.top.length === 3);
    assert.ok(data.top[0].matchPercent >= 90);
    assert.ok(data.top[0].reasons.length >= 2);
    assert.ok(data.top[0].salaryBand);
    assert.ok(data.top[0].marketNote);
    assert.ok(data.top[0].course.withPlacements > 0);
    assert.ok(data.summary.includes(data.top[0].course.title));
    assert.ok(Array.isArray(data.marketTrends) && data.marketTrends.length >= 3);
  }

  const invalid = await api('/api/guidance/recommend', {
    method: 'POST',
    body: { interest: 'astrology', background: 'graduate', maths: 'strong', goal: 'salary', budget: 'standard' },
  });
  assert.equal(invalid.status, 422);
});

test('the guidance assistant auto-answers common campus questions', async () => {
  const best = await api('/api/guidance/ask', {
    method: 'POST',
    body: { message: 'Which course is best nowadays?' },
  });
  assert.equal(best.status, 200);
  assert.equal(best.body.data.intent, 'recommendation');
  assert.match(best.body.data.reply, /Data Analytics|Full-Stack/);
  assert.equal(best.body.data.suggestions[0].id, 'data-analytics');
  assert.ok(best.body.data.quickReplies.length > 0);

  const design = await api('/api/guidance/ask', {
    method: 'POST',
    body: { message: 'I like design, what should I study?' },
  });
  assert.equal(design.body.data.intent, 'recommendation');
  assert.equal(design.body.data.suggestions[0].id, 'modern-web-design');

  const fees = await api('/api/guidance/ask', {
    method: 'POST',
    body: { message: 'What are the fees?' },
  });
  assert.equal(fees.body.data.intent, 'fees');
  assert.match(fees.body.data.reply, /29,999/);

  const placements = await api('/api/guidance/ask', {
    method: 'POST',
    body: { message: 'Do you support placements and interviews?' },
  });
  assert.equal(placements.body.data.intent, 'placements');
  assert.match(placements.body.data.reply, /placement/i);

  const security = await api('/api/guidance/ask', {
    method: 'POST',
    body: { message: 'Tell me about cyber security' },
  });
  assert.equal(security.body.data.intent, 'course');
  assert.equal(security.body.data.suggestions[0].id, 'cyber-security');

  const fallback = await api('/api/guidance/ask', {
    method: 'POST',
    body: { message: 'Do you sell laptops?' },
  });
  assert.equal(fallback.body.data.intent, 'fallback');

  const empty = await api('/api/guidance/ask', { method: 'POST', body: { message: '' } });
  assert.equal(empty.status, 422);
});

test('guidance leads capture answers and reach the admin queue', async () => {
  const created = await api('/api/guidance/leads', {
    method: 'POST',
    body: {
      name: 'Guidance Test',
      phone: '+91 90000 12345',
      email: 'guidance.test@example.com',
      answers: {
        interest: 'data-ai',
        background: 'working',
        maths: 'strong',
        goal: 'salary',
        budget: 'standard',
      },
      recommendedCourseId: 'data-analytics',
      notes: 'Prefers evening batches.',
      consent: true,
    },
  });
  assert.equal(created.status, 201, JSON.stringify(created.body));
  assert.equal(created.body.data.recommendedCourseId, 'data-analytics');
  assert.equal(created.body.data.recommendedCourseTitle, 'Data Analytics');
  assert.ok(created.body.data.matchPercent >= 90);
  assert.equal(created.body.data.status, 'new');
  assert.match(created.body.data.id, /^CHARDHO-GUI-/);
  assert.equal(created.body.data.answers.interest, 'data-ai');
  assert.ok(created.body.data.consentAt, 'guidance consent timestamp is returned');
  assert.match(created.body.data.policyVersion, /^\d{4}-\d{2}-\d{2}$/);

  const bad = await api('/api/guidance/leads', {
    method: 'POST',
    body: { name: 'X', phone: '12', answers: {} },
  });
  assert.equal(bad.status, 422);

  const noConsent = await api('/api/guidance/leads', {
    method: 'POST',
    body: {
      name: 'No Consent',
      phone: '+91 90000 55555',
      answers: { interest: 'cloud' },
      recommendedCourseId: 'cloud-computing',
    },
  });
  assert.equal(noConsent.status, 422, 'guidance lead without consent must be rejected');
  assert.equal(noConsent.body.error.code, 'validation_failed');
  assert.ok(JSON.stringify(noConsent.body).includes('consent'));

  const student = await login('student', DEMO_ACCOUNTS.student.email, DEMO_ACCOUNTS.student.password);
  const studentList = await api('/api/admin/guidance', { token: student.token });
  assert.equal(studentList.status, 403);

  const admin = await login('admin', DEMO_ACCOUNTS.admin.email, DEMO_ACCOUNTS.admin.password, { pin: '5152' });
  state.adminToken = admin.token;

  const list = await api('/api/admin/guidance?status=new', { token: state.adminToken });
  assert.equal(list.status, 200);
  const lead = list.body.data.find((row) => row.id === created.body.data.id);
  assert.ok(lead, 'new guidance lead should be listed');
  assert.equal(lead.notes, 'Prefers evening batches.');
  assert.equal(lead.phone, '+91 90000 12345');
  assert.ok(lead.consentAt, 'admin sees when consent was given');
  assert.equal(lead.policyVersion, created.body.data.policyVersion);

  const updated = await api(`/api/admin/guidance/${lead.id}`, {
    method: 'PATCH',
    token: state.adminToken,
    body: { status: 'contacted', notes: 'Called at 11:30 AM' },
  });
  assert.equal(updated.status, 200);
  assert.equal(updated.body.data.status, 'contacted');
  assert.equal(updated.body.data.notes, 'Called at 11:30 AM');

  const missing = await api('/api/admin/guidance/CHARDHO-GUI-NOPE', {
    method: 'PATCH',
    token: state.adminToken,
    body: { status: 'closed' },
  });
  assert.equal(missing.status, 404);
});

test('enrollment validation rejects bad input', async () => {
  const res = await api('/api/enrollments', {
    method: 'POST',
    body: { courseId: 'fs-web', track: 'With Placements', studentName: 'A', phone: '12' },
  });
  assert.equal(res.status, 422);
  assert.equal(res.body.error.code, 'validation_failed');
});

test('enrollment stores the server-side fee, not a client-supplied amount', async () => {
  const res = await api('/api/enrollments', {
    method: 'POST',
    body: {
      courseId: 'digital-marketing',
      track: 'Without Placements',
      studentName: 'Naveen Kumar M.',
      phone: '+91 94926 20142',
      paymentMethod: 'UPI / QR',
      amount: 1,
      ...QUALIFICATION,
      acceptTerms: true,
    },
  });
  assert.equal(res.status, 201);
  assert.equal(res.body.data.amount, 7999);
  assert.equal(res.body.data.status, 'pending');
  assert.match(res.body.data.reference, /^CHARDHO-ENR-/);
  assert.ok(res.body.data.termsAcceptedAt, 'terms acceptance timestamp is stored');
  assert.match(res.body.data.policyVersion, /^\d{4}-\d{2}-\d{2}$/);
  assert.equal(res.body.data.qualification.level, "Bachelor's degree");
  assert.equal(res.body.data.qualification.year, 2024);
  assert.ok(res.body.data.documentsAccess?.token, 'a scoped document token is issued with the enrollment');
  assert.deepEqual(
    res.body.data.documentsAccess.required,
    ['id_proof', 'qualification_certificate'],
  );
  state.enrollmentId = res.body.data.id;
  state.documentToken = res.body.data.documentsAccess.token;
});

test('unknown courses cannot be enrolled into', async () => {
  const res = await api('/api/enrollments', {
    method: 'POST',
    body: {
      courseId: 'nope',
      track: 'With Placements',
      studentName: 'Test User',
      phone: '+919492620142',
      ...QUALIFICATION,
      acceptTerms: true,
    },
  });
  assert.equal(res.status, 404);
});

test('enrollment without terms acceptance is rejected, not silently stored', async () => {
  const res = await api('/api/enrollments', {
    method: 'POST',
    body: {
      courseId: 'fs-web',
      track: 'With Placements',
      studentName: 'No Terms',
      phone: '+91 90000 44444',
    },
  });
  assert.equal(res.status, 422);
  assert.equal(res.body.error.code, 'validation_failed');
  assert.ok(JSON.stringify(res.body).includes('Terms'));

  const wrong = await api('/api/enrollments', {
    method: 'POST',
    body: {
      courseId: 'fs-web',
      track: 'With Placements',
      studentName: 'False Terms',
      phone: '+91 90000 44444',
      acceptTerms: false,
    },
  });
  assert.equal(wrong.status, 422, 'acceptTerms must be exactly true');
});

test('counseling enquiries are stored and validated', async () => {
  const ok = await api('/api/contact', {
    method: 'POST',
    body: {
      name: 'Lakshmi Devi',
      phone: '+91 94926 20142',
      course: 'Full-Stack Web Development',
      message: 'Please share the evening batch timings and fee options.',
      consent: true,
    },
  });
  assert.equal(ok.status, 201);
  assert.equal(ok.body.data.status, 'new');
  assert.ok(ok.body.data.consentAt, 'consent timestamp is echoed back');
  assert.match(ok.body.data.policyVersion, /^\d{4}-\d{2}-\d{2}$/);

  const bad = await api('/api/contact', {
    method: 'POST',
    body: { name: 'X', phone: '1', message: 'hi' },
  });
  assert.equal(bad.status, 422);

  const noConsent = await api('/api/contact', {
    method: 'POST',
    body: {
      name: 'No Consent',
      phone: '+91 90000 66666',
      message: 'Please call me about the data analytics batch.',
    },
  });
  assert.equal(noConsent.status, 422, 'enquiry without consent must be rejected');
  assert.equal(noConsent.body.error.code, 'validation_failed');

  state.enquiryId = ok.body.data.id;
});

test('public certificate verification finds seeded credentials', async () => {
  const found = await api('/api/certificates/CHARDHO-FS-2026-8841');
  assert.equal(found.status, 200);
  assert.equal(found.body.data.verified, true);
  assert.equal(found.body.data.student, 'Karthik Reddy');
  assert.match(found.body.data.serialNumber, /^CHARDHO-CERT-\d{4}-\d{6}$/);
  assert.equal(found.body.data.certificate.serialNumber, found.body.data.serialNumber);
  assert.equal(
    found.body.data.certificate.verificationPath,
    `/verify?serial=${encodeURIComponent(found.body.data.serialNumber)}`,
  );
  assert.equal(found.body.data.certificate.qrCodePath, '/api/certificates/CHARDHO-FS-2026-8841/qr');

  const bySerial = await api(`/api/certificates/${encodeURIComponent(found.body.data.serialNumber)}`);
  assert.equal(bySerial.status, 200);
  assert.equal(bySerial.body.data.verified, true);
  assert.equal(bySerial.body.data.certificateId, 'CHARDHO-FS-2026-8841');
  state.seededSerial = found.body.data.serialNumber;

  const missing = await api('/api/certificates/CHARDHO-ZZ-0000-0000');
  assert.equal(missing.status, 200);
  assert.equal(missing.body.data.verified, false);

  const viaPost = await api('/api/certificates/verify', {
    method: 'POST',
    body: { credentialId: 'chardho-fs-2026-8841' },
  });
  assert.equal(viaPost.body.data.verified, true);
});

// -------------------------------------------------------------------- Auth
test('student can sign in with a password and read their session', async () => {
  const data = await login('student', DEMO_ACCOUNTS.student.email, DEMO_ACCOUNTS.student.password);
  assert.equal(data.user.role, 'student');
  assert.ok(data.token);
  assert.ok(data.expiresAt);
  assert.ok(!JSON.stringify(data).includes('password_hash'));
  state.studentToken = data.token;

  const me = await api('/api/auth/me', { token: data.token });
  assert.equal(me.status, 200);
  assert.equal(me.body.data.user.email, DEMO_ACCOUNTS.student.email);
});

test('sign-in also sets an HttpOnly cookie for storage-blocked previews', async () => {
  const response = await fetch(`${baseUrl}/api/auth/login`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({
      role: 'student',
      identifier: DEMO_ACCOUNTS.student.email,
      password: DEMO_ACCOUNTS.student.password,
    }),
  });
  assert.equal(response.status, 200);

  const sessionLine = response.headers
    .getSetCookie()
    .find((line) => line.startsWith('chardho_session='));
  assert.ok(sessionLine, 'login should set the session cookie');
  assert.match(sessionLine, /HttpOnly/i);
  assert.match(sessionLine, /SameSite=Lax/i);
  const cookie = sessionLine.split(';')[0];

  const me = await fetch(`${baseUrl}/api/auth/me`, { headers: { cookie } });
  assert.equal(me.status, 200, 'the cookie alone must authenticate the request');
  assert.equal((await me.json()).data.user.email, DEMO_ACCOUNTS.student.email);

  const portal = await fetch(`${baseUrl}/api/student/dashboard`, { headers: { cookie } });
  assert.equal(portal.status, 200, 'cookie sessions can read portal data');
  assert.equal(portal.headers.get('cache-control'), 'no-store');

  const logout = await fetch(`${baseUrl}/api/auth/logout`, { method: 'POST', headers: { cookie } });
  assert.equal(logout.status, 200);
  assert.match(logout.headers.get('set-cookie') || '', /chardho_session=;/);

  const after = await fetch(`${baseUrl}/api/auth/me`, { headers: { cookie } });
  assert.equal(after.status, 401, 'logout must revoke the cookie session too');
});

test('the proxy-safe token header authenticates without Authorization', async () => {
  const student = await login('student', DEMO_ACCOUNTS.student.email, DEMO_ACCOUNTS.student.password);
  const me = await fetch(`${baseUrl}/api/auth/me`, {
    headers: { 'x-chardho-token': student.token },
  });
  assert.equal(me.status, 200, 'a preview proxy may strip Authorization');
  assert.equal((await me.json()).data.user.email, DEMO_ACCOUNTS.student.email);

  const admin = await login('admin', DEMO_ACCOUNTS.admin.email, DEMO_ACCOUNTS.admin.password, { pin: '5152' });
  const summary = await fetch(`${baseUrl}/api/admin/summary`, {
    headers: { 'x-chardho-token': admin.token },
  });
  assert.equal(summary.status, 200);
  assert.equal(summary.headers.get('cache-control'), 'no-store');

  const missing = await fetch(`${baseUrl}/api/auth/me`);
  assert.equal(missing.status, 401);

  const bogus = await fetch(`${baseUrl}/api/auth/me`, {
    headers: { 'x-chardho-token': 'not-a-real-token' },
  });
  assert.equal(bogus.status, 401, 'a forged header token is rejected');

  const escalation = await fetch(`${baseUrl}/api/admin/summary`, {
    headers: { 'x-chardho-token': student.token },
  });
  assert.equal(escalation.status, 403, 'the header cannot bypass role checks');
});

test('students can sign in with their roll number', async () => {
  const data = await login('student', DEMO_ACCOUNTS.student.rollNo, DEMO_ACCOUNTS.student.password);
  assert.equal(data.user.rollNo, DEMO_ACCOUNTS.student.rollNo);
});

test('students can sign in with the mobile number registered by the office', async () => {
  for (const identifier of [
    DEMO_ACCOUNTS.student.phone,
    '+91 94926 20142',
    '9492620142',
    '09492620142',
    '919492620142',
  ]) {
    const data = await login('student', identifier, DEMO_ACCOUNTS.student.password);
    assert.equal(data.user.phone, DEMO_ACCOUNTS.student.phone);
    assert.equal(data.user.role, 'student');
  }

  const unknown = await api('/api/auth/login', {
    method: 'POST',
    body: { role: 'student', identifier: '+91 90000 00000', password: DEMO_ACCOUNTS.student.password },
  });
  assert.equal(unknown.status, 401);

  const wrongPortal = await api('/api/auth/login', {
    method: 'POST',
    body: {
      role: 'faculty',
      identifier: DEMO_ACCOUNTS.student.phone,
      password: DEMO_ACCOUNTS.student.password,
    },
  });
  assert.equal(wrongPortal.status, 401, 'a number cannot cross portals');
});

test('faculty and administrators can sign in with a registered mobile number', async () => {
  const faculty = await login(
    'faculty',
    DEMO_ACCOUNTS.faculty.phone,
    DEMO_ACCOUNTS.faculty.password,
  );
  assert.equal(faculty.user.role, 'faculty');

  const admin = await login(
    'admin',
    DEMO_ACCOUNTS.admin.phone,
    DEMO_ACCOUNTS.admin.password,
    { pin: '5152' },
  );
  assert.equal(admin.user.role, 'admin');
});

test('wrong passwords and missing tokens are rejected', async () => {
  const bad = await api('/api/auth/login', {
    method: 'POST',
    body: { role: 'student', identifier: DEMO_ACCOUNTS.student.email, password: 'wrong-password' },
  });
  assert.equal(bad.status, 401);

  const noToken = await api('/api/auth/me');
  assert.equal(noToken.status, 401);

  const bogus = await api('/api/auth/me', { token: 'not-a-real-token' });
  assert.equal(bogus.status, 401);
});

test('OTP login works in demo mode and rejects wrong codes', async () => {
  const request = await api('/api/auth/otp/request', {
    method: 'POST',
    body: { identifier: DEMO_ACCOUNTS.student.email },
  });
  assert.equal(request.status, 200);
  assert.ok(request.body.data.demoCode);

  const wrong = await api('/api/auth/otp/verify', {
    method: 'POST',
    body: { identifier: DEMO_ACCOUNTS.student.email, code: '000000' },
  });
  assert.equal(wrong.status, 401);

  const ok = await api('/api/auth/otp/verify', {
    method: 'POST',
    body: { identifier: DEMO_ACCOUNTS.student.rollNo, code: request.body.data.demoCode },
  });
  assert.equal(ok.status, 200);
  assert.ok(ok.body.data.token);
});

test('OTP login accepts the mobile number on record', async () => {
  const request = await api('/api/auth/otp/request', {
    method: 'POST',
    body: { identifier: '9492620142' },
  });
  assert.equal(request.status, 200);
  assert.ok(request.body.data.demoCode);

  const ok = await api('/api/auth/otp/verify', {
    method: 'POST',
    body: { identifier: '+91 94926 20142', code: request.body.data.demoCode },
  });
  assert.equal(ok.status, 200);
  assert.equal(ok.body.data.user.phone, DEMO_ACCOUNTS.student.phone);
});

test('OTP login also works for faculty and PIN-protected administrators', async () => {
  const facultyRequest = await api('/api/auth/otp/request', {
    method: 'POST',
    body: { identifier: DEMO_ACCOUNTS.faculty.email, role: 'faculty' },
  });
  assert.equal(facultyRequest.status, 200);
  assert.ok(facultyRequest.body.data.demoCode);

  const facultyLogin = await api('/api/auth/otp/verify', {
    method: 'POST',
    body: {
      identifier: DEMO_ACCOUNTS.faculty.email,
      role: 'faculty',
      code: facultyRequest.body.data.demoCode,
    },
  });
  assert.equal(facultyLogin.status, 200);
  assert.equal(facultyLogin.body.data.user.role, 'faculty');

  const adminRequest = await api('/api/auth/otp/request', {
    method: 'POST',
    body: { identifier: DEMO_ACCOUNTS.admin.email, role: 'admin' },
  });
  assert.equal(adminRequest.status, 200);
  const adminCode = adminRequest.body.data.demoCode;

  const noPin = await api('/api/auth/otp/verify', {
    method: 'POST',
    body: { identifier: DEMO_ACCOUNTS.admin.email, role: 'admin', code: adminCode },
  });
  assert.equal(noPin.status, 401);
  assert.equal(noPin.body.error.code, 'pin_required');

  const adminLogin = await api('/api/auth/otp/verify', {
    method: 'POST',
    body: {
      identifier: DEMO_ACCOUNTS.admin.email,
      role: 'admin',
      code: adminCode,
      pin: '5152',
    },
  });
  assert.equal(adminLogin.status, 200);
  assert.equal(adminLogin.body.data.user.role, 'admin');
});

test('Google sign-in config and token validation are wired safely', async () => {
  const configRes = await api('/api/auth/google/config');
  assert.equal(configRes.status, 200);
  assert.equal(configRes.body.data.enabled, false, 'tests run without GOOGLE_CLIENT_ID');
  assert.equal(configRes.body.data.clientId, null);

  const disabled = await api('/api/auth/google', {
    method: 'POST',
    body: { credential: 'x'.repeat(40) },
  });
  assert.equal(disabled.status, 503);
  assert.equal(disabled.body.error.code, 'google_not_configured');

  const clientId = '1234567890-test.apps.googleusercontent.com';
  const validProfile = {
    aud: clientId,
    iss: 'https://accounts.google.com',
    email_verified: 'true',
    email: 'Student@Chardho.com',
    exp: String(Math.floor(Date.now() / 1000) + 300),
    sub: 'google-subject-123',
    name: 'Karthik Reddy',
  };
  const fakeFetch = (profile) => async () => ({ ok: true, json: async () => profile });

  const verified = await verifyGoogleIdToken('x'.repeat(40), {
    clientId,
    fetchImpl: fakeFetch(validProfile),
  });
  assert.equal(verified.email, 'student@chardho.com');
  assert.equal(verified.subject, 'google-subject-123');

  await assert.rejects(
    verifyGoogleIdToken('x'.repeat(40), {
      clientId,
      fetchImpl: fakeFetch({ ...validProfile, aud: 'other-client' }),
    }),
    (error) => error.code === 'google_token_invalid',
  );
  await assert.rejects(
    verifyGoogleIdToken('x'.repeat(40), {
      clientId,
      fetchImpl: fakeFetch({ ...validProfile, email_verified: 'false' }),
    }),
    (error) => error.code === 'google_token_invalid',
  );
  await assert.rejects(
    verifyGoogleIdToken('x'.repeat(40), {
      clientId,
      fetchImpl: fakeFetch({ ...validProfile, exp: '1' }),
    }),
    (error) => error.code === 'google_token_invalid',
  );
  await assert.rejects(
    verifyGoogleIdToken('x'.repeat(40), {
      clientId,
      fetchImpl: async () => ({ ok: false, status: 400, json: async () => ({}) }),
    }),
    (error) => error.code === 'google_token_invalid',
  );
  await assert.rejects(
    verifyGoogleIdToken('x'.repeat(40), {
      clientId,
      fetchImpl: async () => ({ ok: false, status: 503, json: async () => ({}) }),
    }),
    (error) => error.code === 'google_unavailable' && error.status === 502,
  );
});

test('logout revokes the token immediately', async () => {
  const data = await login('student', DEMO_ACCOUNTS.student.email, DEMO_ACCOUNTS.student.password);
  const out = await api('/api/auth/logout', { method: 'POST', token: data.token });
  assert.equal(out.status, 200);
  const me = await api('/api/auth/me', { token: data.token });
  assert.equal(me.status, 401);
});

test('certificate QR targets the serial-number registry URL', () => {
  const req = { protocol: 'https', get: () => 'verify.chardho.test' };
  assert.equal(
    certificateVerificationUrl(req, 'CHARDHO-FS-2026-8841', 'CHARDHO-CERT-2026-000005'),
    'https://verify.chardho.test/verify?serial=CHARDHO-CERT-2026-000005',
  );
  assert.equal(
    certificateVerificationUrl(req, 'CHARDHO-FS-2026-8841'),
    'https://verify.chardho.test/verify?credential=CHARDHO-FS-2026-8841',
  );
});

test('certificate QR codes render as SVG and PNG for every credential', async () => {
  const svg = await api('/api/certificates/CHARDHO-FS-2026-8841/qr', { raw: true });
  assert.equal(svg.status, 200);
  assert.match(svg.headers.get('content-type') || '', /image\/svg\+xml/);
  assert.match(svg.headers.get('cache-control') || '', /max-age=86400/);
  const svgText = await svg.text();
  assert.match(svgText, /<svg[\s>]/);
  assert.ok(svgText.length > 500, 'QR SVG has actual modules');

  const viaSerial = await api(`/api/certificates/${encodeURIComponent(state.seededSerial)}/qr?format=png`, { raw: true });
  assert.equal(viaSerial.status, 200);
  assert.match(viaSerial.headers.get('content-type') || '', /image\/png/);
  const png = Buffer.from(await viaSerial.arrayBuffer());
  assert.equal(png.subarray(0, 8).toString('hex'), '89504e470d0a1a0a');

  const missing = await api('/api/certificates/CHARDHO-ZZ-0000-0000/qr', { raw: true });
  assert.equal(missing.status, 404);
  const badFormat = await api('/api/certificates/CHARDHO-FS-2026-8841/qr?format=webp', { raw: true });
  assert.equal(badFormat.status, 422);
});

// ----------------------------------------------------------------- Student
test('student dashboard exposes enrollments, certificates and notes', async () => {
  const res = await api('/api/student/dashboard', { token: state.studentToken });
  assert.equal(res.status, 200);
  assert.ok(res.body.data.enrollments.length >= 1);
  assert.ok(res.body.data.certificates.length >= 1);
  assert.ok(res.body.data.notes.length >= 1);
  assert.ok(res.body.data.timetable.length >= 4, 'dashboard includes the weekly timetable');
  assert.equal(res.body.data.user.name, 'Karthik Reddy');
  assert.ok(res.body.data.attendance.summary.total >= 1, 'dashboard includes attendance totals');
  assert.ok(res.body.data.attendance.byCourse.length >= 1);

  const timetable = await api('/api/student/timetable', { token: state.studentToken });
  assert.equal(timetable.status, 200);
  assert.ok(timetable.body.data.every((slot) => slot.isPublished));
  assert.ok(timetable.body.data.some((slot) => slot.batch === 'Morning'));
  assert.ok(timetable.body.data.some((slot) => slot.batch === 'Evening'));
});

test('students can issue a verifiable certificate for a course they are enrolled in', async () => {
  const issued = await api('/api/student/certificates', {
    method: 'POST',
    token: state.studentToken,
    body: { courseId: 'fs-web', studentName: 'Somebody Else' },
  });
  assert.equal(issued.status, 201);
  assert.equal(issued.body.data.studentName, 'Karthik Reddy', 'name comes from the account');
  assert.match(issued.body.data.credentialId, /^CHARDHO-FS-2026-\d{4}$/);
  assert.match(issued.body.data.serialNumber, /^CHARDHO-CERT-\d{4}-\d{6}$/);
  state.studentSerial = issued.body.data.serialNumber;

  const verified = await api(`/api/certificates/${issued.body.data.credentialId}`);
  assert.equal(verified.body.data.verified, true);

  const notEnrolled = await api('/api/student/certificates', {
    method: 'POST',
    token: state.studentToken,
    body: { courseId: 'animation-vfx' },
  });
  assert.equal(notEnrolled.status, 403);
});

test('students cannot reach admin or faculty endpoints', async () => {
  const admin = await api('/api/admin/summary', { token: state.studentToken });
  assert.equal(admin.status, 403);
  const faculty = await api('/api/faculty/notes', { token: state.studentToken });
  assert.equal(faculty.status, 403);
  const attendance = await api('/api/faculty/attendance', { token: state.studentToken });
  assert.equal(attendance.status, 403);
});

test('students can read only their own attendance history', async () => {
  const res = await api('/api/student/attendance', { token: state.studentToken });
  assert.equal(res.status, 200);
  const { summary, byCourse, records } = res.body.data;
  assert.ok(summary.total >= 1);
  assert.equal(summary.total, summary.present + summary.absent + summary.late + summary.excused);
  assert.ok(summary.percentage >= 0 && summary.percentage <= 100);
  assert.ok(byCourse.some((course) => course.courseId === 'fs-web'));
  assert.ok(records.length >= 1);
  assert.ok(records.every((record) => record.studentName === 'Karthik Reddy'));
  assert.ok(records.every((record) => ['present', 'absent', 'late', 'excused'].includes(record.status)));

  state.attendanceDate = records[0].attendanceDate;
  state.attendanceClassSessionId = records[0].classSessionId;
  state.attendanceEnrollmentId = records[0].enrollmentId;
});

// ----------------------------------------------------------------- Faculty
test('faculty can sign in, publish a note and view students', async () => {
  const data = await login('faculty', DEMO_ACCOUNTS.faculty.email, DEMO_ACCOUNTS.faculty.password);
  assert.equal(data.user.role, 'faculty');
  state.facultyToken = data.token;

  const published = await api('/api/faculty/notes', {
    method: 'POST',
    token: data.token,
    body: { title: 'Week 9 - Docker & CI/CD', body: 'Lab worksheet attached.', courseId: 'fs-web' },
  });
  assert.equal(published.status, 201);

  const notes = await api('/api/faculty/notes', { token: data.token });
  assert.equal(notes.status, 200);
  assert.ok(notes.body.data.some((note) => note.title === 'Week 9 - Docker & CI/CD'));

  const students = await api('/api/faculty/students', { token: data.token });
  assert.equal(students.status, 200);
  assert.ok(students.body.data.length >= 1);

  const summary = await api('/api/faculty/summary', { token: data.token });
  assert.equal(summary.status, 200);
  assert.ok(summary.body.data.students >= 1);

  const timetable = await api('/api/faculty/timetable', { token: data.token });
  assert.equal(timetable.status, 200);
  assert.ok(timetable.body.data.length >= 4, 'mentor sees the classes for their programmes');
  assert.ok(timetable.body.data.every((slot) => slot.isPublished));

  const admin = await api('/api/admin/summary', { token: data.token });
  assert.equal(admin.status, 403);
});

test('faculty note validation and ownership are enforced', async () => {
  const empty = await api('/api/faculty/notes', {
    method: 'POST',
    token: state.facultyToken,
    body: { title: 'x' },
  });
  assert.equal(empty.status, 422);

  const missing = await api('/api/faculty/notes/does-not-exist', {
    method: 'DELETE',
    token: state.facultyToken,
  });
  assert.equal(missing.status, 404);
});

test('faculty can mark and correct attendance for their own class', async () => {
  const date = state.attendanceDate;
  const register = await api(`/api/faculty/attendance?date=${date}`, {
    token: state.facultyToken,
  });
  assert.equal(register.status, 200);
  assert.equal(register.body.data.date, date);
  assert.ok(register.body.data.sessions.length >= 1);

  const session = register.body.data.sessions.find(
    (entry) => entry.id === state.attendanceClassSessionId,
  );
  assert.ok(session, 'mentor sees the class they teach');
  assert.ok(session.roster.length >= 1);
  assert.ok(session.roster.every((entry) => entry.status !== undefined));

  const saved = await api('/api/faculty/attendance', {
    method: 'POST',
    token: state.facultyToken,
    body: {
      classSessionId: session.id,
      date,
      records: session.roster.map((entry) => ({ enrollmentId: entry.enrollmentId, status: 'late' })),
    },
  });
  assert.equal(saved.status, 200, JSON.stringify(saved.body));
  assert.equal(saved.body.data.summary.late, session.roster.length);

  const reread = await api(`/api/faculty/attendance?date=${date}`, {
    token: state.facultyToken,
  });
  const updated = reread.body.data.sessions.find((entry) => entry.id === session.id);
  assert.ok(updated.roster.every((entry) => entry.status === 'late'));

  const studentView = await api('/api/student/attendance', { token: state.studentToken });
  assert.ok(
    studentView.body.data.records.some((record) => record.classSessionId === session.id && record.status === 'late'),
    'the student sees the corrected mark',
  );

  const previous = new Date(`${date}T00:00:00Z`);
  previous.setUTCDate(previous.getUTCDate() - 1);
  const wrongDay = previous.toISOString().slice(0, 10);
  const mismatch = await api('/api/faculty/attendance', {
    method: 'POST',
    token: state.facultyToken,
    body: {
      classSessionId: session.id,
      date: wrongDay,
      records: [{ enrollmentId: session.roster[0].enrollmentId, status: 'present' }],
    },
  });
  assert.equal(mismatch.status, 422);

  const future = new Date(`${date}T00:00:00Z`);
  future.setUTCDate(future.getUTCDate() + 7);
  const futureRes = await api('/api/faculty/attendance', {
    method: 'POST',
    token: state.facultyToken,
    body: {
      classSessionId: session.id,
      date: future.toISOString().slice(0, 10),
      records: [{ enrollmentId: session.roster[0].enrollmentId, status: 'present' }],
    },
  });
  assert.equal(futureRes.status, 422);
  assert.match(futureRes.body.error.message, /future/i);

  const outsider = await api('/api/faculty/attendance', {
    method: 'POST',
    token: state.studentToken,
    body: {
      classSessionId: session.id,
      date,
      records: [{ enrollmentId: session.roster[0].enrollmentId, status: 'present' }],
    },
  });
  assert.equal(outsider.status, 403);

  const badEnrollment = await api('/api/faculty/attendance', {
    method: 'POST',
    token: state.facultyToken,
    body: {
      classSessionId: session.id,
      date,
      records: [{ enrollmentId: 'not-an-enrollment', status: 'present' }],
    },
  });
  assert.equal(badEnrollment.status, 400);

  state.attendanceRoster = session.roster.map((entry) => entry.enrollmentId);
  state.attendanceSessionId = session.id;
});

// ------------------------------------------------------------------- Admin
test('admin login requires the correct campus PIN', async () => {
  const wrongPin = await api('/api/auth/login', {
    method: 'POST',
    body: {
      role: 'admin',
      identifier: DEMO_ACCOUNTS.admin.email,
      password: DEMO_ACCOUNTS.admin.password,
      pin: '0000',
    },
  });
  assert.equal(wrongPin.status, 401);
  assert.equal(wrongPin.body.error.code, 'pin_required');

  const data = await login('admin', DEMO_ACCOUNTS.admin.email, DEMO_ACCOUNTS.admin.password, {
    pin: '5152',
  });
  assert.equal(data.user.role, 'admin');
  state.adminToken = data.token;
});

test('admin summary reports live institute metrics', async () => {
  const res = await api('/api/admin/summary', { token: state.adminToken });
  assert.equal(res.status, 200);
  const summary = res.body.data;
  assert.equal(summary.courses, 13);
  assert.ok(summary.enrollments >= 4);
  assert.ok(summary.revenueInr > 0);
  assert.ok(Array.isArray(summary.recentEnrollments));
  assert.equal(summary.newEnquiries, 1);
  assert.ok(summary.guidanceLeads >= 3);
  assert.ok(summary.newGuidanceLeads >= 2);
  assert.equal(typeof summary.pendingDocuments, 'number');
  assert.equal(typeof summary.verifiedDocuments, 'number');
  assert.equal(summary.weeklyClasses, 52);
  assert.ok(summary.attendanceRecords >= 1);
  assert.ok(summary.attendanceRate >= 0 && summary.attendanceRate <= 100);
});

test('admin can inspect the database inventory', async () => {
  const res = await api('/api/admin/database', { token: state.adminToken });
  assert.equal(res.status, 200);
  assert.match(res.body.data.engine, /^(sqlite|postgres)$/);
  assert.equal(res.body.data.tables.courses, 13);
  assert.equal(res.body.data.tables.users, 3);
  assert.ok(res.body.data.tables.guidance_leads >= 3);
  assert.equal(res.body.data.tables.student_documents, 0);
  assert.ok(res.body.data.version);

  const forbidden = await api('/api/admin/database', { token: state.studentToken });
  assert.equal(forbidden.status, 403);
});

test('admin can view and correct campus attendance', async () => {
  const date = state.attendanceDate;
  const register = await api(`/api/admin/attendance?date=${date}&courseId=fs-web`, {
    token: state.adminToken,
  });
  assert.equal(register.status, 200);
  assert.ok(register.body.data.sessions.length >= 1);
  const session = register.body.data.sessions.find((entry) => entry.id === state.attendanceSessionId);
  assert.ok(session);
  assert.ok(session.roster.length >= 1);

  const summary = await api('/api/admin/attendance/summary', { token: state.adminToken });
  assert.equal(summary.status, 200);
  assert.ok(summary.body.data.overall.total >= 1);
  assert.ok(summary.body.data.courses.some((course) => course.courseId === 'fs-web'));
  assert.ok(Array.isArray(summary.body.data.lowAttendance));

  const corrected = await api('/api/admin/attendance', {
    method: 'POST',
    token: state.adminToken,
    body: {
      classSessionId: session.id,
      date,
      records: state.attendanceRoster.map((enrollmentId) => ({ enrollmentId, status: 'present' })),
    },
  });
  assert.equal(corrected.status, 200, JSON.stringify(corrected.body));
  assert.equal(corrected.body.data.summary.present, state.attendanceRoster.length);

  const database = await api('/api/admin/database', { token: state.adminToken });
  assert.ok(database.body.data.tables.attendance >= 1);
});

test('admin can add, publish, edit and delete weekly class slots', async () => {
  const created = await api('/api/admin/timetable', {
    method: 'POST',
    token: state.adminToken,
    body: {
      courseId: 'fs-web',
      batch: 'Weekend',
      dayOfWeek: 6,
      startTime: '10:00',
      endTime: '12:30',
      room: 'Lab 2',
      title: 'Weekend bootcamp',
      isPublished: false,
    },
  });
  assert.equal(created.status, 201);
  assert.match(created.body.data.id, /^CLS-/);
  assert.equal(created.body.data.batch, 'Weekend');
  assert.equal(created.body.data.isPublished, false);
  const slotId = created.body.data.id;

  const draftPublic = await api('/api/timetable');
  assert.ok(!draftPublic.body.data.some((slot) => slot.id === slotId), 'drafts stay off the public page');

  const hidden = await api('/api/admin/timetable?courseId=fs-web', { token: state.adminToken });
  assert.equal(hidden.status, 200);
  assert.ok(hidden.body.data.some((slot) => slot.id === slotId));
  assert.equal(hidden.body.meta.total, 5);

  const published = await api(`/api/admin/timetable/${slotId}`, {
    method: 'PATCH',
    token: state.adminToken,
    body: { isPublished: true, title: 'Weekend project studio' },
  });
  assert.equal(published.status, 200);
  assert.equal(published.body.data.isPublished, true);
  assert.equal(published.body.data.title, 'Weekend project studio');

  const publicNow = await api('/api/timetable?courseId=fs-web');
  assert.ok(publicNow.body.data.some((slot) => slot.id === slotId));

  const badRange = await api(`/api/admin/timetable/${slotId}`, {
    method: 'PATCH',
    token: state.adminToken,
    body: { startTime: '13:00', endTime: '12:00' },
  });
  assert.equal(badRange.status, 422);

  const duplicate = await api('/api/admin/timetable', {
    method: 'POST',
    token: state.adminToken,
    body: {
      courseId: 'fs-web',
      batch: 'Weekend',
      dayOfWeek: 6,
      startTime: '10:00',
      endTime: '12:30',
      room: 'Lab 3',
      title: 'Duplicate slot',
    },
  });
  assert.equal(duplicate.status, 409);

  const forbidden = await api('/api/admin/timetable', {
    method: 'POST',
    token: state.facultyToken,
    body: { courseId: 'fs-web', batch: 'Morning', dayOfWeek: 5, startTime: '09:00', endTime: '10:00', room: 'Lab 1', title: 'Nope' },
  });
  assert.equal(forbidden.status, 403);

  const removed = await api(`/api/admin/timetable/${slotId}`, {
    method: 'DELETE',
    token: state.adminToken,
  });
  assert.equal(removed.status, 200);
  const finalList = await api('/api/admin/timetable?courseId=fs-web', { token: state.adminToken });
  assert.ok(!finalList.body.data.some((slot) => slot.id === slotId));
});

test('admin can list, filter and verify enrollments', async () => {
  const list = await api('/api/admin/enrollments?status=pending', { token: state.adminToken });
  assert.equal(list.status, 200);
  assert.ok(list.body.data.every((row) => row.status === 'pending'));
  assert.ok(list.body.meta.total >= 1);

  const patched = await api(`/api/admin/enrollments/${state.enrollmentId}`, {
    method: 'PATCH',
    token: state.adminToken,
    body: { status: 'verified' },
  });
  assert.equal(patched.status, 200);
  assert.equal(patched.body.data.status, 'verified');
});

// --------------------------------------------------------- Document review
test('applicants open a scoped document session and see the required checklist', async () => {
  const stateRes = await api('/api/documents', { token: state.documentToken });
  assert.equal(stateRes.status, 200);
  assert.equal(stateRes.body.data.enrollment.reference, state.enrollmentId);
  assert.equal(stateRes.body.data.enrollment.qualification.institution, 'Sri Sathya Sai Institute of Higher Learning');
  assert.equal(stateRes.body.data.summary.status, 'not_started');
  assert.equal(stateRes.body.data.summary.requiredCount, 2);
  assert.equal(stateRes.body.data.types.length, 4);
  assert.ok(stateRes.body.data.maxBytes > 0);

  const session = await api('/api/documents/session', {
    method: 'POST',
    body: { reference: state.enrollmentId, phone: '+91 94926 20142' },
  });
  assert.equal(session.status, 200);
  assert.ok(session.body.data.token);
  assert.equal(session.body.data.reference, state.enrollmentId);

  const wrongPhone = await api('/api/documents/session', {
    method: 'POST',
    body: { reference: state.enrollmentId, phone: '+91 90000 00000' },
  });
  assert.equal(wrongPhone.status, 404);

  const anonymous = await api('/api/documents', { token: null });
  assert.equal(anonymous.status, 401);

  const student = await api('/api/documents', { token: state.studentToken });
  assert.equal(student.status, 200, 'a signed-in student can use the portal session');
});

test('document uploads validate real file bytes and enforce the file rules', async () => {
  const idUpload = await uploadDocument({ token: state.documentToken, type: 'id_proof' });
  assert.equal(idUpload.status, 201, JSON.stringify(idUpload.body));
  assert.equal(idUpload.body.data.document.status, 'pending');
  assert.equal(idUpload.body.data.summary.status, 'pending');
  assert.equal(idUpload.body.data.summary.uploadedCount, 1);
  state.idDocumentId = idUpload.body.data.document.id;

  const certificate = await uploadDocument({
    token: state.documentToken,
    type: 'qualification_certificate',
    body: PNG_BYTES,
    contentType: 'image/png',
    filename: 'degree-certificate.png',
  });
  assert.equal(certificate.status, 201, JSON.stringify(certificate.body));
  assert.equal(certificate.body.data.document.mimeType, 'image/png');
  assert.equal(certificate.body.data.documents.length, 2);
  assert.equal(certificate.body.data.summary.verifiedCount, 0);
  state.certificateDocumentId = certificate.body.data.document.id;

  const disguised = await uploadDocument({
    token: state.documentToken,
    type: 'marksheet',
    body: Buffer.from('<html>not a document</html>'),
    contentType: 'application/pdf',
    filename: 'fake.pdf',
  });
  assert.equal(disguised.status, 415);
  assert.equal(disguised.body.error.code, 'unsupported_document_type');

  const missingType = await uploadDocument({ token: state.documentToken, type: 'unknown' });
  assert.equal(missingType.status, 422);

  const download = await api(`/api/documents/${state.idDocumentId}/file`, {
    token: state.documentToken,
    raw: true,
  });
  assert.equal(download.status, 200);
  assert.match(download.headers.get('content-disposition') || '', /attachment/);
  assert.equal(download.headers.get('x-content-type-options'), 'nosniff');
  const bytes = Buffer.from(await download.arrayBuffer());
  assert.equal(bytes.subarray(0, 5).toString('ascii'), '%PDF-');

  const adminDownload = await api(`/api/admin/documents/${state.idDocumentId}/file`, {
    token: state.adminToken,
    raw: true,
  });
  assert.equal(adminDownload.status, 200);
});

test('admissions staff verify and reject documents with an applicant-visible reason', async () => {
  const forbidden = await api('/api/admin/documents', { token: state.studentToken });
  assert.equal(forbidden.status, 403);

  const pending = await api('/api/admin/documents?status=pending', { token: state.adminToken });
  assert.equal(pending.status, 200);
  assert.ok(pending.body.meta.counts.pending >= 2);
  const row = pending.body.data.find((document) => document.id === state.idDocumentId);
  assert.ok(row, 'the uploaded ID appears in the review queue');
  assert.equal(row.studentName, 'Naveen Kumar M.');
  assert.equal(row.enrollmentReference, state.enrollmentId);
  assert.equal(row.qualificationLevel, "Bachelor's degree");

  const verified = await api(`/api/admin/documents/${state.idDocumentId}`, {
    method: 'PATCH',
    token: state.adminToken,
    body: { status: 'verified', notes: 'Name and photo match the enrollment.' },
  });
  assert.equal(verified.status, 200);
  assert.equal(verified.body.data.status, 'verified');
  assert.equal(verified.body.data.reviewNotes, 'Name and photo match the enrollment.');

  const noReason = await api(`/api/admin/documents/${state.certificateDocumentId}`, {
    method: 'PATCH',
    token: state.adminToken,
    body: { status: 'rejected' },
  });
  assert.equal(noReason.status, 422, 'a rejection must include a reason');

  const rejected = await api(`/api/admin/documents/${state.certificateDocumentId}`, {
    method: 'PATCH',
    token: state.adminToken,
    body: { status: 'rejected', notes: 'The degree seal is cut off. Upload the full page.' },
  });
  assert.equal(rejected.status, 200);
  assert.equal(rejected.body.data.status, 'rejected');

  const applicantView = await api('/api/documents', { token: state.documentToken });
  assert.equal(applicantView.body.data.summary.status, 'action_required');
  assert.equal(applicantView.body.data.summary.verifiedCount, 1);
  const rejectedRow = applicantView.body.data.documents.find(
    (document) => document.id === state.certificateDocumentId,
  );
  assert.equal(rejectedRow.status, 'rejected');
  assert.match(rejectedRow.reviewNotes, /full page/);

  const locked = await api(`/api/documents/${state.idDocumentId}`, {
    method: 'DELETE',
    token: state.documentToken,
  });
  assert.equal(locked.status, 409);
  assert.equal(locked.body.error.code, 'document_locked');

  const replacement = await uploadDocument({
    token: state.documentToken,
    type: 'qualification_certificate',
    body: Buffer.concat([PNG_BYTES, Buffer.from('replacement')]),
    contentType: 'image/png',
    filename: 'degree-full-page.png',
  });
  assert.equal(replacement.status, 201);
  assert.equal(replacement.body.data.document.status, 'pending');
  assert.equal(replacement.body.data.document.reviewNotes, null);
  assert.equal(replacement.body.data.summary.status, 'pending');
  assert.equal(replacement.body.data.documents.length, 2, 'replacing a file keeps one row per type');
});

test('admin can publish courses and they appear in the public catalog', async () => {
  const created = await api('/api/admin/courses', {
    method: 'POST',
    token: state.adminToken,
    body: {
      title: 'Prompt Engineering & GenAI',
      category: 'Data',
      duration: '3 Months',
      instructor: 'T. Divya',
      withPlacements: 19999,
      withoutPlacements: 9999,
      summary: 'Hands-on generative AI program.',
      modules: ['LLM foundations', 'Prompt patterns'],
    },
  });
  assert.equal(created.status, 201);
  assert.equal(created.body.data.id, 'prompt-engineering-and-genai');
  assert.equal(created.body.data.withPlacements, 19999);
  state.newCourseId = created.body.data.id;

  const catalog = await api('/api/courses');
  assert.ok(catalog.body.data.some((course) => course.id === state.newCourseId));

  const archived = await api(`/api/admin/courses/${state.newCourseId}`, {
    method: 'DELETE',
    token: state.adminToken,
  });
  assert.equal(archived.status, 200);

  const afterArchive = await api('/api/courses');
  assert.ok(!afterArchive.body.data.some((course) => course.id === state.newCourseId));
});

test('admin course creation validates its input', async () => {
  const res = await api('/api/admin/courses', {
    method: 'POST',
    token: state.adminToken,
    body: { title: 'No fees given', category: 'Data', instructor: 'Someone' },
  });
  assert.equal(res.status, 422);
});

test('admin can broadcast announcements and triage enquiries', async () => {
  const announcement = await api('/api/admin/announcements', {
    method: 'POST',
    token: state.adminToken,
    body: { tag: 'Campus Alert', title: 'Lab maintenance on Sunday', body: 'Workstations unavailable 9am–1pm.' },
  });
  assert.equal(announcement.status, 201);

  const publicList = await api('/api/announcements');
  assert.ok(publicList.body.data.some((item) => item.title === 'Lab maintenance on Sunday'));

  const enquiry = await api(`/api/admin/enquiries/${state.enquiryId}`, {
    method: 'PATCH',
    token: state.adminToken,
    body: { status: 'contacted' },
  });
  assert.equal(enquiry.status, 200);
  assert.equal(enquiry.body.data.status, 'contacted');
});

test('admin-issued certificates are publicly verifiable and can be revoked', async () => {
  const issued = await api('/api/admin/certificates', {
    method: 'POST',
    token: state.adminToken,
    body: {
      studentName: 'Priyanka Sharma',
      courseId: 'data-analytics',
      grade: 'A+ (96%)',
      studentEmail: DEMO_ACCOUNTS.student.email,
    },
  });
  assert.equal(issued.status, 201);
  const id = issued.body.data.credentialId;
  assert.match(issued.body.data.serialNumber, /^CHARDHO-CERT-\d{4}-\d{6}$/);
  const serialValue = Number(issued.body.data.serialNumber.split('-').at(-1));
  const previousValue = Number(state.studentSerial.split('-').at(-1));
  assert.equal(serialValue, previousValue + 1, 'the register increments by one');

  const verified = await api(`/api/certificates/${id}`);
  assert.equal(verified.body.data.verified, true);
  assert.equal(verified.body.data.serialNumber, issued.body.data.serialNumber);

  const revoked = await api(`/api/admin/certificates/${id}/revoke`, {
    method: 'PATCH',
    token: state.adminToken,
  });
  assert.equal(revoked.status, 200);

  const afterRevoke = await api(`/api/certificates/${id}`);
  assert.equal(afterRevoke.body.data.verified, false);
  assert.equal(afterRevoke.body.data.status, 'revoked');
});

test('admin can list users without leaking password hashes', async () => {
  const res = await api('/api/admin/users', { token: state.adminToken });
  assert.equal(res.status, 200);
  assert.equal(res.body.meta.total, 3);
  assert.ok(res.body.data.every((user) => !('password_hash' in user)));
});

test('admins can create student and faculty accounts without leaking passwords', async () => {
  const forbidden = await api('/api/admin/users', {
    method: 'POST',
    token: state.facultyToken,
    body: {
      role: 'student',
      name: 'Naveen Reddy',
      email: 'naveen.reddy@chardho.com',
      password: 'Welcome2026!',
      rollNo: 'HDP-2026-141',
    },
  });
  assert.equal(forbidden.status, 403);

  const created = await api('/api/admin/users', {
    method: 'POST',
    token: state.adminToken,
    body: {
      role: 'student',
      name: 'Naveen Reddy',
      email: 'Naveen.Reddy@Chardho.com',
      phone: '+91 97000 00001',
      password: 'Welcome2026!',
      rollNo: 'hdp-2026-141',
      department: 'Data Analytics',
    },
  });
  assert.equal(created.status, 201, JSON.stringify(created.body));
  assert.equal(created.body.data.role, 'student');
  assert.equal(created.body.data.email, 'naveen.reddy@chardho.com');
  assert.equal(created.body.data.phone, '+919700000001');
  assert.equal(created.body.data.rollNo, 'HDP-2026-141');
  assert.ok(!('password_hash' in created.body.data));
  assert.ok(!JSON.stringify(created.body).includes('Welcome2026!'));
  state.createdStudentId = created.body.data.id;

  const byEmail = await login('student', 'naveen.reddy@chardho.com', 'Welcome2026!');
  assert.equal(byEmail.user.email, 'naveen.reddy@chardho.com');
  const byMobile = await login('student', '+91 97000 00001', 'Welcome2026!');
  assert.equal(byMobile.user.id, created.body.data.id);
  const byRoll = await login('student', 'HDP-2026-141', 'Welcome2026!');
  assert.equal(byRoll.user.id, created.body.data.id);

  const duplicateEmail = await api('/api/admin/users', {
    method: 'POST',
    token: state.adminToken,
    body: {
      role: 'student',
      name: 'Someone Else',
      email: 'naveen.reddy@chardho.com',
      password: 'Welcome2026!',
      rollNo: 'HDP-2026-142',
    },
  });
  assert.equal(duplicateEmail.status, 409);

  const duplicatePhone = await api('/api/admin/users', {
    method: 'POST',
    token: state.adminToken,
    body: {
      role: 'student',
      name: 'Someone Else',
      email: 'other.student@chardho.com',
      phone: '9700000001',
      password: 'Welcome2026!',
      rollNo: 'HDP-2026-143',
    },
  });
  assert.equal(duplicatePhone.status, 409);

  const duplicateRoll = await api('/api/admin/users', {
    method: 'POST',
    token: state.adminToken,
    body: {
      role: 'student',
      name: 'Someone Else',
      email: 'other.student@chardho.com',
      password: 'Welcome2026!',
      rollNo: 'HDP-2026-141',
    },
  });
  assert.equal(duplicateRoll.status, 409);

  const weakPassword = await api('/api/admin/users', {
    method: 'POST',
    token: state.adminToken,
    body: {
      role: 'student',
      name: 'Someone Else',
      email: 'other.student@chardho.com',
      password: 'short',
      rollNo: 'HDP-2026-144',
    },
  });
  assert.equal(weakPassword.status, 422);

  const badPhone = await api('/api/admin/users', {
    method: 'POST',
    token: state.adminToken,
    body: {
      role: 'student',
      name: 'Someone Else',
      email: 'other.student@chardho.com',
      phone: '12',
      password: 'Welcome2026!',
      rollNo: 'HDP-2026-145',
    },
  });
  assert.equal(badPhone.status, 422);

  const adminRole = await api('/api/admin/users', {
    method: 'POST',
    token: state.adminToken,
    body: {
      role: 'admin',
      name: 'Another Admin',
      email: 'another.admin@chardho.com',
      password: 'Welcome2026!',
    },
  });
  assert.equal(adminRole.status, 422);

  const faculty = await api('/api/admin/users', {
    method: 'POST',
    token: state.adminToken,
    body: {
      role: 'faculty',
      name: 'New Mentor',
      email: 'new.mentor@chardho.com',
      phone: '+91 97000 00002',
      password: 'Mentor2026!',
      department: 'Cyber Security',
    },
  });
  assert.equal(faculty.status, 201);
  const facultyLogin = await login('faculty', 'new.mentor@chardho.com', 'Mentor2026!');
  assert.equal(facultyLogin.user.role, 'faculty');
});

test('disabling a created account blocks sign-in and re-enabling restores it', async () => {
  const users = await api('/api/admin/users', { token: state.adminToken });
  const created = users.body.data.find((user) => user.id === state.createdStudentId);
  assert.ok(created);

  const disabled = await api(`/api/admin/users/${created.id}`, {
    method: 'PATCH',
    token: state.adminToken,
    body: { isActive: false },
  });
  assert.equal(disabled.status, 200);
  assert.equal(disabled.body.data.isActive, false);

  const blocked = await api('/api/auth/login', {
    method: 'POST',
    body: { role: 'student', identifier: 'naveen.reddy@chardho.com', password: 'Welcome2026!' },
  });
  assert.equal(blocked.status, 401);

  const enabled = await api(`/api/admin/users/${created.id}`, {
    method: 'PATCH',
    token: state.adminToken,
    body: { isActive: true },
  });
  assert.equal(enabled.status, 200);
  const restored = await login('student', 'naveen.reddy@chardho.com', 'Welcome2026!');
  assert.equal(restored.user.id, created.id);

  const admin = users.body.data.find((user) => user.role === 'admin');
  const selfDisable = await api(`/api/admin/users/${admin.id}`, {
    method: 'PATCH',
    token: state.adminToken,
    body: { isActive: false },
  });
  assert.equal(selfDisable.status, 400);
});

// --------------------------------------------------------------- Hardening
test('malformed JSON and oversized/unknown API routes return JSON errors', async () => {
  const response = await api('/api/enrollments', {
    method: 'POST',
    body: undefined,
    token: undefined,
  });
  assert.equal(response.status, 422); // empty body fails validation cleanly

  const unknown = await api('/api/nope');
  assert.equal(unknown.status, 404);
  assert.equal(unknown.body.error.code, 'not_found');

  const badJson = await fetch(`${baseUrl}/api/contact`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: '{not json}',
  });
  assert.equal(badJson.status, 400);
  const parsed = await badJson.json();
  assert.equal(parsed.error.code, 'invalid_json');
});

test('the React app and its assets are served by the API server', async () => {
  const home = await fetch(`${baseUrl}/`);
  assert.equal(home.status, 200);
  const html = await home.text();
  assert.match(html, /<div id="root"/);
  assert.match(html, /Chardho Aspire Institute/);
  assert.match(html, /src="\/assets\/[^"]+\.js"/, 'the Vite bundle is referenced');

  const scriptPath = html.match(/src="(\/assets\/[^"]+\.js)"/)[1];
  // The browser sends the session cookie with asset requests too; that must not
  // turn immutable bundles into no-store downloads.
  const script = await fetch(baseUrl + scriptPath, {
    headers: { cookie: 'chardho_session=probe' },
  });
  assert.equal(script.status, 200);
  assert.match(script.headers.get('content-type') || '', /javascript/);
  assert.match(script.headers.get('cache-control') || '', /immutable/, 'hashed bundles cache aggressively');

  const cssPath = html.match(/href="(\/assets\/[^"]+\.css)"/)[1];
  const stylesheet = await fetch(baseUrl + cssPath);
  assert.equal(stylesheet.status, 200);
  assert.match(stylesheet.headers.get('content-type') || '', /text\/css/);

  const image = await fetch(`${baseUrl}/logo.png`);
  assert.equal(image.status, 200);
  assert.match(image.headers.get('content-type') || '', /image\/png/);

  const icon = await fetch(`${baseUrl}/icon-192.png`);
  assert.equal(icon.status, 200);
  assert.match(icon.headers.get('content-type') || '', /image\/png/);

  const manifest = await fetch(`${baseUrl}/manifest.webmanifest`);
  assert.equal(manifest.status, 200);
  assert.match(manifest.headers.get('content-type') || '', /manifest\+json/);
  const manifestJson = await manifest.json();
  assert.equal(manifestJson.display, 'standalone');
  for (const shortcut of manifestJson.shortcuts) {
    assert.match(shortcut.url, /^\/(courses|guidance|verify|documents|timetable|portal\/student)$/);
  }

  // Client-side routes must return the shell, not a 404.
  for (const route of ['/courses', '/courses/fs-web', '/verify?credential=CHARDHO-FS-2026-8841', '/portal/student', '/portals', '/terms', '/fee-policy', '/privacy']) {
    const response = await fetch(baseUrl + route, { headers: { accept: 'text/html' } });
    assert.equal(response.status, 200, `${route} should serve the SPA shell`);
    assert.match(await response.text(), /<div id="root"/);
  }

  // API 404s stay JSON, never the SPA shell — but only after authentication.
  const anonymousMissing = await fetch(`${baseUrl}/api/definitely-not-a-route`);
  assert.equal(anonymousMissing.status, 401);
  const missing = await api('/api/definitely-not-a-route');
  assert.equal(missing.status, 404);
  assert.equal(missing.body.error.code, 'not_found');
});


test('tests never touch an exported production DATABASE_URL by accident', () => {
  assert.equal(config.dbEngine, process.env.TEST_DATABASE_URL ? 'postgres' : 'sqlite');
});

test('the PostgreSQL adapter translates the SQLite query dialect', () => {
  assert.equal(
    toPostgresSql('SELECT * FROM users WHERE id = ? AND role = ?'),
    'SELECT * FROM users WHERE id = $1 AND role = $2',
  );
  assert.equal(
    toPostgresSql("SELECT '?' AS literal, ? AS value"),
    "SELECT '?' AS literal, $1 AS value",
  );
  assert.equal(
    toPostgresSql('SELECT ? -- a literal ? in a comment\n, ?'),
    'SELECT $1 -- a literal ? in a comment\n, $2',
  );
  const search = toPostgresSql("SELECT * FROM courses WHERE title LIKE ?");
  assert.match(search, /ILIKE \$1/, 'SQLite LIKE is case-insensitive, so it maps to ILIKE');
  assert.doesNotMatch(toPostgresSql('ORDER BY name COLLATE NOCASE'), /COLLATE/i);
});
