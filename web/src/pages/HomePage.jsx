import { Link } from 'react-router-dom';
import {
  ArrowRight,
  BadgeCheck,
  BriefcaseBusiness,
  CalendarDays,
  GraduationCap,
  Layers,
  MapPin,
  Sparkles,
  Target,
  Users,
} from 'lucide-react';
import { useApi } from '../lib/hooks';
import { formatDate, money, resolveImage } from '../lib/format';
import CourseCard from '../components/CourseCard';
import { Badge, Button, SectionHeading, Stat } from '../components/ui';

const features = [
  {
    icon: Layers,
    title: 'Two transparent fee tracks',
    body: 'Choose With Placements for recruiter drives and mock interviews, or Without Placements for core mastery and a verifiable certificate.',
  },
  {
    icon: Target,
    title: 'Live project mentorship',
    body: 'Every program ends in a capstone reviewed by working engineers, not slideware. You leave with a portfolio and a demo.',
  },
  {
    icon: BadgeCheck,
    title: 'Credentials that verify',
    body: 'Each certificate carries a CHARDHO credential ID that anyone — a recruiter, a parent — can confirm on this site.',
  },
  {
    icon: BriefcaseBusiness,
    title: 'Bengaluru & Hyderabad drives',
    body: 'Placement-track students interview with partner companies through virtual and on-campus drives each term.',
  },
];

const faqs = [
  {
    q: 'What is the difference between the two fee tracks?',
    a: 'Both tracks include the full syllabus, lab access, study notes and a verified certificate. The With Placements track adds recruiter drives, mock interviews, resume clinics and placement coordination.',
  },
  {
    q: 'Do I need a computer science degree?',
    a: 'No. Programs start from fundamentals. What matters is regular lab attendance and completing the weekly assignments. Graduates from any stream have completed our programs.',
  },
  {
    q: 'How do I pay the fee?',
    a: 'Enrollment on this site reserves a seat and records your preferred payment method. Fees are collected at the Hindupur campus after counselling — UPI, card or bank/EMI.',
  },
  {
    q: 'Are the certificates recognised?',
    a: 'Certificates are issued by Chardho LLP with a unique credential ID. Employers can verify any certificate on the Verify page in seconds.',
  },
];

