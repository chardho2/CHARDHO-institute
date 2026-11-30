/**
 * End-to-end check that the static page, when served by the backend, upgrades
 * its demo handlers to real API calls (and that the fallback stays intact).
 *
 * Runs the real index1.html + js/chardho-api.js inside jsdom against a live
 * Express instance on an ephemeral port.
 */
import { after, before, test } from 'node:test';
import assert from 'node:assert/strict';
import { once } from 'node:events';
import { readFileSync } from 'node:fs';
import { JSDOM, VirtualConsole } from 'jsdom';
import { createApp } from '../server/app.js';
import { seedDatabase, DEMO_ACCOUNTS } from '../server/seed.js';
import { closeDatabase } from '../server/db.js';

let server;
let baseUrl;
let dom;
let window;
const state = {};

const html = readFileSync(new URL('../index1.html', import.meta.url), 'utf8');
const clientSource = readFileSync(new URL('../js/chardho-api.js', import.meta.url), 'utf8');

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function waitFor(predicate, { timeout = 6000, interval = 50, label = 'condition' } = {}) {
  const deadline = Date.now() + timeout;
  while (Date.now() < deadline) {
    const value = await predicate();
    if (value) return value;
    await sleep(interval);
  }
  throw new Error(`Timed out waiting for ${label}`);
}

async function json(path, options = {}) {
  const response = await fetch(baseUrl + path, {
    ...options,
    headers: {
      ...(options.body ? { 'content-type': 'application/json' } : {}),
      ...(options.token ? { authorization: `Bearer ${options.token}` } : {}),
      ...(options.headers || {}),
    },
  });
  return { status: response.status, body: await response.json().catch(() => null) };
}

function submit(selector) {
  const form = document.querySelector(selector);
  assert.ok(form, `form not found: ${selector}`);
  form.dispatchEvent(new window.Event('submit', { bubbles: true, cancelable: true }));
}

before(async () => {
  seedDatabase({ force: true });
  const app = createApp();
  server = app.listen(0, '127.0.0.1');
  await once(server, 'listening');
  baseUrl = `http://127.0.0.1:${server.address().port}`;

  // An admin-created course proves the page hydrates from the API rather than
  // rendering its hard-coded catalog.
  const admin = await json('/api/auth/login', {
    method: 'POST',
    body: JSON.stringify({
      role: 'admin',
      identifier: DEMO_ACCOUNTS.admin.email,
      password: DEMO_ACCOUNTS.admin.password,
      pin: '5152',
    }),
  });
  state.adminToken = admin.body.data.token;
  const created = await json('/api/admin/courses', {
    method: 'POST',
    token: state.adminToken,
    body: JSON.stringify({
      title: 'Quantum Computing Primer',
      category: 'Core CS',
      duration: '2 Months',
      instructor: 'T. Divya',
      withPlacements: 15000,
      withoutPlacements: 7500,
      summary: 'Live catalog hydration check.',
      modules: ['Qubits'],
    }),
  });
  assert.equal(created.status, 201);

  const virtualConsole = new VirtualConsole();
  virtualConsole.on('jsdomError', () => {
    /* CDN scripts (Tailwind, jsPDF) are intentionally not fetched in tests */
  });
  virtualConsole.on('error', () => {});

  dom = new JSDOM(html, {
    url: `${baseUrl}/`,
    runScripts: 'dangerously',
    pretendToBeVisual: true,
    virtualConsole,
  });
  window = dom.window;
  // jsdom keeps `document` on the window; expose it for the test helpers.
  globalThis.document = window.document;
  window.fetch = (input, init) => fetch(new URL(input, baseUrl), init);
  window.AbortController = globalThis.AbortController;
  window.AbortSignal = globalThis.AbortSignal;
  window.eval(clientSource);

  // Let the page boot, restore nothing, and hydrate the catalog.
  await waitFor(
    () => document.querySelector('#courses-grid')?.textContent.includes('Quantum Computing Primer'),
    { label: 'catalog hydration from the API' },
  );
});

after(() => {
  delete globalThis.document;
  dom?.window?.close();
  server?.close();
  closeDatabase();
});

