import { useEffect, useMemo, useState } from 'react';
import {
  CalendarCheck2,
  Check,
  Clock3,
  MapPin,
  Percent,
  RotateCcw,
  Save,
  Users,
  X,
} from 'lucide-react';
import { api } from '../lib/api';
import { useApi } from '../lib/hooks';
import { cx, formatCampusDate } from '../lib/format';
import { dayLabel, formatTime } from '../lib/timetable';
import { useToast } from '../context/ToastProvider';
import { Badge, Button, EmptyState, Field, Input, Select, Spinner } from './ui';

const OPTIONS = [
  {
    id: 'present',
    label: 'Present',
    icon: Check,
    active: 'border-emerald-600 bg-emerald-600 text-white shadow-sm',
  },
  {
    id: 'late',
    label: 'Late',
    icon: Clock3,
    active: 'border-amber-500 bg-amber-500 text-slate-950 shadow-sm',
  },
  {
    id: 'absent',
    label: 'Absent',
    icon: X,
    active: 'border-rose-600 bg-rose-600 text-white shadow-sm',
  },
  {
    id: 'excused',
    label: 'Excused',
    icon: CalendarCheck2,
    active: 'border-slate-700 bg-slate-700 text-white shadow-sm',
  },
];

function campusToday() {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata' }).format(new Date());
}

function countStatuses(roster, statusFor) {
  const counts = { present: 0, absent: 0, late: 0, excused: 0 };
  for (const entry of roster) counts[statusFor(entry)] += 1;
  return counts;
}

