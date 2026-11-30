import { useApi } from '../lib/hooks';
import { Avatar, Badge, Button, EmptyState, SectionHeading } from '../components/ui';
import { BriefcaseBusiness, GraduationCap, Sparkles, Users } from 'lucide-react';

export default function FacultyPage() {
  const { data, loading, error } = useApi('/api/faculty');
  const faculty = data || [];

  return (
    <div className="container-page space-y-10 py-10 sm:py-14">
      <div className="grid gap-6 lg:grid-cols-12 lg:items-end">
        <div className="space-y-3 lg:col-span-8">
          <p className="section-eyebrow">Faculty directory</p>
          <h1 className="text-balance font-display text-3xl font-extrabold tracking-tight text-slate-900 sm:text-4xl dark:text-white">
            Practising engineers, not guest lecturers.
          </h1>
          <p className="max-w-2xl text-sm leading-relaxed text-slate-600 dark:text-slate-400">
            Our mentors ship production software, secure real systems and analyse live data. They
            teach in the same lab where you build your capstone.
          </p>
        </div>
        <div className="grid grid-cols-3 gap-3 lg:col-span-4">
          {[
            { icon: Users, value: faculty.length || '9', label: 'Mentors' },
            { icon: BriefcaseBusiness, value: '5+', label: 'Avg. years' },
            { icon: GraduationCap, value: '100%', label: 'Lab-first' },
          ].map((item) => {
            const Icon = item.icon;
            return (
              <div key={item.label} className="card p-3 text-center">
                <Icon className="mx-auto h-4 w-4 text-brand-600 dark:text-accent-400" aria-hidden="true" />
                <p className="mt-2 font-display text-lg font-extrabold text-slate-900 dark:text-white">
                  {item.value}
                </p>
                <p className="text-[10px] font-bold uppercase tracking-wide text-slate-400">{item.label}</p>
              </div>
            );
          })}
        </div>
      </div>

      {error && (
        <p className="rounded-2xl border border-rose-500/30 bg-rose-500/10 px-4 py-3 text-sm font-semibold text-rose-700 dark:text-rose-300">
          {error.message}
        </p>
      )}

      {loading && (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {Array.from({ length: 6 }).map((_, index) => (
            <div key={index} className="card space-y-4 p-5">
              <div className="flex items-center gap-3">
                <div className="skeleton h-11 w-11 rounded-2xl" />
                <div className="flex-1 space-y-2">
                  <div className="skeleton h-3 w-2/3" />
                  <div className="skeleton h-2.5 w-1/2" />
                </div>
              </div>
              <div className="skeleton h-2.5 w-full" />
              <div className="skeleton h-2.5 w-3/4" />
            </div>
          ))}
        </div>
      )}

      {!loading && !error && faculty.length === 0 && (
        <EmptyState
          icon={Users}
          title="Faculty profiles are being updated"
          description="Call the campus to speak with the program leads directly."
          action={<Button href="tel:+919492620142" size="sm">Call the campus</Button>}
        />
      )}

      {!loading && faculty.length > 0 && (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {faculty.map((member, index) => (
            <article
              key={member.id}
              className="card card-hover animate-fade-up space-y-4 p-5"
              style={{ animationDelay: `${Math.min(index, 8) * 40}ms` }}
            >
              <div className="flex items-center gap-3">
                <Avatar name={member.name} />
                <div className="min-w-0">
                  <h2 className="truncate font-display text-sm font-bold text-slate-900 dark:text-white">
                    {member.name}
                  </h2>
                  <p className="truncate text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                    {member.role}
                  </p>
                </div>
              </div>
              <div className="flex flex-wrap gap-1.5">
                <Badge tone="accent">{member.experience}</Badge>
                <Badge tone="slate">Hindupur campus</Badge>
              </div>
              <p className="text-xs leading-relaxed text-slate-500 dark:text-slate-400">{member.skills}</p>
            </article>
          ))}
        </div>
      )}

      <section className="relative overflow-hidden rounded-3xl border border-brand-500/20 bg-gradient-to-br from-brand-50 via-white to-accent-50 p-6 sm:p-8 dark:from-brand-950/40 dark:via-ink-900 dark:to-ink-900">
        <div className="flex flex-col items-start justify-between gap-5 sm:flex-row sm:items-center">
          <div className="max-w-xl space-y-2">
            <p className="section-eyebrow">Teach with us</p>
            <h2 className="font-display text-xl font-bold text-slate-900 dark:text-white">
              Working engineers in Bengaluru or Hyderabad?
            </h2>
            <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-400">
              We run weekend and evening guest modules in Hindupur. Share your portfolio and take one
              live lab session — we handle travel and honorarium.
            </p>
          </div>
          <Button to="/contact" variant="gold" className="shrink-0">
            <Sparkles className="h-4 w-4" aria-hidden="true" />
            Express interest
          </Button>
        </div>
      </section>
    </div>
  );
}
