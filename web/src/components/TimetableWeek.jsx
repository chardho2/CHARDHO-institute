import { CalendarDays, Clock3, MapPin } from 'lucide-react';
import { dayLabel, formatTime, groupSessionsByBatch } from '../lib/timetable';
import { Badge } from './ui';

/**
 * Weekly timetable grouped by Morning / Evening / Weekend batch. Used on the
 * public course page, the timetable page and the student/faculty portals.
 */
export default function TimetableWeek({
  sessions = [],
  showCourse = true,
  showStatus = false,
  emptyMessage = null,
}) {
  const groups = groupSessionsByBatch(sessions);

  if (!groups.length) {
    return emptyMessage ? (
      <div className="rounded-2xl border border-dashed border-slate-300 bg-slate-50/70 px-5 py-6 text-center text-xs leading-relaxed text-slate-500 dark:border-white/15 dark:bg-white/[0.02] dark:text-slate-400">
        {emptyMessage}
      </div>
    ) : null;
  }

  return (
    <div className="space-y-3">
      {groups.map(({ batch, sessions: batchSessions }) => (
        <section
          key={batch}
          className="overflow-hidden rounded-2xl border border-slate-200 bg-white dark:border-white/10 dark:bg-white/[0.03]"
        >
          <header className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 bg-slate-50/80 px-4 py-2.5 dark:border-white/10 dark:bg-white/5">
            <div className="flex items-center gap-2">
              <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-brand-500/10 text-brand-700 dark:text-accent-300">
                <CalendarDays className="h-3.5 w-3.5" aria-hidden="true" />
              </span>
              <h3 className="text-xs font-extrabold text-slate-900 dark:text-white">
                {batch} batch
              </h3>
            </div>
            <p className="text-[10px] font-bold uppercase tracking-wide text-slate-500 dark:text-slate-400">
              {batchSessions.length} class{batchSessions.length === 1 ? '' : 'es'} / week · IST
            </p>
          </header>

          <ul className="divide-y divide-slate-100 dark:divide-white/5">
            {batchSessions.map((session) => (
              <li
                key={session.id}
                className="grid gap-2 px-4 py-3 sm:grid-cols-[5.5rem_1fr_auto] sm:items-center sm:gap-4"
              >
                <div>
                  <p className="text-xs font-extrabold text-slate-900 dark:text-white">
                    {dayLabel(session.dayOfWeek, true)}
                  </p>
                  <p className="inline-flex items-center gap-1 text-[10px] font-semibold text-brand-700 dark:text-accent-300">
                    <Clock3 className="h-3 w-3" aria-hidden="true" />
                    {formatTime(session.startTime)}
                  </p>
                </div>
                <div className="min-w-0">
                  <p className="text-xs font-bold text-slate-800 dark:text-slate-100">
                    {session.title}
                  </p>
                  <p className="text-[10px] text-slate-500 dark:text-slate-400">
                    {showCourse && session.courseTitle ? `${session.courseTitle} · ` : ''}
                    {formatTime(session.startTime)} – {formatTime(session.endTime)}
                  </p>
                </div>
                <div className="flex items-center gap-2 sm:justify-end">
                  <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2 py-1 text-[10px] font-bold text-slate-600 dark:bg-white/10 dark:text-slate-300">
                    <MapPin className="h-3 w-3" aria-hidden="true" />
                    {session.room}
                  </span>
                  {showStatus && !session.isPublished && <Badge tone="gold">Draft</Badge>}
                </div>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}