export default function HomePage() {
  const courses = useApi('/api/courses');
  const announcements = useApi('/api/announcements');
  const list = courses.data || [];
  const featured = list.slice(0, 6);
  const tracks = list.slice(0, 4);

  return (
    <div className="relative overflow-hidden">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 h-[720px] bg-[radial-gradient(60%_60%_at_20%_0%,rgba(99,102,241,0.18),transparent_60%),radial-gradient(45%_45%_at_85%_10%,rgba(6,182,212,0.16),transparent_60%)] dark:bg-[radial-gradient(60%_60%_at_20%_0%,rgba(79,70,229,0.35),transparent_60%),radial-gradient(45%_45%_at_85%_10%,rgba(8,145,178,0.28),transparent_60%)]"
      />

      {/* Hero */}
      <section className="container-page relative pb-12 pt-7 sm:pb-16 sm:pt-10">
        <div className="grid gap-10 rounded-[28px] border border-slate-200/80 bg-white p-6 shadow-[var(--shadow-card)] sm:p-10 lg:grid-cols-12 lg:items-center lg:p-12 dark:border-white/10 dark:bg-ink-900">
        <div className="animate-fade-up space-y-6 lg:col-span-7">
          <span className="inline-flex items-center gap-2 rounded-full border border-brand-200 bg-white/80 px-3.5 py-1.5 text-[11px] font-extrabold text-brand-700 shadow-sm backdrop-blur dark:border-brand-500/30 dark:bg-white/5 dark:text-accent-300">
            <span className="relative flex h-2 w-2">
              <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-75" />
              <span className="relative inline-flex h-2 w-2 rounded-full bg-emerald-500" />
            </span>
            Hindupur’s career & software engineering campus
          </span>

          <h1 className="text-balance font-display text-4xl font-extrabold leading-[1.08] tracking-tight text-slate-900 sm:text-5xl lg:text-6xl dark:text-white">
            Launch a tech career from <span className="gradient-text">Hindupur</span>, built for the
            work that’s coming.
          </h1>

          <p className="max-w-2xl text-sm leading-relaxed text-slate-600 sm:text-base dark:text-slate-300">
            Full-Stack, AI, Data Analytics, Cyber Security, Cloud and Design programs taught in
            working labs by practising mentors — with placement drives, live capstones and
            certificates employers can verify.
          </p>

          <div className="flex flex-col gap-3 pt-2 sm:flex-row">
            <Button to="/guidance" size="lg" className="w-full sm:w-auto">
              <Sparkles className="h-4 w-4" aria-hidden="true" />
              Find my right course
            </Button>
            <Button to="/courses" variant="secondary" size="lg" className="w-full sm:w-auto">
              Explore courses & fees
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Button>
          </div>
          <Link
            to="/verify"
            className="inline-flex items-center gap-1.5 text-[11px] font-bold text-slate-500 transition hover:text-brand-600 dark:text-slate-400 dark:hover:text-accent-400"
          >
            <BadgeCheck className="h-3.5 w-3.5 text-gold-500" aria-hidden="true" />
            Already graduated? Verify a certificate
          </Link>

          <div className="flex flex-wrap items-center gap-x-8 gap-y-4 pt-4">
            {[
              [courses.loading ? '—' : String(list.length), 'Programs to explore'],
              ['2', 'Fee tracks'],
              ['1', 'Campus community'],
            ].map(([value, label]) => (
              <div key={label}>
                <p className="font-display text-xl font-extrabold text-slate-900 sm:text-2xl dark:text-white">
                  {value}
                </p>
                <p className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">{label}</p>
              </div>
            ))}
          </div>
        </div>

        <div className="animate-fade-up relative lg:col-span-5" style={{ animationDelay: '120ms' }}>
          <div className="absolute -inset-6 -z-10 rounded-[2.5rem] bg-gradient-to-br from-brand-500/15 via-accent-400/10 to-gold-400/15 blur-2xl" />
          <div className="card overflow-hidden">
            <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4 dark:border-white/10">
              <div>
                <p className="text-[10px] font-extrabold uppercase tracking-[0.18em] text-brand-600 dark:text-accent-400">
                  Explore your options
                </p>
                <h2 className="font-display text-base font-bold text-slate-900 dark:text-white">
                  Popular career tracks
                </h2>
              </div>
              <span className="rounded-full bg-emerald-500/10 px-2.5 py-1 text-[10px] font-extrabold text-emerald-700 dark:text-emerald-400">
                Programs
              </span>
            </div>

            <div className="divide-y divide-slate-100 dark:divide-white/5">
              {courses.loading &&
                Array.from({ length: 4 }).map((_, index) => (
                  <div key={index} className="flex items-center gap-3 p-4">
                    <div className="skeleton h-11 w-11 rounded-xl" />
                    <div className="flex-1 space-y-2">
                      <div className="skeleton h-3 w-2/3" />
                      <div className="skeleton h-2.5 w-1/3" />
                    </div>
                    <div className="skeleton h-3 w-14" />
                  </div>
                ))}
              {!courses.loading &&
                tracks.map((course) => (
                  <Link
                    key={course.id}
                    to={`/courses/${course.id}`}
                    className="flex items-center gap-3 p-4 transition hover:bg-slate-50 dark:hover:bg-white/5"
                  >
                    <img
                      src={resolveImage(course.image)}
                      alt=""
                      loading="lazy"
                      className="h-11 w-11 rounded-xl object-cover"
                    />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-xs font-extrabold text-slate-900 dark:text-white">
                        {course.title}
                      </p>
                      <p className="text-[10px] text-slate-500 dark:text-slate-400">
                        {course.duration} · {course.category}
                      </p>
                    </div>
                    <div className="text-right">
                      <p className="text-xs font-black text-emerald-600 dark:text-emerald-400">
                        {money(course.withPlacements)}
                      </p>
                      <p className="text-[10px] text-slate-400">no-placement {money(course.withoutPlacements)}</p>
                    </div>
                  </Link>
                ))}
            </div>

            <div className="border-t border-slate-100 p-4 dark:border-white/10">
              <Link
                to="/courses"
                className="flex items-center justify-center gap-2 rounded-xl bg-slate-900 px-4 py-2.5 text-xs font-extrabold text-white transition hover:bg-slate-800 dark:bg-white dark:text-ink-950 dark:hover:bg-slate-200"
              >
                Compare all programs
                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </Link>
            </div>
          </div>

          <div className="animate-float absolute -bottom-5 -left-3 hidden rounded-2xl border border-slate-200 bg-white px-3.5 py-2.5 shadow-xl sm:flex dark:border-white/10 dark:bg-ink-850">
            <div className="flex items-center gap-2">
              <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-gold-500/15 text-gold-600 dark:text-gold-400">
                <BadgeCheck className="h-4 w-4" aria-hidden="true" />
              </span>
              <div>
                <p className="text-[10px] font-extrabold text-slate-900 dark:text-white">
                  Verified credentials
                </p>
                <p className="text-[10px] text-slate-500 dark:text-slate-400">
                  Check any ID online
                </p>
              </div>
            </div>
          </div>
        </div>
        </div>
      </section>

      {/* Guidance */}
      <section className="container-page relative pb-8">
        <div className="relative overflow-hidden rounded-3xl border border-brand-500/20 bg-white p-5 shadow-sm dark:border-brand-500/25 dark:bg-ink-900 sm:p-6">
          <div
            aria-hidden="true"
            className="absolute inset-y-0 right-0 w-1/2 bg-[radial-gradient(60%_80%_at_100%_50%,rgba(6,182,212,0.12),transparent_70%)]"
          />
          <div className="relative grid gap-5 lg:grid-cols-12 lg:items-center">
            <div className="flex gap-3 lg:col-span-6">
              <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-brand-600 to-accent-500 text-white shadow-lg shadow-brand-600/20">
                <Sparkles className="h-5 w-5" aria-hidden="true" />
              </span>
              <div className="space-y-1">
                <p className="section-eyebrow">Personalised guidance</p>
                <h2 className="font-display text-lg font-bold tracking-tight text-slate-900 dark:text-white">
                  Which course is actually best for you in 2026?
                </h2>
                <p className="max-w-md text-[11px] leading-relaxed text-slate-500 dark:text-slate-400">
                  Five questions. We compare your interests, background and budget with live market demand, rank the
                  catalog, and let an advisor call you with the plan.
                </p>
              </div>
            </div>
            <div className="space-y-3 lg:col-span-6">
              <div className="flex flex-wrap gap-1.5">
                {[
                  ['software', 'I like building things'],
                  ['data-ai', 'Data & AI'],
                  ['design', 'Design & animation'],
                  ['security', 'Cyber security'],
                ].map(([interest, label]) => (
                  <Link
                    key={interest}
                    to={`/guidance?interest=${interest}`}
                    className="rounded-full border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-[10px] font-bold text-slate-600 transition hover:border-brand-300 hover:text-brand-700 dark:border-white/10 dark:bg-white/5 dark:text-slate-300 dark:hover:border-accent-400/40 dark:hover:text-accent-300"
                  >
                    {label}
                  </Link>
                ))}
              </div>
              <div className="flex flex-col gap-2 sm:flex-row">
                <Button to="/guidance" size="sm">
                  Start the 60-second fit check
                  <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                </Button>
                <Button to="/contact" variant="secondary" size="sm">
                  Talk to an advisor
                </Button>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Announcements */}
      <section className="container-page space-y-6 py-6">
        <SectionHeading
          eyebrow="Campus noticeboard"
          title="Latest batch & placement updates"
          description="What is happening at the Lakshmi Nagar campus this month."
          action={
            <Button to="/contact" variant="secondary" size="sm">
              Book a free lab demo
            </Button>
          }
        />
        <div className="grid gap-4 md:grid-cols-3">
          {announcements.loading &&
            Array.from({ length: 3 }).map((_, index) => (
              <div key={index} className="card space-y-3 p-5">
                <div className="skeleton h-4 w-20" />
                <div className="skeleton h-4 w-4/5" />
                <div className="skeleton h-3 w-full" />
                <div className="skeleton h-3 w-2/3" />
              </div>
            ))}
          {!announcements.loading &&
            (announcements.data || []).map((item) => (
              <article key={item.id} className="card card-hover flex flex-col gap-3 p-5">
                <div className="flex items-center justify-between gap-2">
                  <Badge tone={item.tag === 'Placements' ? 'success' : item.tag === 'Scholarship' ? 'gold' : 'brand'}>
                    {item.tag}
                  </Badge>
                  <span className="text-[10px] font-semibold text-slate-400">
                    {formatDate(item.createdAt)}
                  </span>
                </div>
                <h3 className="font-display text-sm font-bold leading-snug text-slate-900 dark:text-white">
                  {item.title}
                </h3>
                <p className="text-xs leading-relaxed text-slate-500 dark:text-slate-400">{item.body}</p>
              </article>
            ))}
        </div>
      </section>

      {/* Programs */}
      <section className="container-page space-y-8 py-14">
        <SectionHeading
          eyebrow="Programs"
          title="Career tracks with honest, dual fee options"
          description="Every program runs for six months in our Hindupur labs. Fees below are the full program cost — no hidden lab or exam charges."
          action={
            <Button to="/courses" variant="secondary" size="sm">
              All {list.length || 13} programs
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </Button>
          }
        />
        <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
          {courses.loading &&
            Array.from({ length: 6 }).map((_, index) => (
              <div key={index} className="card overflow-hidden">
                <div className="skeleton h-44 w-full rounded-none" />
                <div className="space-y-3 p-5">
                  <div className="skeleton h-4 w-2/3" />
                  <div className="skeleton h-3 w-full" />
                  <div className="skeleton h-10 w-full" />
                </div>
              </div>
            ))}
          {!courses.loading && featured.map((course) => <CourseCard key={course.id} course={course} />)}
        </div>
        {courses.error && (
          <p className="rounded-2xl bg-rose-500/10 px-4 py-3 text-xs font-semibold text-rose-700 dark:text-rose-300">
            {courses.error.message}
          </p>
        )}
        {!courses.loading && !courses.error && !list.length && (
          <p className="text-center text-sm text-slate-500">Course catalog is being updated. Please check back soon.</p>
        )}
      </section>

      {/* Why */}
      <section className="border-y border-slate-200 bg-white/70 dark:border-white/10 dark:bg-white/[0.02]">
        <div className="container-page space-y-10 py-16">
          <SectionHeading
            eyebrow="Why Chardho"
            title="A campus built around outcomes, not brochures"
            description="Small batches, working mentors and transparent fees — the things that actually decide whether you get hired."
            align="center"
          />
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {features.map((feature) => {
              const Icon = feature.icon;
              return (
                <article key={feature.title} className="card card-hover space-y-3 p-6">
                  <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-gradient-to-br from-brand-600 to-accent-500 text-white shadow-lg shadow-brand-600/20">
                    <Icon className="h-5 w-5" aria-hidden="true" />
                  </span>
                  <h3 className="font-display text-sm font-bold text-slate-900 dark:text-white">
                    {feature.title}
                  </h3>
                  <p className="text-xs leading-relaxed text-slate-500 dark:text-slate-400">{feature.body}</p>
                </article>
              );
            })}
          </div>

          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <Stat label="Active programs" value={list.length || '—'} hint="Across 6 categories" icon={GraduationCap} />
            <Stat label="Mentors on campus" value="9" hint="Practising engineers" icon={Users} />
            <Stat label="Live capstones" value="100%" hint="Every program" icon={Layers} />
            <Stat label="Campus" value="Hindupur" hint="Lakshmi Nagar" icon={MapPin} />
          </div>
        </div>
      </section>

      {/* FAQ */}
      <section className="container-page grid gap-8 py-16 lg:grid-cols-12">
        <div className="lg:col-span-4">
          <SectionHeading
            eyebrow="Admissions"
            title="Questions families ask us"
            description="Speak to the admissions desk any weekday between 9 AM and 7 PM."
          />
          <div className="mt-5 flex flex-col gap-2">
            <Button href="tel:+919492620142" size="sm" className="w-full sm:w-auto">
              <CalendarDays className="h-4 w-4" aria-hidden="true" />
              Call +91 94926 20142
            </Button>
            <Button to="/contact" variant="secondary" size="sm" className="w-full sm:w-auto">
              Request a counselling call
            </Button>
          </div>
        </div>
        <div className="space-y-3 lg:col-span-8">
          {faqs.map((faq) => (
            <details
              key={faq.q}
              className="group card overflow-hidden px-5 py-4 [&_summary::-webkit-details-marker]:hidden"
            >
              <summary className="flex cursor-pointer list-none items-center justify-between gap-4 text-sm font-bold text-slate-900 dark:text-white">
                {faq.q}
                <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-slate-100 text-slate-500 transition group-open:rotate-45 dark:bg-white/10 dark:text-slate-300">
                  +
                </span>
              </summary>
              <p className="mt-3 text-xs leading-relaxed text-slate-500 dark:text-slate-400">{faq.a}</p>
            </details>
          ))}
        </div>
      </section>

      {/* CTA */}
      <section className="container-page pb-16">
        <div className="relative overflow-hidden rounded-[2rem] bg-gradient-to-br from-ink-900 via-brand-900 to-ink-900 px-6 py-12 text-white shadow-2xl sm:px-12">
          <div
            aria-hidden="true"
            className="absolute inset-0 opacity-30"
            style={{
              background:
                'radial-gradient(60% 80% at 80% 20%, rgba(34,211,238,0.5), transparent 60%), radial-gradient(50% 70% at 10% 90%, rgba(245,158,11,0.35), transparent 60%)',
            }}
          />
          <div className="relative flex flex-col items-start justify-between gap-6 lg:flex-row lg:items-center">
            <div className="max-w-2xl space-y-3">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-1 text-[10px] font-extrabold uppercase tracking-[0.18em] text-accent-300">
                <Sparkles className="h-3 w-3" aria-hidden="true" />
                Next batch starts Monday
              </span>
              <h2 className="font-display text-2xl font-extrabold tracking-tight sm:text-3xl">
                Visit the Hindupur campus and sit in a live lab.
              </h2>
              <p className="text-sm text-slate-200">
                Twenty workstations per lab, morning and evening batches.{' '}
                <Link to="/timetable" className="font-bold text-accent-300 underline decoration-accent-400/50 underline-offset-2 hover:text-white">
                  See the weekly class timetable
                </Link>{' '}
                and book a free demo session to watch the projects current students are shipping.
              </p>
            </div>
            <div className="flex w-full flex-col gap-2 sm:w-auto sm:flex-row">
              <Button to="/contact" variant="gold" size="lg">
                Book a campus visit
              </Button>
              <Button
                to="/courses"
                variant="secondary"
                size="lg"
                className="border-white/20 bg-white/5 text-white hover:border-white/40 hover:text-white"
              >
                Browse programs
              </Button>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
