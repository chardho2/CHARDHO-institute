import { useEffect, useState } from 'react';
import { Link, useLocation, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  BadgeCheck,
  CalendarDays,
  CheckCircle2,
  Download,
  GraduationCap,
  Layers,
  UserRound,
} from 'lucide-react';
import { useApi } from '../lib/hooks';
import { cx, money, resolveImage } from '../lib/format';
import { downloadSyllabus } from '../lib/pdf';
import { Badge, Button, EmptyState, Spinner } from '../components/ui';
import EnrollModal from '../components/EnrollModal';
import TimetableWeek from '../components/TimetableWeek';
import { useToast } from '../context/ToastProvider';

export default function CourseDetailPage() {
  const { courseId } = useParams();
  const location = useLocation();
  const { push } = useToast();
  const { data: course, loading, error } = useApi(`/api/courses/${courseId}`);
  const related = useApi('/api/courses');
  const [track, setTrack] = useState(location.state?.track || 'With Placements');
  const [enrollOpen, setEnrollOpen] = useState(false);
  const [downloading, setDownloading] = useState(false);

  useEffect(() => {
    if (location.state?.track) setTrack(location.state.track);
  }, [location.state]);

  if (loading) {
    return (
      <div className="container-page space-y-6 py-14">
        <div className="skeleton h-4 w-40" />
        <div className="skeleton h-64 w-full rounded-3xl" />
        <div className="skeleton h-4 w-2/3" />
      </div>
    );
  }

  if (error || !course) {
    return (
      <div className="container-page py-16">
        <EmptyState
          icon={GraduationCap}
          title="That program is not available"
          description={error?.message || 'It may have been archived. Browse the live catalog to see current programs.'}
          action={<Button to="/courses">Back to programs</Button>}
        />
      </div>
    );
  }

  const fee = track === 'With Placements' ? course.withPlacements : course.withoutPlacements;
  const others = (related.data || []).filter((item) => item.id !== course.id).slice(0, 3);

  const handleSyllabus = async () => {
    setDownloading(true);
    try {
      await downloadSyllabus(course, track);
      push('Syllabus PDF downloaded.', 'success');
    } catch {
      push('Could not build the PDF in this browser.', 'error');
    } finally {
      setDownloading(false);
    }
  };

  return (
    <div className="container-page space-y-10 py-8 sm:py-12">
      <Link
        to="/courses"
        className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-500 transition hover:text-brand-600 dark:text-slate-400 dark:hover:text-accent-400"
      >
        <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
        All programs
      </Link>

      <div className="grid gap-8 lg:grid-cols-12">
        <div className="space-y-8 lg:col-span-7">
          <div className="space-y-4">
            <div className="flex flex-wrap items-center gap-2">
              <Badge tone="brand">{course.category}</Badge>
              <Badge tone="gold">{course.duration}</Badge>
              <Badge tone="slate">Certificate included</Badge>
            </div>
            <h1 className="text-balance font-display text-3xl font-extrabold tracking-tight text-slate-900 sm:text-4xl dark:text-white">
              {course.title}
            </h1>
            <p className="text-sm leading-relaxed text-slate-600 dark:text-slate-400">{course.summary}</p>
            <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-xs text-slate-500 dark:text-slate-400">
              <span className="inline-flex items-center gap-1.5">
                <UserRound className="h-3.5 w-3.5" aria-hidden="true" />
                Lead mentor {course.instructor}
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Layers className="h-3.5 w-3.5" aria-hidden="true" />
                {course.modules.length} modules
              </span>
              <span className="inline-flex items-center gap-1.5">
                <CalendarDays className="h-3.5 w-3.5" aria-hidden="true" />
                Morning & evening batches
              </span>
            </div>
          </div>

          <div className="overflow-hidden rounded-3xl border border-slate-200 dark:border-white/10">
            <img
              src={resolveImage(course.image)}
              alt={course.title}
              className="h-64 w-full object-cover sm:h-80"
            />
          </div>

          <section className="space-y-3">
            <div>
              <h2 className="font-display text-xl font-bold text-slate-900 dark:text-white">
                Class timings
              </h2>
              <p className="mt-1 text-xs leading-relaxed text-slate-500 dark:text-slate-400">
                Weekly recurring schedule at the Hindupur campus. Confirm your assigned batch with
                the admissions desk; times are IST.
              </p>
            </div>
            <TimetableWeek
              sessions={course.timetable || []}
              showCourse={false}
              emptyMessage="Batch timings for this program are confirmed at counselling. Call +91 94926 20142 to check the next start date."
            />
          </section>

          <section className="space-y-4">
            <h2 className="font-display text-xl font-bold text-slate-900 dark:text-white">Syllabus</h2>
            <ol className="space-y-3">
              {course.modules.map((module, index) => (
                <li key={`${index}-${module}`} className="card flex gap-4 p-4">
                  <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-brand-500/10 text-xs font-extrabold text-brand-700 dark:text-accent-300">
                    {String(index + 1).padStart(2, '0')}
                  </span>
                  <p className="text-xs font-semibold leading-relaxed text-slate-700 dark:text-slate-300">
                    {module}
                  </p>
                </li>
              ))}
            </ol>
            <Button variant="secondary" size="sm" onClick={handleSyllabus} disabled={downloading}>
              {downloading ? <Spinner /> : <Download className="h-4 w-4" aria-hidden="true" />}
              {downloading ? 'Preparing PDF…' : 'Download syllabus PDF'}
            </Button>
          </section>

          <section className="card space-y-3 p-5">
            <div className="flex items-center gap-2">
              <BadgeCheck className="h-5 w-5 text-gold-500" aria-hidden="true" />
              <h2 className="font-display text-base font-bold text-slate-900 dark:text-white">
                A certificate that verifies
              </h2>
            </div>
            <p className="text-xs leading-relaxed text-slate-500 dark:text-slate-400">
              On completion you receive a Chardho credential with a unique ID. Recruiters can confirm
              it instantly on the public{' '}
              <Link to="/verify" className="font-bold text-brand-600 underline-offset-2 hover:underline dark:text-accent-400">
                verification page
              </Link>
              .
            </p>
          </section>
        </div>

        <aside className="space-y-4 lg:col-span-5">
          <div className="card sticky top-28 space-y-5 p-5 sm:p-6">
            <div>
              <p className="text-[10px] font-extrabold uppercase tracking-[0.18em] text-brand-600 dark:text-accent-400">
                Fee tracks
              </p>
              <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">
                Pick how you want to finish
              </h2>
            </div>

            <div className="space-y-2">
              {[
                {
                  id: 'With Placements',
                  amount: course.withPlacements,
                  perks: ['Recruiter drives', 'Mock interviews', 'Resume clinics'],
                },
                {
                  id: 'Without Placements',
                  amount: course.withoutPlacements,
                  perks: ['Full syllabus', 'Study notes', 'Verified certificate'],
                },
              ].map((option) => {
                const selected = track === option.id;
                return (
                  <button
                    type="button"
                    key={option.id}
                    onClick={() => setTrack(option.id)}
                    aria-pressed={selected}
                    className={cx(
                      'w-full rounded-2xl border-2 p-4 text-left transition',
                      selected
                        ? 'border-emerald-500 bg-emerald-500/10'
                        : 'border-slate-200 hover:border-slate-300 dark:border-white/10 dark:hover:border-white/20',
                    )}
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <p className="text-xs font-extrabold text-slate-900 dark:text-white">{option.id}</p>
                        <p className="mt-0.5 text-[10px] text-slate-500 dark:text-slate-400">
                          {option.perks.join(' · ')}
                        </p>
                      </div>
                      <div className="flex items-center gap-2">
                        <span className="text-sm font-black text-slate-900 dark:text-white">
                          {money(option.amount)}
                        </span>
                        <span
                          className={cx(
                            'flex h-4 w-4 items-center justify-center rounded-full border',
                            selected ? 'border-emerald-500 bg-emerald-500 text-white' : 'border-slate-300',
                          )}
                        >
                          {selected && <CheckCircle2 className="h-3 w-3" aria-hidden="true" />}
                        </span>
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>

            <div className="flex items-center justify-between rounded-2xl bg-slate-50 px-4 py-3 dark:bg-white/5">
              <span className="text-xs font-bold text-slate-500 dark:text-slate-400">Total payable</span>
              <span className="font-display text-xl font-black text-brand-700 dark:text-accent-300">
                {money(fee)}
              </span>
            </div>

            <Button className="w-full" size="lg" onClick={() => setEnrollOpen(true)}>
              Reserve a seat
            </Button>
            <Button href="tel:+919492620142" variant="secondary" className="w-full">
              Ask a question · +91 94926 20142
            </Button>
            <p className="text-center text-[10px] leading-relaxed text-slate-400">
              No online payment. The admissions desk confirms your batch and fee collection at the
              Hindupur campus.
            </p>
          </div>
        </aside>
      </div>

      {others.length > 0 && (
        <section className="space-y-4 pt-4">
          <h2 className="font-display text-xl font-bold text-slate-900 dark:text-white">Other programs</h2>
          <div className="grid gap-4 sm:grid-cols-3">
            {others.map((item) => (
              <Link
                key={item.id}
                to={`/courses/${item.id}`}
                className="card card-hover flex items-center gap-3 p-4"
              >
                <img src={resolveImage(item.image)} alt="" loading="lazy" className="h-12 w-12 rounded-xl object-cover" />
                <div className="min-w-0">
                  <p className="truncate text-xs font-extrabold text-slate-900 dark:text-white">{item.title}</p>
                  <p className="text-[10px] text-slate-500 dark:text-slate-400">
                    {item.duration} · {money(item.withPlacements)}
                  </p>
                </div>
              </Link>
            ))}
          </div>
        </section>
      )}

      <EnrollModal
        course={course}
        open={enrollOpen}
        onClose={() => setEnrollOpen(false)}
        initialTrack={track}
      />
    </div>
  );
}
