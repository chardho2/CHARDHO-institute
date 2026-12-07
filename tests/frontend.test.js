/**
 * React frontend checks: build configuration, routing, API wiring, accessibility,
 * cross-device readiness and PWA assets. These run against the source tree, so
 * they do not need a prior `npm run build`.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const read = (path) => readFileSync(new URL(`../${path}`, import.meta.url), 'utf8');
const has = (path) => existsSync(new URL(`../${path}`, import.meta.url));
const pkg = JSON.parse(read('package.json'));
const manifest = JSON.parse(read('manifest.webmanifest'));
const shell = read('web/index.html');
const css = read('web/src/index.css');
const app = read('web/src/App.jsx');
const api = read('web/src/lib/api.js');

const pages = {
  Home: read('web/src/pages/HomePage.jsx'),
  Courses: read('web/src/pages/CoursesPage.jsx'),
  CourseDetail: read('web/src/pages/CourseDetailPage.jsx'),
  Faculty: read('web/src/pages/FacultyPage.jsx'),
  Guidance: read('web/src/pages/GuidancePage.jsx'),
  Verify: read('web/src/pages/VerifyPage.jsx'),
  Documents: read('web/src/pages/DocumentsPage.jsx'),
  Timetable: read('web/src/pages/TimetablePage.jsx'),
  Contact: read('web/src/pages/ContactPage.jsx'),
  Legal: read('web/src/pages/LegalPage.jsx'),
  Login: read('web/src/pages/LoginPage.jsx'),
  Student: read('web/src/pages/portals/StudentPortal.jsx'),
  FacultyPortal: read('web/src/pages/portals/FacultyPortal.jsx'),
  Admin: read('web/src/pages/portals/AdminPortal.jsx'),
};

function pngSize(path) {
  const buffer = readFileSync(new URL(`../${path}`, import.meta.url));
  assert.equal(buffer.slice(1, 4).toString('ascii'), 'PNG', `${path} should be a PNG`);
  return { width: buffer.readUInt32BE(16), height: buffer.readUInt32BE(20) };
}

test('the frontend is a real React + Vite + Tailwind application', () => {
  assert.ok(pkg.dependencies.react, 'react is a runtime dependency');
  assert.ok(pkg.dependencies['react-dom'], 'react-dom is a runtime dependency');
  assert.ok(pkg.dependencies['react-router-dom'], 'react-router-dom is a runtime dependency');
  assert.ok(pkg.devDependencies.vite, 'vite is the build tool');
  assert.ok(pkg.devDependencies.tailwindcss, 'tailwindcss powers the design system');
  assert.ok(pkg.devDependencies['@vitejs/plugin-react'], 'the React plugin is configured');
  assert.match(pkg.scripts.build, /vite build/);
  assert.match(pkg.scripts.start, /server\/index\.js/);
  assert.match(pkg.scripts.prestart, /build/, 'serving the site always builds the bundle');

  const vite = read('web/vite.config.js');
  assert.match(vite, /react\(\)/);
  assert.match(vite, /tailwindcss\(\)/);
  assert.match(vite, /outDir:\s*'site'/, 'build output stays inside web/ and out of snapshot exclusions');
  assert.match(vite, /'\/api':\s*'http:\/\/localhost:3000'/, 'dev server proxies the API');
  assert.match(vite, /host:\s*'0\.0\.0\.0'/, 'preview hosts can reach the dev server');
});

test('the document shell carries metadata, fonts and the React mount point', () => {
  assert.match(shell, /<html lang="en"/);
  const viewport = shell.match(/<meta name="viewport" content="([^"]+)"/);
  assert.ok(viewport, 'viewport meta is required');
  assert.match(viewport[1], /width=device-width/);
  assert.match(viewport[1], /initial-scale=1/);
  assert.match(viewport[1], /viewport-fit=cover/);
  assert.match(shell, /name="description"/);
  assert.match(shell, /rel="manifest"/);
  assert.match(shell, /apple-touch-icon/);
  assert.match(css, /@fontsource-variable\/sora\/wght\.css/, 'display font is bundled');
  assert.match(css, /Sora Variable/, 'display font family is applied');
  assert.doesNotMatch(shell, /fonts\.googleapis\.com/, 'fonts are self-hosted, not fetched from Google');
  assert.match(shell, /<div id="root"/);
  assert.match(shell, /src="\/src\/main\.jsx"/);
  assert.match(shell, /localStorage\.getItem\('chardho\.theme'\)/, 'theme is applied before first paint');
});

test('the design system is Tailwind v4 with tokens, dark mode and safe areas', () => {
  assert.match(css, /@import "tailwindcss"/);
  assert.match(css, /@custom-variant dark/);
  assert.match(css, /--color-brand-600/);
  assert.match(css, /--color-accent-500/);
  assert.match(css, /--color-gold-500/);
  assert.match(css, /safe-area-inset-top/);
  assert.match(css, /safe-area-inset-bottom/);
  assert.match(css, /@media \(max-width: 767px\)[\s\S]*font-size: 16px/, 'iOS must not zoom focused inputs');
  assert.match(css, /prefers-reduced-motion/);
  assert.match(css, /@keyframes fade-up/);
  assert.match(css, /\.skeleton/);
  assert.match(css, /\.gradient-text/);
});

test('every public page and portal has a React route', () => {
  assert.match(app, /<Route index element=\{<HomePage \/>\}/);
  for (const path of [
    'courses',
    'courses/:courseId',
    'guidance',
    'terms',
    'fee-policy',
    'privacy',
    'faculty',
    'verify',
    'documents',
    'timetable',
    'contact',
    'portals',
    'portal/student',
    'portal/faculty',
    'portal/admin',
  ]) {
    assert.ok(app.includes(`path="${path}"`), `missing route: ${path}`);
  }
  assert.match(app, /path="\*" element=\{<NotFoundPage \/>\}/);
  assert.match(read('web/src/main.jsx'), /BrowserRouter/, 'clean URLs are used for deep links');
});

test('the API client stores Bearer tokens and handles failures', () => {
  assert.match(api, /fetch\(/);
  assert.match(api, /sessionStorage/);
  assert.match(api, /authorization = `Bearer \$\{token\}`/);
  assert.match(api, /clearToken\(\)/);
  assert.match(api, /AbortController/, 'requests time out instead of hanging');
  assert.match(api, /network_error/);
  assert.match(api, /class ApiError/);
  assert.match(api, /let memoryToken/, 'tokens survive when sessionStorage is blocked');
  assert.match(api, /getToken\(\) === token/, 'stale 401s do not clear a newer session');
  assert.match(api, /x-chardho-client/, 'API calls report the client build for diagnosis');
  assert.match(api, /WINDOW_TOKEN_PREFIX/, 'a reload of a storage-blocked preview restores the session');
  assert.match(api, /x-chardho-token/, 'the token survives proxies that strip Authorization');
  assert.match(api, /export function setToken/);
  assert.match(read('web/src/context/AuthProvider.jsx'), /saveToken/, 'login uses the shared token store');
  assert.match(read('web/src/lib/documents.js'), /memoryDocumentToken/);
});

test('pages talk to the real backend endpoints', () => {
  assert.match(pages.Courses, /\/api\/courses/);
  assert.match(pages.CourseDetail, /downloadSyllabus/);
  assert.match(pages.Verify, /\/api\/certificates\//);
  assert.match(pages.Contact, /\/api\/contact/);
  assert.match(read('web/src/components/EnrollModal.jsx'), /\/api\/enrollments/);
  assert.match(pages.Student, /\/api\/student\/dashboard/);
  assert.match(pages.Student, /\/api\/student\/certificates/);
  assert.match(pages.FacultyPortal, /\/api\/faculty\/notes/);
  assert.match(pages.Admin, /\/api\/admin\/summary/);
  assert.match(pages.Admin, /\/api\/admin\/enrollments/);
  assert.match(pages.Admin, /\/api\/admin\/database/);
  assert.match(pages.Admin, /\/api\/admin\/guidance/);
  assert.match(pages.Admin, /\/api\/admin\/documents/);
  assert.match(pages.Documents, /documentsApi\.upload/);
  assert.match(pages.Timetable, /\/api\/timetable/);
  assert.match(pages.FacultyPortal, /\/api\/faculty\/timetable/);
  assert.match(pages.Admin, /\/api\/admin\/timetable/);
  assert.ok(read('web/src/lib/documents.js').includes('/api/documents'), 'document client targets the API');
  assert.match(pages.Guidance, /\/api\/guidance\/recommend/);
  assert.match(pages.Guidance, /\/api\/guidance\/leads/);
  assert.match(read('web/src/components/GuidanceAssistant.jsx'), /\/api\/guidance\/ask/);
  assert.match(read('web/src/components/EnrollModal.jsx'), /acceptTerms/);
  assert.match(pages.Contact, /consent: accepted/);
  assert.match(pages.Guidance, /consent: accepted/);
});

test('applicants upload ID and qualification files and staff track verification', () => {
  const page = pages.Documents;
  const modal = read('web/src/components/EnrollModal.jsx');
  const client = read('web/src/lib/documents.js');
  const footer = read('web/src/components/Footer.jsx');
  const student = pages.Student;
  const admin = pages.Admin;

  assert.ok(app.includes('path="documents"'));
  assert.ok(page.includes('Qualification & document verification'));
  const documentTypes = read('server/lib/documents.js');
  assert.ok(documentTypes.includes('Government photo ID'));
  assert.ok(documentTypes.includes('Highest qualification certificate'));
  assert.ok(page.includes('documentsApi.upload(activeToken, type, file)'));
  assert.ok(page.includes('reviewNotes'));
  assert.ok(page.includes('storeDocumentToken'));
  assert.ok(page.includes('sessionStorage') === false, 'token storage is isolated in the client helper');

  assert.ok(modal.includes('qualificationLevel'));
  assert.ok(modal.includes('qualificationInstitution'));
  assert.ok(modal.includes('qualificationYear'));
  assert.ok(modal.includes('Upload ID &amp; certificate'));
  assert.ok(modal.includes('storeDocumentToken'));

  assert.ok(client.includes('chardho.docToken'));
  assert.ok(client.includes("'x-document-type'"));
  assert.ok(client.includes("'x-file-name'"));
  assert.ok(client.includes('/session'));
  assert.ok(client.includes('/file'));

  assert.ok(student.includes('to="/documents"'));
  assert.ok(footer.includes('to="/documents"'));

  assert.ok(admin.includes('/api/admin/documents?limit=100'));
  assert.ok(admin.includes('Admission document review'));
  assert.ok(admin.includes('Confirm rejection'));
  assert.ok(admin.includes('Reason for rejection'));
  assert.ok(admin.includes('qualification?.level'));
  assert.ok(admin.includes('Review documents'));
});

test('the admin portal provisions student and faculty accounts', () => {
  const admin = pages.Admin;
  assert.match(admin, /api\.post\('\/api\/admin\/users'/);
  assert.match(admin, /Create a campus account/);
  assert.match(admin, /Generate/);
  assert.match(admin, /isActive/);
  assert.match(admin, /Accounts/);
});

test('weekly class timings are published publicly and inside every portal', () => {
  const week = read('web/src/components/TimetableWeek.jsx');
  const model = read('web/src/lib/timetable.js');
  const header = read('web/src/components/Header.jsx');
  const footer = read('web/src/components/Footer.jsx');

  assert.ok(app.includes('path="timetable"'), 'the public timetable has a route');
  assert.match(pages.Timetable, /BATCHES/);
  assert.match(pages.Timetable, /Search programs/);
  assert.match(pages.Timetable, /TimetableWeek/);
  assert.match(pages.CourseDetail, /Class timings/);
  assert.match(pages.CourseDetail, /TimetableWeek/);
  assert.match(pages.Student, /id: 'timetable'/);
  assert.match(pages.Student, /Compact|TimetableWeek/);
  assert.match(pages.FacultyPortal, /id: 'timetable'/);
  assert.match(pages.FacultyPortal, /My teaching timetable/);
  assert.match(pages.Admin, /id: 'timetable'/);
  assert.match(pages.Admin, /Add a weekly class/);
  assert.match(pages.Admin, /Publish immediately/);
  assert.match(pages.Admin, /type="time"/);
  assert.match(header, /to: '\/timetable'/);
  assert.ok(footer.includes('to="/timetable"'));
  assert.match(read('web/src/pages/HomePage.jsx'), /to="\/timetable"/);

  assert.match(model, /export const DAYS/);
  assert.match(model, /export const BATCHES = \['Morning', 'Evening', 'Weekend'\]/);
  assert.match(model, /export function formatTime/);
  assert.match(model, /export function groupSessionsByBatch/);
  assert.match(week, /groupSessionsByBatch/);
  assert.match(week, /Morning' batch|Morning\} batch|batch\} batch/);
  assert.match(week, /session\.dayOfWeek/);
  assert.match(week, /session\.room/);
  assert.match(week, /formatTime/);
});

test('certificate PDFs carry serial numbers and printable verification QR codes', () => {
  const pdf = read('web/src/lib/pdf.js');
  const apiClient = read('web/src/lib/api.js');
  const serials = read('server/lib/certificates.js');
  const publicRoutes = read('server/routes/public.js');

  assert.match(pdf, /Serial No:/);
  assert.match(pdf, /certificateQrDataUrl/);
  assert.match(pdf, /\/qr\?format=png/);
  assert.match(pdf, /SCAN TO VERIFY/);
  assert.match(pdf, /addImage\(qrImage/);
  assert.match(apiClient, /export const API_BASE/);

  assert.match(serials, /CHARDHO-CERT/);
  assert.match(serials, /nextCertificateSerial/);
  assert.match(serials, /backfillCertificateSerials/);
  assert.match(serials, /verify\?\$\{param\}=/);
  assert.match(publicRoutes, /QRCode\.toBuffer/);
  assert.match(publicRoutes, /QRCode\.toString/);
  assert.match(publicRoutes, /serial_no = \?/);

  assert.match(pages.Verify, /Serial number/);
  assert.match(pages.Verify, /qrCodePath/);
  assert.match(pages.Verify, /Credential ID or serial number/);
  assert.match(pages.Admin, /downloadCertificatePdf/);
  assert.match(pages.Admin, /serialNumber/);
  assert.match(pages.Admin, /qrCodePath/);
  assert.match(pages.Student, /serialNumber/);
  assert.match(pages.Student, /qrCodePath/);
  assert.match(pages.Student, /Verification QR for serial/);
  assert.match(pages.Student, /Verify QR/);
});

test('the whole website is behind a campus login gate', () => {
  const gate = read('web/src/components/AccessGate.jsx');
  const login = pages.Login;
  const header = read('web/src/components/Header.jsx');
  const serverApp = read('server/app.js');

  assert.match(app, /<AccessGate>/, 'every route is wrapped in the access gate');
  assert.match(app, /<\/AccessGate>/);
  assert.match(gate, /useAuth\(\)/);
  assert.match(gate, /!ready/);
  assert.match(gate, /!user/);
  assert.match(gate, /<LoginPage \/>/, 'unauthenticated visitors see only the login screen');
  assert.match(gate, /Checking your campus session/);

  assert.match(login, /Sign in to open the website/);
  assert.match(login, /id: 'student'/);
  assert.match(login, /id: 'faculty'/);
  assert.match(login, /id: 'admin'/);
  assert.match(login, /Campus PIN/);
  assert.match(login, /Email, mobile or roll number/);
  assert.match(login, /loginWithOtp/);
  assert.match(login, /destinationFor/);
  assert.match(login, /no public sign-up/i);
  assert.match(login, /admissions@chardho\.com/);
  assert.match(login, /useLocation\(\)/, 'deep links return after sign-in');

  assert.match(header, /aria-label="Sign out"/);
  assert.match(header, /handleLogout/);

  assert.match(serverApp, /app\.use\('\/api\/auth', authRoutes\)/);
  assert.match(serverApp, /app\.use\('\/api\/documents', documentRoutes\)/);
  assert.match(serverApp, /app\.use\('\/api', \(req, res, next\) =>/);
  assert.match(serverApp, /return authenticate\(req, res, next\)/);
  assert.match(serverApp, /certificates\\\/\[\^\/\]\+\\\/qr/);
  assert.match(serverApp, /app\.get\('\/api\/health'/);
});

test('the login stage has a decorative, reduced-motion-safe tech backdrop', () => {
  const backdrop = read('web/src/components/LoginBackdrop.jsx');
  const reducedMotion = css.slice(css.indexOf('@media (prefers-reduced-motion: reduce)'));

  assert.match(pages.Login, /<LoginBackdrop \/>/);
  assert.match(backdrop, /aria-hidden="true"/);
  assert.match(backdrop, /pointer-events-none/, 'the animation never eats clicks');
  assert.match(backdrop, /login-tech-matrix/);
  assert.match(backdrop, /login-tech-floor/);
  assert.match(backdrop, /login-tech-rings/);
  assert.match(backdrop, /login-tech-code-rail/);
  assert.match(backdrop, /login-tech-particle/);
  assert.match(backdrop, /Array\.from\(\{ length: 26 \}/);
  assert.doesNotMatch(backdrop, /<canvas|requestAnimationFrame|<img|https?:\/\//, 'CSS only, with no canvas or network assets');

  assert.match(css, /@keyframes login-aurora-drift/);
  assert.match(css, /@keyframes login-floor-scroll/);
  assert.match(css, /@keyframes login-code-rise/);
  assert.match(css, /animation: perspective|transform: perspective/);
  assert.match(reducedMotion, /\.login-tech-particle/);
  assert.match(reducedMotion, /animation: none !important/);
});

test('Google and OTP sign-in are available for campus accounts', () => {
  const login = pages.Login;
  const google = read('web/src/components/GoogleSignIn.jsx');
  const authProvider = read('web/src/context/AuthProvider.jsx');
  const portalLogin = read('web/src/components/PortalLogin.jsx');
  const authRoutes = read('server/routes/auth.js');
  const googleLib = read('server/lib/google.js');
  const serverApp = read('server/app.js');
  const env = read('.env.example');

  assert.match(login, /<GoogleSignIn onCredential=\{handleGoogle\} \/>/);
  assert.match(login, /role !== 'admin' && <GoogleSignIn/);
  assert.match(login, /loginWithGoogle/);
  assert.match(login, /requestOtp\(\{ identifier: identifier\.trim\(\), role \}\)/);
  assert.match(login, /role,\s*pin: pin\.trim\(\),/);
  assert.match(login, /site-otp-pin/);
  assert.match(login, /OTP login/);
  assert.doesNotMatch(login, /role === 'student' && \(\s*<div[^>]*aria-label="Sign-in method"/);
  assert.match(portalLogin, /requestOtp\(\{ identifier: identifier\.trim\(\), role \}\)/);
  assert.match(portalLogin, /pin: pin\.trim\(\),/);
  assert.match(portalLogin, /login-otp-pin/);
  assert.match(read('web/src/pages/portals/FacultyPortal.jsx'), /allowOtp/);
  assert.match(read('web/src/pages/portals/AdminPortal.jsx'), /allowOtp/);

  assert.match(google, /\/api\/auth\/google\/config/);
  assert.match(google, /https:\/\/accounts\.google\.com\/gsi\/client/);
  assert.match(google, /google\.accounts\.id\.initialize/);
  assert.match(google, /google\.accounts\.id\.renderButton/);
  assert.match(google, /client_id: config\.clientId/);
  assert.match(google, /onCredential\(response\.credential\)/);
  assert.doesNotMatch(google, /client_secret|clientSecret/i);

  assert.match(authProvider, /loginWithGoogle/);
  assert.match(authProvider, /\/api\/auth\/google/);
  assert.match(authProvider, /role = 'student'/);

  assert.match(authRoutes, /router\.get\('\/google\/config'/);
  assert.match(authRoutes, /router\.post\('\/google'/);
  assert.match(authRoutes, /verifyGoogleIdToken/);
  assert.match(authRoutes, /google_admin_requires_pin/);
  assert.match(authRoutes, /account_not_provisioned/);
  assert.match(authRoutes, /role: z\.enum\(\['student', 'faculty', 'admin'\]\)\.default\('student'\)/);

  assert.match(googleLib, /oauth2\.googleapis\.com\/tokeninfo/);
  assert.match(googleLib, /profile\.aud !== clientId/);
  assert.match(googleLib, /email_verified/);
  assert.match(googleLib, /profile\.iss/);
  assert.match(googleLib, /AbortController/);

  assert.match(serverApp, /https:\/\/accounts\.google\.com/);
  assert.match(serverApp, /frameSrc: \["'self'", 'https:\/\/accounts\.google\.com'\]/);
  assert.match(env, /GOOGLE_CLIENT_ID/);
});

test('attendance is wired through student, faculty and admin portals', () => {
  const register = read('web/src/components/AttendanceRegister.jsx');
  const student = pages.Student;
  const faculty = pages.FacultyPortal;
  const admin = pages.Admin;
  const attendanceLib = read('server/lib/attendance.js');
  const facultyRoutes = read('server/routes/faculty.js');
  const studentRoutes = read('server/routes/student.js');
  const adminRoutes = read('server/routes/admin.js');
  const schema = read('server/schema.sql');
  const seed = read('server/seed.js');

  assert.match(student, /useApi\('\/api\/student\/attendance'\)/);
  assert.match(student, /tab === 'attendance'/);
  assert.match(student, /Overall attendance/);
  assert.match(student, /75% requirement/);
  assert.match(student, /Recent roll calls/);
  assert.match(student, /attendanceSummary\.percentage/);

  assert.match(faculty, /<AttendanceRegister/);
  assert.match(faculty, /basePath="\/api\/faculty"/);
  assert.match(faculty, /id: 'attendance'/);
  assert.match(admin, /basePath="\/api\/admin"/);
  assert.match(admin, /showCourseFilter/);
  assert.match(admin, /attendanceRecords/);
  assert.match(admin, /attendanceRate/);

  assert.match(register, /campusToday/);
  assert.match(register, /Asia\/Kolkata/);
  assert.match(register, /max=\{today\}/);
  assert.match(register, /All present/);
  assert.match(register, /All absent/);
  assert.match(register, /Save roll call/);
  assert.match(register, /aria-pressed=\{active\}/);
  assert.match(register, /statusFor\(session, entry\)/);
  assert.match(register, /api\.post\(`\$\{basePath\}\/attendance`/);

  assert.match(attendanceLib, /present.*absent.*late.*excused/s);
  assert.match(attendanceLib, /ON CONFLICT \(class_session_id, enrollment_id, attendance_date\)/);
  assert.match(attendanceLib, /Attendance cannot be marked for a future date/);
  assert.match(attendanceLib, /You can only mark attendance for classes you teach/);
  assert.match(attendanceLib, /attended \/ row\.total/);
  assert.match(attendanceLib, /lowAttendance/);

  assert.match(facultyRoutes, /router\.get\('\/attendance'/);
  assert.match(facultyRoutes, /router\.post\('\/attendance'/);
  assert.match(facultyRoutes, /instructor: req\.user\.name/);
  assert.match(studentRoutes, /router\.get\('\/attendance'/);
  assert.match(studentRoutes, /recordsForStudent\(req\.user\.id\)/);
  assert.match(adminRoutes, /router\.get\('\/attendance'/);
  assert.match(adminRoutes, /router\.get\('\/attendance\/summary'/);
  assert.match(adminRoutes, /router\.post\('\/attendance'/);

  assert.match(schema, /CREATE TABLE IF NOT EXISTS attendance/);
  assert.match(schema, /UNIQUE \(class_session_id, enrollment_id, attendance_date\)/);
  assert.match(seed, /function seedAttendance\(\)/);
  assert.match(seed, /seedAttendance\(\)/);
});

test('accessibility and touch ergonomics are built in', () => {
  const layout = read('web/src/components/Layout.jsx');
  const ui = read('web/src/components/ui.jsx');
  const toasts = read('web/src/context/ToastProvider.jsx');
  const header = read('web/src/components/Header.jsx');

  assert.match(layout, /Skip to content/);
  assert.match(layout, /href="#main"/);
  assert.match(ui, /role="dialog"/);
  assert.match(ui, /aria-modal="true"/);
  assert.match(ui, /event\.key === 'Escape'/);
  assert.match(ui, /event\.key === 'Tab'/, 'modals trap keyboard focus');
  assert.match(toasts, /aria-live="polite"/);
  assert.match(header, /aria-expanded=\{mobileOpen\}/);
  assert.match(header, /aria-label=\{theme === 'dark'/, 'the theme toggle is labelled');
  assert.match(header, /href="tel:\+919492620142"/, 'phones are tappable');
  assert.match(header, /min-h-11/, 'mobile nav targets are at least 44px');

  const allSource = Object.values(pages).join('\n')
    + header
    + ui
    + read('web/src/components/PortalLogin.jsx')
    + read('web/src/components/EnrollModal.jsx');
  assert.match(allSource, /inputMode="tel"/);
  assert.match(allSource, /autoComplete="one-time-code"/);
});

test('course guidance is an automated, site-wide feature', () => {
  const assistant = read('web/src/components/GuidanceAssistant.jsx');
  const layout = read('web/src/components/Layout.jsx');
  const home = read('web/src/pages/HomePage.jsx');
  const header = read('web/src/components/Header.jsx');
  assert.match(layout, /<GuidanceAssistant \/>/, 'the assistant must be mounted on every page');
  assert.match(header, /to: '\/guidance'/, 'guidance is linked in the primary nav');
  assert.match(home, /to="\/guidance"/);
  assert.match(home, /guidance\?interest=/);
  assert.match(assistant, /chardho:open-assistant/);
  assert.match(assistant, /role="dialog"/);
  assert.match(assistant, /aria-live="polite"/);
  assert.match(assistant, /Which course is best now\?/);
  assert.match(pages.Guidance, /interest.*background.*maths.*goal.*budget/s);
  assert.match(pages.Guidance, /Best fit for you/);
  assert.match(pages.Guidance, /Send my plan to admissions/);
  assert.match(pages.Guidance, /useSearchParams/, 'interest deep links from the home page must preselect');
  assert.match(read('web/src/components/Layout.jsx'), /'\/guidance'/);
});

test('terms, fee policy and privacy pages are published with enforced consent', () => {
  const footer = read('web/src/components/Footer.jsx');
  const consent = read('web/src/components/PolicyConsent.jsx');
  const serverPolicies = read('server/lib/policies.js');
  const clientPolicies = read('web/src/lib/policies.js');

  assert.match(app, /<LegalPage slug="terms" \/>/);
  assert.match(app, /<LegalPage slug="fee-policy" \/>/);
  assert.match(app, /<LegalPage slug="privacy" \/>/);
  assert.match(pages.Legal, /Terms & Conditions/);
  assert.match(pages.Legal, /Fee & Refund Policy/);
  assert.match(pages.Legal, /Privacy & Security/);
  assert.match(pages.Legal, /With Placements/);
  assert.match(pages.Legal, /₹29,999/);
  assert.match(pages.Legal, /Refund of fees paid/);
  assert.match(pages.Legal, /bcrypt/);
  assert.match(pages.Legal, /rate limits|Rate limits/i);
  assert.match(pages.Legal, /POLICY_VERSION/);
  assert.match(pages.Legal, /role="alert"|aria-label="On this page"/);

  for (const href of ['/terms', '/fee-policy', '/privacy']) {
    assert.ok(footer.includes(`to="${href}"`), `footer must link ${href}`);
  }

  assert.match(consent, /type="checkbox"/);
  assert.match(consent, /required/);
  assert.match(consent, /Terms &amp; Conditions/);
  assert.match(read('web/src/components/EnrollModal.jsx'), /<PolicyConsent/);
  assert.match(pages.Contact, /<PolicyConsent/);
  assert.match(pages.Guidance, /<PolicyConsent/);
  assert.match(read('web/src/pages/portals/AdminPortal.jsx'), /termsAcceptedAt/);
  assert.match(read('web/src/pages/portals/AdminPortal.jsx'), /consentAt/);

  const serverVersion = serverPolicies.match(/POLICY_VERSION = '([^']+)'/)[1];
  const clientVersion = clientPolicies.match(/POLICY_VERSION = '([^']+)'/)[1];
  assert.equal(clientVersion, serverVersion, 'client and server policy versions must stay in step');
  assert.ok(serverPolicies.includes('/terms'));
  assert.ok(serverPolicies.includes('/fee-policy'));
  assert.ok(serverPolicies.includes('/privacy'));
});

test('the installable PWA points at correct icons and React routes', () => {
  assert.equal(manifest.display, 'standalone');
  assert.equal(manifest.start_url, '/');
  assert.equal(manifest.lang, 'en-IN');
  assert.ok(Array.isArray(manifest.icons) && manifest.icons.length >= 2);

  for (const icon of manifest.icons) {
    assert.ok(has(icon.src), `${icon.src} must exist`);
    const { width, height } = pngSize(icon.src);
    const [expectedWidth, expectedHeight] = icon.sizes.split('x').map(Number);
    assert.equal(width, expectedWidth, `${icon.src} width`);
    assert.equal(height, expectedHeight, `${icon.src} height`);
  }
  assert.ok(manifest.icons.some((icon) => icon.purpose === 'maskable'));

  for (const shortcut of manifest.shortcuts || []) {
    assert.match(shortcut.url, /^\/(courses|guidance|verify|documents|timetable|portal\/student)$/, `stale shortcut: ${shortcut.url}`);
  }
  assert.deepEqual(pngSize('favicon-32.png'), { width: 32, height: 32 });
  assert.deepEqual(pngSize('apple-touch-icon.png'), { width: 180, height: 180 });
});

test('legacy static implementation is removed and not referenced', () => {
  assert.equal(has('index1.html'), false, 'index1.html should be deleted');
  assert.equal(has('js/chardho-api.js'), false, 'the DOM-rewiring client should be deleted');
  assert.equal(has('tests/responsive.test.js'), false, 'legacy responsive test was folded into this suite');

  const sources = [
    'server/app.js',
    'server/config.js',
    'web/index.html',
    'web/src/App.jsx',
    'README.md',
    'docs/DATABASE.md',
  ];
  for (const path of sources) {
    assert.doesNotMatch(read(path), /index1\.html/, `${path} still references index1.html`);
    assert.doesNotMatch(read(path), /chardho-api\.js/, `${path} still references the old API client`);
  }
});

test('the Express server serves the built React app with SPA fallback', () => {
  const serverApp = read('server/app.js');
  const config = read('server/config.js');
  assert.match(config, /webDistDir:\s*resolve\(repoRoot, 'web\/site'\)/);
  assert.match(serverApp, /express\.static\(config\.webDistDir/);
  assert.match(serverApp, /existsSync\(indexPath\)/);
  assert.match(serverApp, /req\.accepts\('html'\)/);
  assert.match(serverApp, /app\.get\(\/\.\*\//, 'SPA fallback catches client routes');
  assert.match(serverApp, /manifest\+json/);
});

// Keep the URL import ESM-friendly for older Node versions in CI.
assert.equal(typeof fileURLToPath, 'function');

test('WordPress login offers Google, password fallback and approval-based access requests', () => {
  const login = read('web/src/pages/WordPressLoginPage.jsx');
  const gateway = read('web/src/pages/LoginPage.jsx');
  const google = read('web/src/components/GoogleSignIn.jsx');
  assert.match(gateway, /<WordPressLoginPage\s*\/>/);
  assert.match(login, /Request access/);
  assert.match(login, /googleAvailable === false/);
  assert.match(login, /Sign in with password/);
  assert.match(login, /Campus PIN/);
  assert.match(login, /\/api\/auth\/google\/access-request/);
  assert.match(login, /\/api\/auth\/access-request/);
  assert.match(login, /approval/i);
  assert.match(google, /onAvailability/);
});

test('portal navigation has keyboard tabs and separates WordPress from campus administration', () => {
  const shell = read('web/src/components/PortalShell.jsx');
  const theme = read('wordpress/chardho-aspire/functions.php');
  const guide = read('wordpress/README.md');
  assert.match(shell, /role="tablist"/);
  assert.match(shell, /aria-selected=\{active === tab\.id\}/);
  assert.match(shell, /aria-labelledby=/);
  assert.match(shell, /ArrowRight/);
  assert.match(shell, /user\?\.role === 'admin'/);
  assert.match(shell, /Requires a separate WordPress administrator login/);
  assert.match(theme, /'adminUrl'\s*=>\s*admin_url\('\/'\)/);
  assert.match(guide, /do not grant WordPress administrator permissions/);
});
