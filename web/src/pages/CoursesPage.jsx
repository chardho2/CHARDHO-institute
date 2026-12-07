import { useMemo, useState } from 'react';
import { Search, SlidersHorizontal } from 'lucide-react';
import { useApi, useDebounced } from '../lib/hooks';
import CourseCard from '../components/CourseCard';
import { Button, EmptyState, Input } from '../components/ui';
import { cx } from '../lib/format';

const categoryOrder = ['All', 'Development', 'Data', 'Core CS', 'Marketing', 'Animation', 'Security'];

export default function CoursesPage() {
  const { data, loading, error } = useApi('/api/courses');
  const [category, setCategory] = useState('All');
  const [query, setQuery] = useState('');
  const search = useDebounced(query, 200);

  const courses = data || [];

  const categories = useMemo(() => {
    const found = Array.from(new Set(courses.map((course) => course.category)));
    return categoryOrder.filter((name) => name === 'All' || found.includes(name));
  }, [courses]);

  const filtered = useMemo(() => {
    const needle = search.trim().toLowerCase();
    return courses.filter((course) => {
      const matchesCategory = category === 'All' || course.category === category;
      const matchesSearch =
        !needle ||
        course.title.toLowerCase().includes(needle) ||
        course.summary.toLowerCase().includes(needle) ||
        course.instructor.toLowerCase().includes(needle);
      return matchesCategory && matchesSearch;
    });
  }, [courses, category, search]);

  return (
    <div className="container-page space-y-8 py-10 sm:py-14">
      <div className="grid gap-6 lg:grid-cols-12 lg:items-end">
        <div className="space-y-3 lg:col-span-8">
          <p className="section-eyebrow">Programs & fees</p>
          <h1 className="text-balance font-display text-3xl font-extrabold tracking-tight text-slate-900 sm:text-4xl dark:text-white">
            Choose the program — and the fee track — that fits your goal.
          </h1>
          <p className="max-w-2xl text-sm leading-relaxed text-slate-600 dark:text-slate-400">
            Six-month, lab-first programs in Hindupur. Every fee below is the complete program cost,
            including study material and your verified certificate.
          </p>
        </div>
        <div className="lg:col-span-4">
          <label htmlFor="course-search" className="sr-only">
            Search programs
          </label>
          <div className="relative">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" aria-hidden="true" />
            <Input
              id="course-search"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Search by program, mentor or topic"
              className="pl-10"
            />
          </div>
        </div>
      </div>

      <div className="flex flex-col gap-3 border-y border-slate-200 py-4 sm:flex-row sm:items-center sm:justify-between dark:border-white/10">
        <div className="flex items-center gap-2 overflow-x-auto pb-1 scrollbar-none" role="tablist" aria-label="Program categories">
          <SlidersHorizontal className="h-4 w-4 shrink-0 text-slate-400" aria-hidden="true" />
          {categories.map((name) => (
            <button
              key={name}
              type="button"
              role="tab"
              aria-selected={category === name}
              onClick={() => setCategory(name)}
              className={cx(
                'shrink-0 rounded-xl px-3.5 py-2 text-xs font-extrabold transition',
                category === name
                  ? 'bg-brand-600 text-white shadow-md shadow-brand-600/25'
                  : 'bg-slate-100 text-slate-600 hover:bg-slate-200 dark:bg-white/5 dark:text-slate-300 dark:hover:bg-white/10',
              )}
            >
              {name}
            </button>
          ))}
        </div>
        <p className="text-xs font-semibold text-slate-500 dark:text-slate-400">
          {loading ? 'Loading programs…' : `${filtered.length} of ${courses.length} programs`}
        </p>
      </div>

      {error && (
        <div className="rounded-2xl border border-rose-500/30 bg-rose-500/10 px-4 py-3 text-sm font-semibold text-rose-700 dark:text-rose-300">
          {error.message}
        </div>
      )}

      {loading && (
        <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
          {Array.from({ length: 6 }).map((_, index) => (
            <div key={index} className="card overflow-hidden">
              <div className="skeleton h-44 w-full rounded-none" />
              <div className="space-y-3 p-5">
                <div className="skeleton h-4 w-2/3" />
                <div className="skeleton h-3 w-full" />
                <div className="skeleton h-10 w-full" />
                <div className="skeleton h-10 w-full" />
              </div>
            </div>
          ))}
        </div>
      )}

      {!loading && !error && filtered.length > 0 && (
        <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
          {filtered.map((course) => (
            <CourseCard key={course.id} course={course} />
          ))}
        </div>
      )}

      {!loading && !error && filtered.length === 0 && (
        <EmptyState
          icon={Search}
          title="No programs match that search"
          description="Try a different keyword or clear the category filter to see every program on campus."
          action={
            <Button
              variant="secondary"
              size="sm"
              onClick={() => {
                setQuery('');
                setCategory('All');
              }}
            >
              Reset filters
            </Button>
          }
        />
      )}
    </div>
  );
}