test('page hydrates courses, faculty and announcements from the API', async () => {
  const grid = document.querySelector('#courses-grid');
  assert.ok(grid.children.length >= 13);
  assert.match(grid.textContent, /Quantum Computing Primer/);
  assert.match(document.querySelector('#faculty-grid').textContent, /T\. Divya/);
  assert.match(document.body.textContent, /Full-Stack & AI Morning Batches/);
});

test('contact form saves a counseling enquiry in the database', async () => {
  document.getElementById('contact-name').value = 'Sai Teja';
  document.getElementById('contact-phone').value = '+91 90000 12345';
  document.getElementById('contact-message').value = 'Please call me about the evening Full-Stack batch.';
  submit('form[onsubmit*="handleContactSubmit"]');

  const list = await waitFor(async () => {
    const res = await json('/api/admin/enquiries', { token: state.adminToken });
    const found = res.body.data.find((row) => row.name === 'Sai Teja');
    return found || null;
  }, { label: 'enquiry to be stored' });

  assert.equal(list.status, 'new');
  assert.match(list.message, /evening Full-Stack batch/);
  assert.equal(document.getElementById('contact-name').value, '');
});

test('public certificate verification uses the API', async () => {
  document.getElementById('verify-input').value = 'chardho-fs-2026-8841';
  window.verifyCredential();

  await waitFor(
    () => document.getElementById('verify-result').textContent.includes('Verified Authentic Credential'),
    { label: 'verified credential result' },
  );
  const text = document.getElementById('verify-result').textContent;
  assert.match(text, /Karthik Reddy/);
  assert.match(text, /Full-Stack Web Development/);

  document.getElementById('verify-input').value = 'CHARDHO-NOT-REAL-0001';
  window.verifyCredential();
  await waitFor(
    () => document.getElementById('verify-result').textContent.includes('No active certificate found'),
    { label: 'unknown credential message' },
  );
});

test('student login opens the dashboard with live enrollment data', async () => {
  document.getElementById('stu-email').value = DEMO_ACCOUNTS.student.email;
  document.getElementById('stu-pass').value = DEMO_ACCOUNTS.student.password;
  submit('form[onsubmit*="handleStudentLogin"]');

  await waitFor(
    () => !document.getElementById('student-dashboard-box').classList.contains('hidden'),
    { label: 'student dashboard' },
  );
  await waitFor(
    () => document.getElementById('student-enrolled-card').textContent.includes('Full-Stack'),
    { label: 'enrollment card hydration' },
  );

  assert.match(document.getElementById('stu-welcome-name').textContent, /Karthik Reddy/);
  assert.equal(window.ChardhoAPI.currentUser().role, 'student');
  assert.ok(window.ChardhoAPI.token());
});

test('enrollment form records a real enrollment with the server-side fee', async () => {
  document.getElementById('enroll-name').value = 'Ravi Teja';
  document.getElementById('enroll-phone').value = '+91 90123 45678';
  const form = document.querySelector('form[onsubmit*="submitEnrollment"]');
  const fakeEvent = { preventDefault() {}, target: form };
  window.submitEnrollment(fakeEvent);

  const rows = await waitFor(async () => {
    const res = await json('/api/admin/enrollments?q=Ravi', { token: state.adminToken });
    return res.body.data.length ? res.body.data : null;
  }, { label: 'enrollment to be stored' });

  const row = rows.find((entry) => entry.studentName === 'Ravi Teja');
  assert.ok(row);
  assert.equal(row.courseId, 'fs-web');
  assert.equal(row.amount, 29999);
  assert.equal(row.status, 'pending');
  assert.match(row.reference, /^CHARDHO-ENR-/);
});

