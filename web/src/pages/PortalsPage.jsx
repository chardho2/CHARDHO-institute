import { Link } from 'react-router-dom';
import { ArrowRight, GraduationCap, ShieldCheck, Sparkles, Users } from 'lucide-react';

const portals = [
  {
    to: '/portal/student',
    title: 'Student Portal',
    description: 'Your courses, document verification, published faculty notes and verified certificates.',
    icon: GraduationCap,
    accent: 'from-brand-600 to-accent-500',
    bullets: ['Courses & notes', 'Document verification', 'Certificate downloads'],
  },
  {
    to: '/portal/faculty',
    title: 'Faculty Portal',
    description: 'Publish study notes to your batches and review recent campus announcements.',
    icon: Users,
    accent: 'from-emerald-600 to-teal-500',
    bullets: ['Publish notes', 'Your batch modules', 'Campus notices'],
  },
  {
    to: '/portal/admin',
    title: 'Admin Command',
    description: 'Enrollment queue, document review, course catalog, certificates and live revenue KPIs.',
    icon: ShieldCheck,
    accent: 'from-gold-500 to-amber-600',
    bullets: ['Enrollment logs', 'Document review', 'Database health'],
  },
];

export default function PortalsPage() {
  return (
    <div className="container-page space-y-10 py-10 sm:py-14">
      <div className="mx-auto max-w-2xl space-y-3 text-center">
        <span className="inline-flex items-center gap-1.5 rounded-full bg-brand-500/10 px-3 py-1 text-[10px] font-extrabold uppercase tracking-[0.18em] text-brand-700 dark:text-accent-300">
          <Sparkles className="h-3 w-3" aria-hidden="true" />
          Secure sign-in
        </span>
        <h1 className="text-balance font-display text-3xl font-extrabold tracking-tight text-slate-900 sm:text-4xl dark:text-white">
          One campus, three portals.
        </h1>
        <p className="text-sm leading-relaxed text-slate-600 dark:text-slate-400">
          Students, faculty and the administration desk each get a focused workspace backed by the
          campus database.
        </p>
      </div>

      <div className="grid gap-5 md:grid-cols-3">
        {portals.map((portal) => {
          const Icon = portal.icon;
          return (
            <Link
              key={portal.to}
              to={portal.to}
              className="card card-hover group flex flex-col gap-4 p-6"
            >
              <span className={`flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br ${portal.accent} text-white shadow-lg`}>
                <Icon className="h-6 w-6" aria-hidden="true" />
              </span>
              <div className="space-y-2">
                <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">{portal.title}</h2>
                <p className="text-xs leading-relaxed text-slate-500 dark:text-slate-400">{portal.description}</p>
              </div>
              <ul className="space-y-1.5 text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                {portal.bullets.map((bullet) => (
                  <li key={bullet} className="flex items-center gap-2">
                    <span className="h-1 w-1 rounded-full bg-brand-500" />
                    {bullet}
                  </li>
                ))}
              </ul>
              <span className="mt-auto inline-flex items-center gap-1.5 pt-2 text-xs font-extrabold text-brand-700 transition group-hover:gap-2.5 dark:text-accent-300">
                Sign in
                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </span>
            </Link>
          );
        })}
      </div>

      <p className="mx-auto max-w-xl rounded-2xl border border-slate-200 bg-white/60 px-5 py-4 text-center text-[11px] leading-relaxed text-slate-500 dark:border-white/10 dark:bg-white/[0.03] dark:text-slate-400">
        Portal access is issued by the campus administration. Forgot your password or need a demo
        account?{' '}
        <Link to="/contact" className="font-bold text-brand-600 dark:text-accent-400">
          Contact the admissions desk
        </Link>
        .
      </p>
    </div>
  );
}