export default function AttendanceRegister({
  basePath,
  courses = [],
  showCourseFilter = false,
  title = 'Attendance register',
  description,
}) {
  const { push } = useToast();
  const today = campusToday();
  const [date, setDate] = useState(today);
  const [courseId, setCourseId] = useState('all');
  const [edits, setEdits] = useState({});
  const [saving, setSaving] = useState(null);

  const path = useMemo(() => {
    const query = new URLSearchParams({ date });
    if (showCourseFilter && courseId !== 'all') query.set('courseId', courseId);
    return `${basePath}/attendance?${query.toString()}`;
  }, [basePath, date, courseId, showCourseFilter]);

  const register = useApi(path);
  const data = register.data;
  const sessions = register.loading ? [] : data?.sessions || [];

  useEffect(() => {
    setEdits({});
  }, [date, courseId]);

  const statusFor = (session, entry) => (
    edits[`${session.id}:${entry.enrollmentId}`] ?? entry.status ?? 'present'
  );

  const setStatus = (session, entry, status) => {
    setEdits((current) => ({
      ...current,
      [`${session.id}:${entry.enrollmentId}`]: status,
    }));
  };

  const markAll = (session, status) => {
    setEdits((current) => {
      const next = { ...current };
      for (const entry of session.roster) next[`${session.id}:${entry.enrollmentId}`] = status;
      return next;
    });
  };

  const save = async (session) => {
    if (!session.roster.length) return;
    setSaving(session.id);
    try {
      const records = session.roster.map((entry) => ({
        enrollmentId: entry.enrollmentId,
        status: statusFor(session, entry),
      }));
      const payload = await api.post(`${basePath}/attendance`, {
        classSessionId: session.id,
        date,
        records,
      });
      push(payload.message || 'Attendance saved.', 'success');
      setEdits((current) => {
        const next = { ...current };
        for (const entry of session.roster) delete next[`${session.id}:${entry.enrollmentId}`];
        return next;
      });
      register.reload();
    } catch (error) {
      push(error.message, 'error');
    } finally {
      setSaving(null);
    }
  };

  const rosterCount = sessions.reduce((total, session) => total + session.roster.length, 0);
  const savedCount = sessions.reduce((total, session) => total + session.saved, 0);

  return (
    <section className="space-y-4">
      <div className="flex flex-col gap-3 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <h2 className="font-display text-base font-bold text-slate-900 dark:text-white">
            {title}
          </h2>
          <p className="max-w-2xl text-[11px] leading-relaxed text-slate-500 dark:text-slate-400">
            {description || `Mark or correct a roll call for ${dayLabel(data?.weekday || 1)}, ${formatCampusDate(date)}. Only today and past classes can be saved.`}
          </p>
        </div>
        <div className="flex flex-col gap-2 sm:flex-row sm:items-end">
          {showCourseFilter && (
            <Field label="Programme" htmlFor="attendance-course" className="sm:w-64">
              <Select
                id="attendance-course"
                value={courseId}
                onChange={(event) => setCourseId(event.target.value)}
              >
                <option value="all">All programmes</option>
                {courses.map((course) => (
                  <option key={course.id} value={course.id}>{course.title}</option>
                ))}
              </Select>
            </Field>
          )}
          <Field label="Class date" htmlFor="attendance-date" className="sm:w-44">
            <Input
              id="attendance-date"
              type="date"
              value={date}
              max={today}
              onChange={(event) => setDate(event.target.value || today)}
            />
          </Field>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <Badge tone="brand">{sessions.length} class{sessions.length === 1 ? '' : 'es'}</Badge>
        <Badge tone="slate">{rosterCount} student{rosterCount === 1 ? '' : 's'} on roll</Badge>
        <Badge tone={savedCount === rosterCount && rosterCount > 0 ? 'success' : 'gold'}>
          {savedCount} marked
        </Badge>
        <Button
          type="button"
          variant="ghost"
          size="sm"
          onClick={() => setDate(today)}
          disabled={date === today}
        >
          <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
          Today
        </Button>
      </div>

      {register.loading && (
        <div className="space-y-3">
          {Array.from({ length: 2 }).map((_, index) => (
            <div key={index} className="skeleton h-40" />
          ))}
        </div>
      )}

      {register.error && (
        <p className="rounded-2xl border border-rose-500/30 bg-rose-500/10 px-4 py-3 text-sm font-semibold text-rose-700 dark:text-rose-300">
          {register.error.message}
        </p>
      )}

      {!register.loading && !register.error && sessions.length === 0 && (
        <EmptyState
          icon={CalendarCheck2}
          title="No classes scheduled for this date"
          description="Pick another date. Only published timetable slots appear in the register."
        />
      )}

      <div className="space-y-3">
        {sessions.map((session) => {
          const counts = countStatuses(session.roster, (entry) => statusFor(session, entry));
          return (
            <article key={session.id} className="card overflow-hidden">
              <div className="flex flex-col gap-3 border-b border-slate-100 p-4 dark:border-white/10 sm:flex-row sm:items-start sm:justify-between">
                <div className="flex min-w-0 items-start gap-3">
                  <span className="flex h-12 w-12 shrink-0 flex-col items-center justify-center rounded-xl bg-brand-500/10 text-brand-700 dark:text-accent-300">
                    <span className="text-[9px] font-extrabold uppercase">{dayLabel(session.dayOfWeek, true)}</span>
                    <span className="text-[9px] font-black">{formatTime(session.startTime).replace(' ', '')}</span>
                  </span>
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="text-sm font-extrabold text-slate-900 dark:text-white">
                        {session.title}
                      </h3>
                      <Badge tone={session.batch === 'Morning' ? 'gold' : session.batch === 'Evening' ? 'brand' : 'accent'}>
                        {session.batch}
                      </Badge>
                    </div>
                    <p className="text-[10px] text-slate-500 dark:text-slate-400">
                      {session.courseTitle} · {formatTime(session.startTime)} – {formatTime(session.endTime)}
                    </p>
                    <p className="mt-0.5 inline-flex items-center gap-1 text-[10px] text-slate-400">
                      <MapPin className="h-3 w-3" aria-hidden="true" /> {session.room}
                      <span className="mx-1">·</span>
                      <Users className="h-3 w-3" aria-hidden="true" /> {session.roster.length} enrolled
                    </p>
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-1.5">
                  <Badge tone="success">{counts.present} present</Badge>
                  {counts.late > 0 && <Badge tone="gold">{counts.late} late</Badge>}
                  {counts.absent > 0 && <Badge tone="danger">{counts.absent} absent</Badge>}
                  {counts.excused > 0 && <Badge tone="slate">{counts.excused} excused</Badge>}
                </div>
              </div>

              {session.roster.length === 0 ? (
                <p className="px-4 py-5 text-xs text-slate-500 dark:text-slate-400">
                  No active enrollments for this programme yet.
                </p>
              ) : (
                <>
                  <div className="divide-y divide-slate-100 dark:divide-white/5">
                    {session.roster.map((entry) => {
                      const status = statusFor(session, entry);
                      return (
                        <div
                          key={entry.enrollmentId}
                          className="flex flex-col gap-2 px-4 py-3 sm:flex-row sm:items-center sm:justify-between"
                        >
                          <div className="min-w-0">
                            <p className="text-xs font-extrabold text-slate-900 dark:text-white">
                              {entry.studentName}
                            </p>
                            <p className="text-[10px] text-slate-500 dark:text-slate-400">
                              {entry.rollNo || entry.email || entry.phone || entry.enrollmentId}
                            </p>
                          </div>
                          <div className="flex flex-wrap gap-1" role="group" aria-label={`Attendance for ${entry.studentName}`}>
                            {OPTIONS.map((option) => {
                              const Icon = option.icon;
                              const active = status === option.id;
                              return (
                                <button
                                  key={option.id}
                                  type="button"
                                  aria-pressed={active}
                                  onClick={() => setStatus(session, entry, option.id)}
                                  disabled={saving === session.id}
                                  className={cx(
                                    'inline-flex min-h-10 items-center gap-1 rounded-lg border px-2.5 py-1.5 text-[10px] font-extrabold transition',
                                    active
                                      ? option.active
                                      : 'border-slate-200 bg-white text-slate-600 hover:border-slate-300 hover:bg-slate-50 dark:border-white/15 dark:bg-white/5 dark:text-slate-300 dark:hover:bg-white/10',
                                  )}
                                >
                                  <Icon className="h-3 w-3" aria-hidden="true" />
                                  {option.label}
                                </button>
                              );
                            })}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                  <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 bg-slate-50/60 px-4 py-3 dark:border-white/10 dark:bg-white/[0.02]">
                    <div className="flex flex-wrap gap-1.5">
                      <Button type="button" size="sm" variant="ghost" onClick={() => markAll(session, 'present')} disabled={saving === session.id}>
                        <Check className="h-3.5 w-3.5" aria-hidden="true" />
                        All present
                      </Button>
                      <Button type="button" size="sm" variant="ghost" onClick={() => markAll(session, 'absent')} disabled={saving === session.id}>
                        <X className="h-3.5 w-3.5" aria-hidden="true" />
                        All absent
                      </Button>
                    </div>
                    <Button type="button" size="sm" onClick={() => save(session)} disabled={saving === session.id}>
                      {saving === session.id ? <Spinner /> : <Save className="h-3.5 w-3.5" aria-hidden="true" />}
                      {saving === session.id ? 'Saving…' : 'Save roll call'}
                    </Button>
                  </div>
                </>
              )}
            </article>
          );
        })}
      </div>

      <div className="rounded-2xl border border-dashed border-slate-300 bg-slate-50 p-3 dark:border-white/15 dark:bg-white/5">
        <p className="inline-flex items-center gap-1.5 text-[10px] font-extrabold uppercase tracking-wider text-slate-500 dark:text-slate-400">
          <Percent className="h-3 w-3" aria-hidden="true" />
          Attendance policy
        </p>
        <p className="mt-1 text-[11px] leading-relaxed text-slate-500 dark:text-slate-400">
          Late arrival counts as attended; excused absence stays out of the attended total. The campus
          requires at least 75% attendance. Students see their own percentage and history only.
        </p>
      </div>
    </section>
  );
}