test('admin can sign in and publish a course from the dashboard', async () => {
  // Sign the student out first through the UI.
  window.logoutPortal('student');
  await waitFor(() => !window.ChardhoAPI.token(), { label: 'student sign-out' });

  document.getElementById('adm-email').value = DEMO_ACCOUNTS.admin.email;
  document.getElementById('adm-pass').value = DEMO_ACCOUNTS.admin.password;
  document.getElementById('adm-pin').value = '5152';
  submit('form[onsubmit*="handleAdminLogin"]');

  await waitFor(
    () => !document.getElementById('admin-dashboard-box').classList.contains('hidden'),
    { label: 'admin dashboard' },
  );
  await waitFor(
    () => document.getElementById('admin-kpis').textContent.includes('Active Programs'),
    { label: 'live admin KPIs' },
  );

  document.getElementById('new-c-title').value = 'Data Engineering with Spark';
  document.getElementById('new-c-cat').value = 'Data';
  document.getElementById('new-c-with').value = '21999';
  document.getElementById('new-c-without').value = '8999';
  document.getElementById('new-c-dur').value = '5 Months';
  document.getElementById('new-c-inst').value = 'Y. Ashok';
  document.getElementById('new-c-img').value = 'logo.png';
  submit('form[onsubmit*="handleAdminAddCourse"]');

  await waitFor(
    () => document.querySelector('#courses-grid')?.textContent.includes('Data Engineering with Spark'),
    { label: 'new course in the public catalog' },
  );

  const catalog = await json('/api/courses');
  const course = catalog.body.data.find((item) => item.title === 'Data Engineering with Spark');
  assert.equal(course.withPlacements, 21999);

  document.getElementById('ann-title').value = 'Holiday notice';
  document.getElementById('ann-body').value = 'Campus closed on Friday for maintenance.';
  submit('form[onsubmit*="handleAdminAnnouncement"]');

  await waitFor(
    () => document.querySelector('#home-announcements')?.textContent.includes('Holiday notice'),
    { label: 'announcement on the home noticeboard' },
  );
});

test('faculty can sign in and publish a study note from the portal', async () => {
  window.logoutPortal('admin');
  await waitFor(() => !window.ChardhoAPI.token(), { label: 'admin sign-out' });

  document.getElementById('fac-email').value = DEMO_ACCOUNTS.faculty.email;
  document.getElementById('fac-pass').value = DEMO_ACCOUNTS.faculty.password;
  document.getElementById('fac-dept').value = 'Full-Stack & Mobile Engineering';
  submit('form[onsubmit*="handleFacultyLogin"]');

  await waitFor(
    () => !document.getElementById('faculty-dashboard-box').classList.contains('hidden'),
    { label: 'faculty dashboard' },
  );

  document.getElementById('fac-note-title').value = 'Week 10 - System Design Mock';
  window.publishFacultyNote();

  const notes = await waitFor(async () => {
    const payload = await window.ChardhoAPI.get('/api/faculty/notes');
    return payload.data.some((note) => note.title === 'Week 10 - System Design Mock') ? payload.data : null;
  }, { label: 'faculty note to be stored' });

  assert.ok(notes.length >= 1);
  assert.equal(document.getElementById('fac-note-title').value, '');
});

test('?page= deep links open the requested portal on load', async () => {
  const deepDom = new JSDOM(html, {
    url: `${baseUrl}/?page=verify`,
    runScripts: 'dangerously',
    pretendToBeVisual: true,
    virtualConsole: new VirtualConsole(),
  });
  const deepWindow = deepDom.window;
  deepWindow.fetch = (input, init) => fetch(new URL(input, baseUrl), init);
  deepWindow.AbortController = globalThis.AbortController;
  deepWindow.AbortSignal = globalThis.AbortSignal;
  deepWindow.eval(clientSource);

  try {
    await waitFor(
      () => !deepWindow.document.getElementById('page-verify').classList.contains('hidden'),
      { label: 'deep-linked verify page' },
    );
    assert.ok(deepWindow.document.getElementById('page-home').classList.contains('hidden'));
  } finally {
    deepWindow.close();
  }
});

test('the client falls back to the inline demo when the API is unreachable', () => {
  const fresh = new JSDOM(html.replace('js/chardho-api.js', 'js/missing-client.js'), {
    url: 'https://static.example.com/',
    runScripts: 'dangerously',
    virtualConsole: new VirtualConsole(),
  });
  try {
    assert.equal(typeof fresh.window.handleContactSubmit, 'function');
    assert.equal(typeof fresh.window.submitEnrollment, 'function');
    // Original handlers remain in place without the API client.
    assert.match(String(fresh.window.handleContactSubmit), /showToast/);
  } finally {
    fresh.window.close();
  }
});
