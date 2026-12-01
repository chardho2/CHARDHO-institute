import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowUpRight,
  CalendarDays,
  Clock3,
  MapPin,
  Search,
  Sparkles,
} from 'lucide-react';
import { useApi } from '../lib/hooks';
import { BATCHES, dayLabel, sortSessions } from '../lib/timetable';
import { Badge, Button, EmptyState, Input, Spinner } from '../components/ui';
import TimetableWeek from '../components/TimetableWeek';

export default function TimetablePage() {
  const { data, loading, error } = useApi('/api/timetable');
  const [batch, setBatch] = useState('All');
  const [query, setQuery] = useState('');

  const rows = data || [];
  const courses = useMemo(() => {
    const needle = query.trim().toLowerCase();
    const filtered = sortSessions(rows)
      .filter((session) => batch === 'All' || session.batch === batch)
      .filter((session) => (
        !needle
        || String(session.courseTitle || '').toLowerCase().includes(needle)
        || String(session.instructor || '').toLowerCase().includes(needle)
        || String(session.title || '').toLowerCase().includes(needle)
      ));

    const map = new Map();
    for (const session of filtered) {
      const entry = map.get(session.courseId) || {
        courseId: session.courseId,
        courseTitle: session.courseTitle,
        instructor: session.instructor,
        sessions: [],
      };
      entry.sessions.push(session);
      map.set(session.courseId, entry);
    }
    return [...map.values()];
  }, [rows, batch, query]);

  return (
    <div className="relative overflow-hidden">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 h-[26rem] bg-[radial-gradient(50%_60%_at_50%_0%,rgba(99,102,241,0.14),transparent_65%),radial-gradient(40%_50%_at_82%_5%,rgba(245,158,11,0.12),transparent_60%)]"
      />
      <div className="container-page relative space-y-8 py-10 sm:py-14">
        <div className="mx-auto max-w-3xl space-y-4 text-center">
          <span className="inline-flex items-center gap-2 rounded-full border border-brand-500/25 bg-brand-500/10 px-3.5 py-1.5 text-[10px] font-extrabold uppercase tracking-[0.18em] text-brand-700 dark:text-accent-300">
            <CalendarDays className="h-3.5 w-3.5" aria-hidden="true" />
            Weekly class timetable
          </span>
          <h1 className="text-balance font-display text-3xl font-extrabold tracking-tight text-slate-900 sm:text-4xl dark:text-white">
            Know exactly when your batch meets.
          </h1>
          <p className="mx-auto max-w-2xl text-sm leading-relaxed text-slate-600 dark:text-slate-400">
            Morning and evening batches run on fixed weekdays at the Hindupur campus. Times below
            are campus IST; your joining slip confirms the batch assigned to you.
          </p>
          <div className="flex flex-wrap items-center justify-center gap-3 text-[10px] font-extrabold uppercase tracking-wide text-slate-500 dark:text-slate-400">
            <span className="inline-flex items-center gap-1.5">
              <Clock3 className="h-3.5 w-3.5 text-brand-600 dark:text-accent-400" />
              Morning &amp; evening
            </span>
            <span className="inline-flex items-center gap-1.5">
              <MapPin className="h-3.5 w-3.5 text-brand-600 dark:text-accent-400" />
              On-campus labs
            </span>
            <span className="inline-flex items-center gap-1.5">
              <Sparkles className="h-3.5 w-3.5 text-gold-500" />
              20 seats per lab
            </span>
          </div>
        </div>

        <div className="mx-auto flex max-w-4xl flex-col gap-3 rounded-2xl border border-slate-200 bg-white/80 p-3 dark:border-white/10 dark:bg-white/[0.03] sm:flex-row sm:items-center">
          <div className="relative flex-1">
            <Search
              className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
              aria-hidden="true"
            />
            <label htmlFor="timetable-search" className="sr-only">Search programs</label>
            <Input
              id="timetable-search"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Search program, mentor or class"
              className="pl-9"
            />
          </div>
          <div className="flex flex-wrap gap-1.5" role="tablist" aria-label="Filter by batch">
            {['All', ...BATCHES].map((option) => (
              <button
                key={option}
                type="button"
                role="tab"
                aria-selected={batch === option}
                onClick={() => setBatch(option)}
                className={`rounded-xl px-3 py-2 text-[11px] font-extrabold transition ${
                  batch === option
                    ? 'bg-slate-900 text-white dark:bg-white dark:text-ink-950'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200 dark:bg-white/5 dark:text-slate-300'
                }`}
              >
                {option}
              </button>
            ))}
          </div>
        </div>

        {loading && (
          <div className="mx-auto max-w-4xl space-y-3">
            {Array.from({ length: 3 }).map((_, index) => (
              <div key={index} className="skeleton h-44" />
            ))}
          </div>
        )}

        {error && (
          <div className="mx-auto max-w-xl rounded-2xl border border-rose-500/30 bg-rose-500/10 px-4 py-3 text-sm font-semibold text-rose-700 dark:text-rose-300">
            {error.message}
          </div>
        )}

        {!loading && !error && courses.length === 0 && (
          <div className="mx-auto max-w-xl">
            <EmptyState
              icon={CalendarDays}
              title="No classes match that search"
              description="Clear the search or choose All batches to see every published timetable."
              action={<Button size="sm" onClick={() => { setQuery(''); setBatch('All'); }}>Show all classes</Button>}
            />
          </div>
        )}

        {!loading && !error && courses.length > 0 && (
          <div className="mx-auto max-w-4xl space-y-5">
            <p className="text-center text-[11px] font-semibold text-slate-500 dark:text-slate-400">
              Showing {courses.length} program{courses.length === 1 ? '' : 's'} ·{' '}
              {courses.reduce((total, course) => total + course.sessions.length, 0)} weekly classes
            </p>
            {courses.map((course) => (
              <section key={course.courseId} className="card space-y-4 p-5 sm:p-6">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">
                      {course.courseTitle}
                    </h2>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400">
                      Lead mentor {course.instructor} · {course.sessions.length} classes per week
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <Badge tone="brand">IST</Badge>
                    <Link
                      to={`/courses/${course.courseId}`}
                      className="inline-flex items-center gap-1 text-[11px] font-extrabold text-brand-600 transition hover:gap-2 dark:text-accent-400"
                    >
                      Course details
                      <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
                    </Link>
                  </div>
                </div>
                <TimetableWeek sessions={course.sessions} showCourse={false} />
              </section>
            ))}

            <div className="rounded-2xl border border-slate-200 bg-white/60 px-5 py-4 text-center text-[11px] leading-relaxed text-slate-500 dark:border-white/10 dark:bg-white/[0.03] dark:text-slate-400">
              <p>
                Timetable changes and lab swaps are announced by your mentor. Need a different batch?{' '}
                <Link to="/contact" className="font-bold text-brand-600 dark:text-accent-400">
                  Talk to the admissions desk
                </Link>{' '}
                or call +91 94926 20142.
              </p>
              <p className="mt-1 text-slate-400 dark:text-slate-500">
                Weekday schedule shown as {dayLabel(1)} – {dayLabel(6)}; Sunday is reserved for
                placement drives and make-up labs.
              </p>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
