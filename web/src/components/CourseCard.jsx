import { Link } from 'react-router-dom';
import { ArrowUpRight, Clock, UserRound } from 'lucide-react';
import { money, resolveImage } from '../lib/format';
import { Badge } from './ui';

export default function CourseCard({ course }) {
  return (
    <article className="card card-hover group flex flex-col overflow-hidden">
      <Link
        to={`/courses/${course.id}`}
        className="relative block h-48 overflow-hidden bg-slate-900"
        aria-label={`View ${course.title}`}
      >
        <img
          src={resolveImage(course.image)}
          alt=""
          loading="lazy"
          className="h-full w-full object-cover opacity-90 transition duration-700 group-hover:scale-105"
        />
        <span className="absolute inset-0 bg-gradient-to-t from-slate-950/85 via-slate-950/25 to-transparent" />
        <span className="absolute left-3 top-3 flex flex-wrap gap-1.5">
          <Badge tone="accent" className="bg-slate-950/70 text-accent-300 ring-white/10 backdrop-blur">
            {course.category}
          </Badge>
        </span>
        <span className="absolute right-3 top-3 inline-flex items-center gap-1 rounded-full bg-gold-500 px-2.5 py-1 text-[10px] font-extrabold text-slate-950">
          <Clock className="h-3 w-3" aria-hidden="true" />
          {course.duration}
        </span>
        <span className="absolute inset-x-4 bottom-3 flex items-center gap-1.5 text-[11px] font-semibold text-slate-200">
          <UserRound className="h-3 w-3" aria-hidden="true" />
          {course.instructor}
        </span>
      </Link>

      <div className="flex flex-1 flex-col gap-4 p-5 sm:p-6">
        <div className="space-y-2">
          <h3 className="font-display text-base font-bold leading-snug text-slate-900 dark:text-white">
            <Link to={`/courses/${course.id}`} className="transition group-hover:text-brand-700 dark:group-hover:text-accent-300">
              {course.title}
            </Link>
          </h3>
          <p className="line-clamp-2 text-xs leading-relaxed text-slate-500 dark:text-slate-400">
            {course.summary}
          </p>
        </div>

        <div className="mt-auto space-y-2">
          <Link
            to={`/courses/${course.id}`}
            state={{ track: 'With Placements' }}
            className="flex items-center justify-between min-h-11 rounded-xl border border-emerald-500/25 bg-emerald-500/5 px-3 py-2 transition hover:border-emerald-500/50 hover:bg-emerald-500/10"
          >
            <span className="text-[10px] font-extrabold uppercase tracking-wide text-emerald-700 dark:text-emerald-400">
              With placements
            </span>
            <span className="text-sm font-black text-emerald-700 dark:text-emerald-300">
              {money(course.withPlacements)}
            </span>
          </Link>
          <Link
            to={`/courses/${course.id}`}
            state={{ track: 'Without Placements' }}
            className="flex items-center justify-between min-h-11 rounded-xl border border-slate-200 px-3 py-2 transition hover:border-brand-300 hover:bg-slate-50 dark:border-white/10 dark:hover:border-brand-500/40 dark:hover:bg-white/5"
          >
            <span className="text-[10px] font-extrabold uppercase tracking-wide text-slate-600 dark:text-slate-300">
              Without placements
            </span>
            <span className="text-sm font-black text-slate-900 dark:text-white">
              {money(course.withoutPlacements)}
            </span>
          </Link>
        </div>

        <Link
          to={`/courses/${course.id}`}
          className="inline-flex items-center gap-1.5 pt-1 text-xs font-extrabold text-brand-700 transition hover:gap-2.5 dark:text-accent-300"
        >
          View syllabus & fees
          <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
        </Link>
      </div>
    </article>
  );
}
