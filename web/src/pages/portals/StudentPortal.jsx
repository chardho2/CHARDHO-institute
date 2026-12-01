import { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Award,
  BookOpen,
  CalendarCheck2,
  CalendarDays,
  CheckCircle2,
  Clock3,
  Copy,
  Download,
  FileText,
  GraduationCap,
  PlusCircle,
  ShieldCheck,
  Sparkles,
  XCircle,
} from 'lucide-react';
import { api, API_BASE } from '../../lib/api';
import { useApi } from '../../lib/hooks';
import { downloadCertificate } from '../../lib/pdf';
import { formatCampusDate, formatDate, money } from '../../lib/format';
import { formatTime } from '../../lib/timetable';
import { useAuth } from '../../context/AuthProvider';
import { useToast } from '../../context/ToastProvider';
import PortalLogin from '../../components/PortalLogin';
import PortalShell from '../../components/PortalShell';
import TimetableWeek from '../../components/TimetableWeek';
import { Badge, Button, EmptyState, Select, Spinner, Stat } from '../../components/ui';

function StudentDashboard({ user }) {
  const { logout } = useAuth();
  const { push } = useToast();
  const [tab, setTab] = useState('overview');
  const [issuing, setIssuing] = useState(false);
  const [issueCourse, setIssueCourse] = useState('');
  const [downloading, setDownloading] = useState(null);
  const dashboard = useApi('/api/student/dashboard');
  const attendance = useApi('/api/student/attendance');
  const data = dashboard.data;
  const attendanceData = attendance.data;
  const attendanceSummary = attendanceData?.summary || null;
  const attendancePercentage = attendanceSummary?.percentage ?? null;
  const attendanceTone =
    attendancePercentage == null ? 'slate' : attendancePercentage >= 75 ? 'success' : 'danger';

  const certificates = data?.certificates || [];
  const enrollments = data?.enrollments || [];
  const notes = data?.notes || [];
  const timetable = data?.timetable || [];
  const certCourseIds = new Set(certificates.map((certificate) => certificate.courseId));
  const eligible = enrollments.filter(
    (enrollment) => enrollment.status !== 'cancelled' && !certCourseIds.has(enrollment.courseId),
  );

  const issueCertificate = async () => {
    if (!issueCourse) {
      push('Choose an enrolled program first.', 'info');
      return;
    }
    setIssuing(true);
    try {
      const payload = await api.post('/api/student/certificates', { courseId: issueCourse });
      push(payload.message, 'success');
      setIssueCourse('');
      dashboard.reload();
    } catch (error) {
      push(error.message, 'error');
    } finally {
      setIssuing(false);
    }
  };

  const download = async (certificate) => {
    setDownloading(certificate.credentialId);
    try {
      await downloadCertificate(certificate);
      push('Certificate PDF downloaded.', 'success');
    } catch {
      push('Could not build the PDF in this browser.', 'error');
    } finally {
      setDownloading(null);
    }
  };

  const copyId = async (id) => {
    try {
      await navigator.clipboard.writeText(id);
      push('Credential ID copied.', 'success');
    } catch {
      push(`Credential ID: ${id}`, 'info');
    }
  };

  const tabs = [
    { id: 'overview', label: 'Overview' },
    { id: 'courses', label: 'My courses', count: enrollments.length },
    { id: 'timetable', label: 'Timetable', count: timetable.length },
    { id: 'attendance', label: 'Attendance', count: attendanceData?.records?.length || 0 },
    { id: 'notes', label: 'Faculty notes', count: notes.length },
    { id: 'certificates', label: 'Certificates', count: certificates.length },
  ];

  return (
    <PortalShell
      user={user}
      eyebrow="Student portal"
      title={`Hello, ${user.name.split(' ')[0]}`}
      description={`${user.email}${user.rollNo ? ` · ${user.rollNo}` : ''}`}
      tabs={tabs}
      active={tab}
      onTab={setTab}
      onLogout={logout}
    >
      {dashboard.error && (
        <p className="rounded-2xl border border-rose-500/30 bg-rose-500/10 px-4 py-3 text-sm font-semibold text-rose-700 dark:text-rose-300">
          {dashboard.error.message}
        </p>
      )}

      {dashboard.loading && (
        <div className="grid gap-4 sm:grid-cols-3">
          {Array.from({ length: 3 }).map((_, index) => (
            <div key={index} className="skeleton h-28" />
          ))}
        </div>
      )}

      {!dashboard.loading && data && tab === 'overview' && (
        <div className="space-y-5">
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <Stat label="Enrolled programs" value={enrollments.length} hint="Across all batches" icon={BookOpen} />
            <Stat label="Weekly classes" value={timetable.length} hint="Across your programmes" icon={CalendarDays} />
            <Stat
              label="Attendance"
              value={attendanceSummary?.percentage == null ? '—' : `${attendanceSummary.percentage}%`}
              hint={attendanceSummary ? `${attendanceSummary.total} classes recorded` : 'No roll calls yet'}
              icon={CalendarCheck2}
            />
            <Stat label="Certificates" value={certificates.length} hint="Publicly verifiable" icon={Award} />
          </div>

          <section className="card flex flex-col gap-3 border-brand-500/20 bg-brand-500/[0.04] p-5 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-start gap-3">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-brand-500/10 text-brand-700 dark:text-accent-300">
                <ShieldCheck className="h-5 w-5" aria-hidden="true" />
              </span>
              <div>
                <h2 className="font-display text-sm font-bold text-slate-900 dark:text-white">
                  Qualification &amp; document verification
                </h2>
                <p className="mt-0.5 max-w-xl text-[11px] leading-relaxed text-slate-500 dark:text-slate-400">
                  Upload your government photo ID and highest qualification certificate, then track
                  the admissions review online.
                </p>
              </div>
            </div>
            <Button to="/documents" size="sm">
              Open document centre
            </Button>
          </section>

          <div className="grid gap-5 lg:grid-cols-2">
            <section className="card space-y-3 p-5">
              <div className="flex items-center justify-between">
                <h2 className="font-display text-sm font-bold text-slate-900 dark:text-white">Active enrollments</h2>
                <Link to="/courses" className="text-[11px] font-extrabold text-brand-600 dark:text-accent-400">
                  Add program
                </Link>
              </div>
              {enrollments.length === 0 && (
                <EmptyState
                  icon={GraduationCap}
                  title="No enrollments yet"
                  description="Reserve a seat from the program catalog and it will appear here."
                  action={<Button to="/courses" size="sm">Browse programs</Button>}
                />
              )}
              <ul className="divide-y divide-slate-100 dark:divide-white/5">
                {enrollments.slice(0, 4).map((enrollment) => (
                  <li key={enrollment.id} className="flex items-center justify-between gap-3 py-3">
                    <div className="min-w-0">
                      <Link
                        to={`/courses/${enrollment.courseId}`}
                        className="block truncate text-xs font-extrabold text-slate-900 hover:text-brand-600 dark:text-white"
                      >
                        {enrollment.courseTitle}
                      </Link>
                      <p className="text-[10px] text-slate-500 dark:text-slate-400">
                        {enrollment.track} · {money(enrollment.amount)} · {formatDate(enrollment.createdAt)}
                      </p>
                    </div>
                    <Badge tone={enrollment.status === 'verified' ? 'success' : enrollment.status === 'cancelled' ? 'danger' : 'gold'}>
                      {enrollment.status}
                    </Badge>
                  </li>
                ))}
              </ul>
            </section>

            <section className="card space-y-3 p-5">
              <h2 className="font-display text-sm font-bold text-slate-900 dark:text-white">Latest notes</h2>
              {notes.length === 0 && (
                <EmptyState icon={FileText} title="No notes published yet" description="Your mentors publish lab notes here as batches progress." />
              )}
              <ul className="space-y-2">
                {notes.slice(0, 3).map((note) => (
                  <li key={note.id} className="rounded-xl bg-slate-50 p-3 dark:bg-white/5">
                    <p className="text-xs font-extrabold text-slate-900 dark:text-white">{note.title}</p>
                    <p className="mt-0.5 line-clamp-2 text-[11px] text-slate-500 dark:text-slate-400">{note.body}</p>
                    <p className="mt-1 text-[10px] font-semibold text-slate-400">
                      {note.courseTitle || 'All batches'} · {formatDate(note.createdAt)}
                    </p>
                  </li>
                ))}
              </ul>
            </section>
          </div>
        </div>
      )}

      {!dashboard.loading && data && tab === 'courses' && (
        <div className="grid gap-4 md:grid-cols-2">
          {enrollments.length === 0 && (
            <EmptyState
              className="md:col-span-2"
              icon={BookOpen}
              title="You are not enrolled yet"
              description="Choose a program and fee track; the admissions desk confirms your batch."
              action={<Button to="/courses" size="sm">Browse programs</Button>}
            />
          )}
          {enrollments.map((enrollment) => (
            <article key={enrollment.id} className="card space-y-3 p-5">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <h2 className="font-display text-sm font-bold text-slate-900 dark:text-white">
                    {enrollment.courseTitle}
                  </h2>
                  <p className="text-[10px] font-bold uppercase tracking-wide text-brand-600 dark:text-accent-400">
                    {enrollment.track}
                  </p>
                </div>
                <Badge tone={enrollment.status === 'verified' ? 'success' : enrollment.status === 'cancelled' ? 'danger' : 'gold'}>
                  {enrollment.status}
                </Badge>
              </div>
              <dl className="grid grid-cols-2 gap-2 text-[11px]">
                <div className="rounded-lg bg-slate-50 p-2 dark:bg-white/5">
                  <dt className="text-[9px] font-bold uppercase text-slate-400">Fee</dt>
                  <dd className="font-black text-slate-900 dark:text-white">{money(enrollment.amount)}</dd>
                </div>
                <div className="rounded-lg bg-slate-50 p-2 dark:bg-white/5">
                  <dt className="text-[9px] font-bold uppercase text-slate-400">Payment</dt>
                  <dd className="font-bold text-slate-900 dark:text-white">{enrollment.paymentMethod}</dd>
                </div>
                <div className="rounded-lg bg-slate-50 p-2 dark:bg-white/5">
                  <dt className="text-[9px] font-bold uppercase text-slate-400">Reference</dt>
                  <dd className="truncate font-mono text-[10px] font-bold text-slate-900 dark:text-white">{enrollment.reference}</dd>
                </div>
                <div className="rounded-lg bg-slate-50 p-2 dark:bg-white/5">
                  <dt className="text-[9px] font-bold uppercase text-slate-400">Reserved</dt>
                  <dd className="font-bold text-slate-900 dark:text-white">{formatDate(enrollment.createdAt)}</dd>
                </div>
              </dl>
              <div className="flex gap-2">
                <Button to={`/courses/${enrollment.courseId}`} variant="secondary" size="sm" className="flex-1">
                  View syllabus
                </Button>
                <Button href="tel:+919492620142" variant="ghost" size="sm">
                  Call desk
                </Button>
              </div>
            </article>
          ))}
        </div>
      )}

      {!dashboard.loading && data && tab === 'timetable' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h2 className="font-display text-base font-bold text-slate-900 dark:text-white">
                Your weekly class timetable
              </h2>
              <p className="text-[11px] leading-relaxed text-slate-500 dark:text-slate-400">
                Both morning and evening batches for your enrolled programs are shown. Your joining
                slip confirms the batch assigned to you; times are IST.
              </p>
            </div>
            <Button to="/timetable" variant="secondary" size="sm">
              View all programs
            </Button>
          </div>
          {timetable.length === 0 ? (
            <EmptyState
              icon={CalendarDays}
              title="No timetable published yet"
              description="Your batch schedule appears here once admissions publishes it. Call the desk on +91 94926 20142 to confirm timings."
              action={<Button to="/courses" size="sm">Browse programs</Button>}
            />
          ) : (
            <TimetableWeek sessions={timetable} showStatus />
          )}
        </div>
      )}

      {tab === 'attendance' && (
        <div className="space-y-5">
          {attendance.error && (
            <p className="rounded-2xl border border-rose-500/30 bg-rose-500/10 px-4 py-3 text-sm font-semibold text-rose-700 dark:text-rose-300">
              {attendance.error.message}
            </p>
          )}

          {attendance.loading && (
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {Array.from({ length: 4 }).map((_, index) => (
                <div key={index} className="skeleton h-28" />
              ))}
            </div>
          )}

          {!attendance.loading && attendanceData && (
            <>
              <section className="card flex flex-col gap-4 p-5 sm:flex-row sm:items-center sm:justify-between">
                <div className="flex items-center gap-4">
                  <div className="relative flex h-20 w-20 shrink-0 items-center justify-center rounded-full bg-slate-100 dark:bg-white/10">
                    <div
                      className="absolute inset-0 rounded-full"
                      style={{
                        background: `conic-gradient(${attendancePercentage == null || attendancePercentage >= 75 ? '#059669' : '#e11d48'} ${attendancePercentage || 0}%, transparent 0)`,
                      }}
                      aria-hidden="true"
                    />
                    <div className="relative flex h-16 w-16 items-center justify-center rounded-full bg-white text-lg font-black text-slate-900 dark:bg-ink-900 dark:text-white">
                      {attendanceSummary?.percentage == null ? '—' : `${attendanceSummary.percentage}%`}
                    </div>
                  </div>
                  <div>
                    <p className="text-[10px] font-extrabold uppercase tracking-wider text-brand-700 dark:text-accent-400">
                      Overall attendance
                    </p>
                    <h2 className="mt-0.5 font-display text-lg font-extrabold text-slate-900 dark:text-white">
                      {attendanceSummary?.percentage == null
                        ? 'No classes marked yet'
                        : attendanceSummary.percentage >= 75
                          ? 'You are above the 75% requirement'
                          : 'Below the 75% campus requirement'}
                    </h2>
                    <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
                      Late arrival counts as attended; excused absence remains in the record.
                    </p>
                  </div>
                </div>
                <Badge tone={attendanceTone}>
                  {attendanceSummary?.total || 0} classes recorded
                </Badge>
              </section>

              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                <Stat label="Present" value={attendanceSummary?.present || 0} hint="Full class attended" icon={CheckCircle2} />
                <Stat label="Late" value={attendanceSummary?.late || 0} hint="Counted as attended" icon={Clock3} />
                <Stat label="Absent" value={attendanceSummary?.absent || 0} hint="Missed class" icon={XCircle} />
                <Stat label="Excused" value={attendanceSummary?.excused || 0} hint="Approved absence" icon={CalendarCheck2} />
              </div>

              <div className="grid gap-4 md:grid-cols-2">
                {(attendanceData.byCourse || []).map((course) => (
                  <article key={course.courseId} className="card space-y-3 p-5">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <h3 className="font-display text-sm font-bold text-slate-900 dark:text-white">
                          {course.courseTitle}
                        </h3>
                        <p className="text-[10px] text-slate-500 dark:text-slate-400">
                          {course.present} present · {course.late} late · {course.absent} absent
                        </p>
                      </div>
                      <Badge tone={course.percentage >= 75 ? 'success' : 'danger'}>
                        {course.percentage == null ? '—' : `${course.percentage}%`}
                      </Badge>
                    </div>
                    <div className="h-2 overflow-hidden rounded-full bg-slate-200 dark:bg-white/10">
                      <div
                        className={`h-full rounded-full ${course.percentage >= 75 ? 'bg-emerald-500' : 'bg-rose-500'}`}
                        style={{ width: `${course.percentage || 0}%` }}
                      />
                    </div>
                  </article>
                ))}
              </div>

              {(attendanceData.records || []).length === 0 ? (
                <EmptyState
                  icon={CalendarCheck2}
                  title="No attendance records yet"
                  description="Your mentors mark each class. Once a roll call is saved, your percentage and history appear here."
                />
              ) : (
                <section className="card overflow-hidden">
                  <div className="border-b border-slate-100 px-5 py-4 dark:border-white/10">
                    <h2 className="font-display text-sm font-bold text-slate-900 dark:text-white">
                      Recent roll calls
                    </h2>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400">
                      Your own record only. Contact the campus office to dispute a mark.
                    </p>
                  </div>
                  <ul className="divide-y divide-slate-100 dark:divide-white/5">
                    {(attendanceData.records || []).slice(0, 40).map((record) => (
                      <li key={record.id} className="flex flex-wrap items-center justify-between gap-2 px-5 py-3">
                        <div className="min-w-0">
                          <p className="text-xs font-extrabold text-slate-900 dark:text-white">
                            {record.classTitle} · {record.courseTitle}
                          </p>
                          <p className="text-[10px] text-slate-500 dark:text-slate-400">
                            {formatCampusDate(record.attendanceDate)} · {record.batch} · {formatTime(record.startTime)}–{formatTime(record.endTime)} · {record.room}
                          </p>
                        </div>
                        <Badge tone={
                          record.status === 'present'
                            ? 'success'
                            : record.status === 'late'
                              ? 'gold'
                              : record.status === 'absent'
                                ? 'danger'
                                : 'slate'
                        }>
                          {record.status}
                        </Badge>
                      </li>
                    ))}
                  </ul>
                </section>
              )}
            </>
          )}
        </div>
      )}

      {!dashboard.loading && data && tab === 'notes' && (
        <div className="space-y-3">
          {notes.length === 0 && (
            <EmptyState icon={FileText} title="No notes yet" description="Notes from your mentors appear here once published." />
          )}
          {notes.map((note) => (
            <article key={note.id} className="card p-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="font-display text-sm font-bold text-slate-900 dark:text-white">{note.title}</h2>
                <span className="text-[10px] font-semibold text-slate-400">
                  {note.courseTitle || 'All batches'} · {formatDate(note.createdAt)}
                </span>
              </div>
              {note.body && (
                <p className="mt-2 whitespace-pre-line text-xs leading-relaxed text-slate-600 dark:text-slate-400">{note.body}</p>
              )}
              {note.courseId && (
                <Link
                  to={`/courses/${note.courseId}`}
                  className="mt-3 inline-flex items-center gap-1 text-[11px] font-extrabold text-brand-600 dark:text-accent-400"
                >
                  Open program
                </Link>
              )}
            </article>
          ))}
        </div>
      )}

      {!dashboard.loading && data && tab === 'certificates' && (
        <div className="space-y-4">
          {eligible.length > 0 && (
            <section className="card flex flex-col gap-3 p-5 sm:flex-row sm:items-end">
              <div className="flex-1">
                <div className="flex items-center gap-2">
                  <Sparkles className="h-4 w-4 text-gold-500" aria-hidden="true" />
                  <h2 className="font-display text-sm font-bold text-slate-900 dark:text-white">
                    Register a completion certificate
                  </h2>
                </div>
                <p className="mt-1 text-[11px] leading-relaxed text-slate-500 dark:text-slate-400">
                  Available for programs you are enrolled in. The credential is issued in your account
                  name and verifies publicly.
                </p>
              </div>
              <div className="flex flex-col gap-2 sm:flex-row">
                <label className="sr-only" htmlFor="issue-course">Program</label>
                <Select id="issue-course" value={issueCourse} onChange={(event) => setIssueCourse(event.target.value)} className="sm:w-56">
                  <option value="">Select program</option>
                  {eligible.map((enrollment) => (
                    <option key={enrollment.courseId} value={enrollment.courseId}>
                      {enrollment.courseTitle}
                    </option>
                  ))}
                </Select>
                <Button type="button" size="sm" onClick={issueCertificate} disabled={issuing}>
                  {issuing ? <Spinner /> : <PlusCircle className="h-4 w-4" aria-hidden="true" />}
                  {issuing ? 'Issuing…' : 'Issue'}
                </Button>
              </div>
            </section>
          )}

          {certificates.length === 0 && (
            <EmptyState
              icon={Award}
              title="No certificates yet"
              description="Finish your program and your mentor will issue a verifiable Chardho credential."
            />
          )}

          <div className="grid gap-4 md:grid-cols-2">
            {certificates.map((certificate) => (
              <article key={certificate.credentialId} className="card space-y-4 p-5">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-[10px] font-extrabold uppercase tracking-wider text-slate-400">
                      Credential
                    </p>
                    <p className="mt-1 break-all font-mono text-xs font-extrabold text-slate-900 dark:text-white">
                      {certificate.credentialId}
                    </p>
                    <p className="mt-0.5 break-all font-mono text-[10px] font-bold text-gold-700 dark:text-gold-300">
                      Serial {certificate.serialNumber || 'pending'}
                    </p>
                  </div>
                  <div className="flex shrink-0 flex-col items-end gap-2">
                    <Badge tone={certificate.status === 'active' ? 'success' : 'danger'}>{certificate.status}</Badge>
                    {certificate.qrCodePath && (
                      <Link
                        to={certificate.verificationPath || `/verify?credential=${encodeURIComponent(certificate.credentialId)}`}
                        title="Scan or open the public verification record"
                        className="rounded-xl border border-slate-200 bg-white p-1 transition hover:ring-2 hover:ring-brand-400/60 dark:border-white/15"
                      >
                        <img
                          src={`${API_BASE}${certificate.qrCodePath}?format=svg`}
                          alt={`Verification QR for serial ${certificate.serialNumber || certificate.credentialId}`}
                          width="56"
                          height="56"
                          loading="lazy"
                          className="h-14 w-14 rounded-lg"
                        />
                      </Link>
                    )}
                  </div>
                </div>
                <div>
                  <h2 className="font-display text-sm font-bold text-slate-900 dark:text-white">
                    {certificate.course}
                  </h2>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">
                    Issued {certificate.issuedOn} · {certificate.grade}
                  </p>
                </div>
                <div className="flex flex-wrap gap-2">
                  <Button size="sm" variant="secondary" onClick={() => download(certificate)} disabled={downloading === certificate.credentialId}>
                    {downloading === certificate.credentialId ? <Spinner /> : <Download className="h-3.5 w-3.5" aria-hidden="true" />}
                    PDF
                  </Button>
                  <Button size="sm" variant="ghost" onClick={() => copyId(certificate.credentialId)}>
                    <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                    Copy ID
                  </Button>
                  <Button
                    to={certificate.verificationPath || `/verify?credential=${encodeURIComponent(certificate.credentialId)}`}
                    size="sm"
                    variant="ghost"
                  >
                    Verify QR
                  </Button>
                </div>
              </article>
            ))}
          </div>
        </div>
      )}
    </PortalShell>
  );
}

export default function StudentPortal() {
  const { user, ready } = useAuth();
  if (!ready) {
    return (
      <div className="container-page flex min-h-[45vh] items-center justify-center">
        <Spinner className="h-6 w-6 text-brand-600 dark:text-accent-400" />
        <span className="sr-only">Restoring your campus session…</span>
      </div>
    );
  }
  if (ready && !user) {
    return (
      <PortalLogin
        role="student"
        title="Your batch, notes and credentials — in one place."
        subtitle="Sign in with your campus email or roll number to track enrollment and download certificates."
        icon={GraduationCap}
        bullets={['Semester modules & lab notes', 'Placement-track enrollment status', 'Downloadable verified certificates']}
        demo={{ identifier: 'student@chardho.com', password: 'student123' }}
        allowOtp
      />
    );
  }
  if (user && user.role !== 'student') {
    return (
      <div className="container-page py-16 text-center">
        <p className="text-sm text-slate-600 dark:text-slate-300">
          You are signed in as {user.role}. Student data is restricted to student accounts.
        </p>
        <Button to={`/portal/${user.role}/dashboard`} className="mt-4" size="sm">
          Go to your portal
        </Button>
      </div>
    );
  }
  return user ? <StudentDashboard user={user} /> : null;
}
