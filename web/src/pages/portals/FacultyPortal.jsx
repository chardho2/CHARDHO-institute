import { useState } from 'react';
import { BookOpen, CalendarDays, FileText, Send, Trash2, Users } from 'lucide-react';
import { api } from '../../lib/api';
import { useApi } from '../../lib/hooks';
import { formatDate } from '../../lib/format';
import { useAuth } from '../../context/AuthProvider';
import { useToast } from '../../context/ToastProvider';
import PortalLogin from '../../components/PortalLogin';
import PortalShell from '../../components/PortalShell';
import TimetableWeek from '../../components/TimetableWeek';
import AttendanceRegister from '../../components/AttendanceRegister';
import {
  Badge,
  Button,
  EmptyState,
  Field,
  Input,
  Select,
  Spinner,
  Stat,
  Textarea,
} from '../../components/ui';

function FacultyDashboard({ user }) {
  const { logout } = useAuth();
  const { push } = useToast();
  const [tab, setTab] = useState('overview');
  const [form, setForm] = useState({ title: '', courseId: '', body: '' });
  const [publishing, setPublishing] = useState(false);
  const [error, setError] = useState(null);
  const profile = useApi('/api/faculty/profile');
  const summary = useApi('/api/faculty/summary');
  const notes = useApi('/api/faculty/notes');
  const students = useApi('/api/faculty/students');
  const timetable = useApi('/api/faculty/timetable');

  const courses = profile.data?.courses || [];
  const directory = profile.data?.directory;
  const noteList = notes.data || [];
  const studentRows = students.data || [];
  const timetableRows = timetable.data || [];

  const publish = async (event) => {
    event.preventDefault();
    setError(null);
    if (form.title.trim().length < 3) return setError('Give the note a descriptive title.');
    setPublishing(true);
    try {
      const payload = await api.post('/api/faculty/notes', {
        title: form.title.trim(),
        body: form.body.trim(),
        courseId: form.courseId || undefined,
      });
      push(payload.message || 'Note published to the batch.', 'success');
      setForm({ title: '', courseId: '', body: '' });
      notes.reload();
      summary.reload();
      return undefined;
    } catch (err) {
      setError(err.message);
      return undefined;
    } finally {
      setPublishing(false);
    }
  };

  const removeNote = async (note) => {
    if (!window.confirm(`Delete “${note.title}”? Students will no longer see it.`)) return;
    try {
      await api.del(`/api/faculty/notes/${note.id}`);
      push('Note deleted.', 'success');
      notes.reload();
      summary.reload();
    } catch (err) {
      push(err.message, 'error');
    }
  };

  const tabs = [
    { id: 'overview', label: 'Overview' },
    { id: 'timetable', label: 'My timetable', count: timetableRows.length },
    { id: 'attendance', label: 'Attendance' },
    { id: 'notes', label: 'My notes', count: noteList.length },
    { id: 'students', label: 'Batch students', count: studentRows.length },
    { id: 'profile', label: 'Profile' },
  ];

  return (
    <PortalShell
      user={user}
      eyebrow="Faculty portal"
      title={directory?.role || 'Faculty workspace'}
      description={`${user.email}${directory?.experience ? ` · ${directory.experience}` : ''}`}
      tabs={tabs}
      active={tab}
      onTab={setTab}
      onLogout={logout}
      actions={<Badge tone="success">Mentor</Badge>}
    >
      {(profile.error || summary.error) && (
        <p className="rounded-2xl border border-rose-500/30 bg-rose-500/10 px-4 py-3 text-sm font-semibold text-rose-700 dark:text-rose-300">
          {(profile.error || summary.error).message}
        </p>
      )}

      {summary.loading && (
        <div className="grid gap-4 sm:grid-cols-3">
          {Array.from({ length: 3 }).map((_, index) => (
            <div key={index} className="skeleton h-28" />
          ))}
        </div>
      )}

      {!summary.loading && summary.data && tab === 'overview' && (
        <div className="space-y-5">
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <Stat label="Assigned programs" value={summary.data.courses} hint="Matched by mentor name" icon={BookOpen} />
            <Stat label="Weekly classes" value={timetableRows.length} hint="Published to students" icon={CalendarDays} />
            <Stat label="Students in batch" value={summary.data.students} hint="Across your programs" icon={Users} />
            <Stat label="notes published" value={summary.data.publishedNotes} hint="Visible to students" icon={FileText} />
          </div>

          <div className="grid gap-5 lg:grid-cols-2">
            <section className="card space-y-4 p-5">
              <div>
                <h2 className="font-display text-sm font-bold text-slate-900 dark:text-white">Publish a note</h2>
                <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
                  Notes appear instantly in the student portal for the selected program.
                </p>
              </div>
              <form onSubmit={publish} className="space-y-3">
                <Field label="Title" htmlFor="note-title">
                  <Input
                    id="note-title"
                    value={form.title}
                    onChange={(event) => setForm((current) => ({ ...current, title: event.target.value }))}
                    placeholder="Week 4 · React state patterns"
                    required
                  />
                </Field>
                <Field label="Program" htmlFor="note-course">
                  <Select
                    id="note-course"
                    value={form.courseId}
                    onChange={(event) => setForm((current) => ({ ...current, courseId: event.target.value }))}
                  >
                    <option value="">All my batches</option>
                    {courses.map((course) => (
                      <option key={course.id} value={course.id}>{course.title}</option>
                    ))}
                  </Select>
                </Field>
                <Field label="Note body" htmlFor="note-body">
                  <Textarea
                    id="note-body"
                    value={form.body}
                    onChange={(event) => setForm((current) => ({ ...current, body: event.target.value }))}
                    placeholder="Key takeaways, lab tasks and revision links…"
                  />
                </Field>
                {error && (
                  <p role="alert" className="rounded-xl bg-rose-500/10 px-3 py-2 text-xs font-semibold text-rose-700 dark:text-rose-300">
                    {error}
                  </p>
                )}
                <Button type="submit" className="w-full" disabled={publishing}>
                  {publishing ? <Spinner /> : <Send className="h-4 w-4" aria-hidden="true" />}
                  {publishing ? 'Publishing…' : 'Publish to batch'}
                </Button>
              </form>
            </section>

            <section className="card space-y-3 p-5">
              <div className="flex items-center justify-between">
                <h2 className="font-display text-sm font-bold text-slate-900 dark:text-white">Recent notes</h2>
                <button
                  type="button"
                  onClick={() => setTab('notes')}
                  className="text-[11px] font-extrabold text-brand-600 dark:text-accent-400"
                >
                  View all
                </button>
              </div>
              {noteList.length === 0 && (
                <EmptyState icon={FileText} title="No notes yet" description="Publish your first lab note using the form." />
              )}
              <ul className="divide-y divide-slate-100 dark:divide-white/5">
                {noteList.slice(0, 4).map((note) => (
                  <li key={note.id} className="py-3">
                    <p className="text-xs font-extrabold text-slate-900 dark:text-white">{note.title}</p>
                    <p className="text-[10px] text-slate-500 dark:text-slate-400">
                      {note.courseTitle || 'All batches'} · {formatDate(note.createdAt)}
                    </p>
                  </li>
                ))}
              </ul>
            </section>
          </div>
        </div>
      )}

      {!summary.loading && tab === 'timetable' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h2 className="font-display text-base font-bold text-slate-900 dark:text-white">
                My teaching timetable
              </h2>
              <p className="text-[11px] leading-relaxed text-slate-500 dark:text-slate-400">
                Published classes for the programs assigned to you. Ask the admin desk to change a
                slot; times are IST.
              </p>
            </div>
            <Button to="/timetable" variant="secondary" size="sm">
              Full campus timetable
            </Button>
          </div>
          {timetableRows.length === 0 ? (
            <EmptyState
              icon={CalendarDays}
              title="No classes scheduled yet"
              description="The admin desk publishes your weekly slots here. In the meantime, keep publishing notes for your batch."
            />
          ) : (
            <TimetableWeek sessions={timetableRows} />
          )}
        </div>
      )}

      {tab === 'attendance' && (
        <AttendanceRegister
          basePath="/api/faculty"
          title="Mark class attendance"
          description="Choose a class date, then save present, late, absent or excused for each student on the programme roll. Corrections overwrite the earlier mark and keep the audit timestamp."
        />
      )}

      {!summary.loading && tab === 'notes' && (
        <div className="space-y-3">
          {noteList.length === 0 && (
            <EmptyState
              icon={FileText}
              title="Your note library is empty"
              description="Publish revision material, lab tasks or placement prep notes."
              action={<Button size="sm" onClick={() => setTab('overview')}>Publish a note</Button>}
            />
          )}
          {noteList.map((note) => (
            <article key={note.id} className="card space-y-2 p-5">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <h2 className="font-display text-sm font-bold text-slate-900 dark:text-white">{note.title}</h2>
                  <p className="text-[10px] font-semibold text-slate-400">
                    {note.courseTitle || 'All batches'} · {formatDate(note.createdAt)} · Published
                  </p>
                </div>
                <Button variant="ghost" size="sm" onClick={() => removeNote(note)} aria-label={`Delete ${note.title}`}>
                  <Trash2 className="h-3.5 w-3.5 text-rose-500" aria-hidden="true" />
                  Delete
                </Button>
              </div>
              {note.body && (
                <p className="whitespace-pre-line text-xs leading-relaxed text-slate-600 dark:text-slate-400">{note.body}</p>
              )}
            </article>
          ))}
        </div>
      )}

      {!summary.loading && tab === 'students' && (
        <section className="card overflow-hidden">
          <div className="border-b border-slate-100 px-5 py-4 dark:border-white/10">
            <h2 className="font-display text-sm font-bold text-slate-900 dark:text-white">Batch enrollment records</h2>
            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              Students across the programs assigned to you.
            </p>
          </div>
          {studentRows.length === 0 ? (
            <div className="p-5">
              <EmptyState icon={Users} title="No enrollments in your batch yet" description="Students appear here as they reserve seats." />
            </div>
          ) : (
            <ul className="divide-y divide-slate-100 dark:divide-white/5">
              {studentRows.map((student) => (
                <li key={student.id} className="flex flex-wrap items-center justify-between gap-2 px-5 py-3">
                  <div>
                    <p className="text-xs font-extrabold text-slate-900 dark:text-white">{student.studentName}</p>
                    <p className="text-[10px] text-slate-500 dark:text-slate-400">
                      {student.courseTitle} · {student.track} · {student.phone}
                    </p>
                  </div>
                  <Badge tone={student.status === 'verified' ? 'success' : student.status === 'cancelled' ? 'danger' : 'gold'}>
                    {student.status}
                  </Badge>
                </li>
              ))}
            </ul>
          )}
        </section>
      )}

      {!summary.loading && tab === 'profile' && (
        <section className="card space-y-4 p-5">
          <h2 className="font-display text-sm font-bold text-slate-900 dark:text-white">Faculty directory profile</h2>
          <dl className="grid gap-4 sm:grid-cols-2">
            <div>
              <dt className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Name</dt>
              <dd className="mt-1 text-sm font-bold text-slate-900 dark:text-white">{directory?.name || user.name}</dd>
            </div>
            <div>
              <dt className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Role</dt>
              <dd className="mt-1 text-sm font-bold text-slate-900 dark:text-white">{directory?.role || 'Faculty mentor'}</dd>
            </div>
            <div>
              <dt className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Experience</dt>
              <dd className="mt-1 text-sm font-bold text-slate-900 dark:text-white">{directory?.experience || '—'}</dd>
            </div>
            <div>
              <dt className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Skills</dt>
              <dd className="mt-1 text-sm font-bold text-slate-900 dark:text-white">{directory?.skills || '—'}</dd>
            </div>
          </dl>
          <div>
            <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Assigned programs</p>
            <div className="mt-2 flex flex-wrap gap-2">
              {courses.length === 0 && <span className="text-xs text-slate-500">No programs assigned.</span>}
              {courses.map((course) => (
                <Badge key={course.id} tone="accent">{course.title}</Badge>
              ))}
            </div>
          </div>
          <p className="text-[11px] text-slate-500 dark:text-slate-400">
            Profile changes are handled by the administration desk.
          </p>
        </section>
      )}
    </PortalShell>
  );
}

export default function FacultyPortal() {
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
        role="faculty"
        title="Publish notes. Track your batches."
        subtitle="Mentor sign-in for the Hindupur campus faculty workspace."
        icon={Users}
        bullets={['Publish study notes to batches', 'See assigned programs & students', 'Campus announcements']}
        demo={{ identifier: 'faculty@chardho.com', password: 'mentor123' }}
        allowOtp
      />
    );
  }
  if (user && user.role !== 'faculty') {
    return (
      <div className="container-page py-16 text-center">
        <p className="text-sm text-slate-600 dark:text-slate-300">
          You are signed in as {user.role}. Faculty tools are restricted to mentor accounts.
        </p>
        <Button to={`/portal/${user.role}/dashboard`} className="mt-4" size="sm">
          Go to your portal
        </Button>
      </div>
    );
  }
  return user ? <FacultyDashboard user={user} /> : null;
}
