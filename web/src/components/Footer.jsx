import { Link } from 'react-router-dom';
import { Mail, MapPin, Phone } from 'lucide-react';

const programs = [
  { id: 'fs-web', label: 'Full-Stack Development' },
  { id: 'cyber-security', label: 'Cyber Security' },
  { id: 'data-analytics', label: 'Data Analytics' },
  { id: 'animation-vfx', label: 'Animation & VFX' },
];

export default function Footer() {
  const year = new Date().getFullYear();
  return (
    <footer className="mt-20 border-t border-slate-200 bg-white/80 backdrop-blur dark:border-white/10 dark:bg-ink-950/80">
      <div className="container-page grid gap-10 py-14 sm:grid-cols-2 lg:grid-cols-4">
        <div className="space-y-4">
          <div className="flex items-center gap-3">
            <img src="/icon-192.png" alt="" width="36" height="36" className="h-9 w-9 rounded-xl" />
            <div className="leading-tight">
              <p className="font-display text-sm font-extrabold text-slate-900 dark:text-white">
                CHARDHO ASPIRE
              </p>
              <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-slate-500 dark:text-slate-400">
                Institute · Hindupur
              </p>
            </div>
          </div>
          <p className="max-w-xs text-xs leading-relaxed text-slate-500 dark:text-slate-400">
            A career and technology initiative by Chardho LLP, training students across Hindupur and
            Sri Sathya Sai district in software engineering, AI, data and design.
          </p>
          <div className="flex flex-wrap gap-2 text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
            <span className="rounded-full bg-slate-100 px-2.5 py-1 dark:bg-white/5">Verifiable credentials</span>
            <span className="rounded-full bg-slate-100 px-2.5 py-1 dark:bg-white/5">Placement drives</span>
          </div>
        </div>

        <div>
          <p className="text-[11px] font-extrabold uppercase tracking-[0.18em] text-slate-900 dark:text-white">
            Programs
          </p>
          <ul className="mt-4 space-y-2 text-xs text-slate-500 dark:text-slate-400">
            {programs.map((program) => (
              <li key={program.id}>
                <Link to={`/courses/${program.id}`} className="transition hover:text-brand-600 dark:hover:text-accent-400">
                  {program.label}
                </Link>
              </li>
            ))}
            <li>
              <Link to="/courses" className="font-bold text-brand-600 dark:text-accent-400">
                View all programs →
              </Link>
            </li>
          </ul>
        </div>

        <div>
          <p className="text-[11px] font-extrabold uppercase tracking-[0.18em] text-slate-900 dark:text-white">
            Explore
          </p>
          <ul className="mt-4 space-y-2 text-xs text-slate-500 dark:text-slate-400">
            <li><Link to="/guidance" className="transition hover:text-brand-600 dark:hover:text-accent-400">Course guidance quiz</Link></li>
            <li><Link to="/faculty" className="transition hover:text-brand-600 dark:hover:text-accent-400">Faculty directory</Link></li>
            <li><Link to="/verify" className="transition hover:text-brand-600 dark:hover:text-accent-400">Verify a certificate</Link></li>
            <li><Link to="/timetable" className="transition hover:text-brand-600 dark:hover:text-accent-400">Class timetable</Link></li>
            <li><Link to="/documents" className="transition hover:text-brand-600 dark:hover:text-accent-400">Upload admission documents</Link></li>
            <li><Link to="/contact" className="transition hover:text-brand-600 dark:hover:text-accent-400">Campus visit & counselling</Link></li>
            <li><Link to="/portals" className="transition hover:text-brand-600 dark:hover:text-accent-400">All portals</Link></li>
            <li><Link to="/terms" className="transition hover:text-brand-600 dark:hover:text-accent-400">Terms &amp; conditions</Link></li>
            <li><Link to="/fee-policy" className="transition hover:text-brand-600 dark:hover:text-accent-400">Fee &amp; refund policy</Link></li>
            <li><Link to="/privacy" className="transition hover:text-brand-600 dark:hover:text-accent-400">Privacy &amp; security</Link></li>
          </ul>
        </div>

        <div>
          <p className="text-[11px] font-extrabold uppercase tracking-[0.18em] text-slate-900 dark:text-white">
            Campus
          </p>
          <ul className="mt-4 space-y-3 text-xs text-slate-500 dark:text-slate-400">
            <li className="flex gap-2">
              <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-brand-600 dark:text-accent-400" aria-hidden="true" />
              Lakshmi Nagar, Muddireddypalli, Hindupur, AP 515201
            </li>
            <li>
              <a href="tel:+919492620142" className="flex gap-2 transition hover:text-brand-600 dark:hover:text-accent-400">
                <Phone className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
                +91 94926 20142
              </a>
            </li>
            <li>
              <a href="mailto:admissions@chardho.com" className="flex gap-2 transition hover:text-brand-600 dark:hover:text-accent-400">
                <Mail className="mt-0.5 h-3.5 w-3.5 shrink-0 text-gold-500" aria-hidden="true" />
                admissions@chardho.com
              </a>
            </li>
          </ul>
        </div>
      </div>

      <div className="border-t border-slate-200 py-5 dark:border-white/10" style={{ paddingBottom: 'max(1.25rem, env(safe-area-inset-bottom))' }}>
        <div className="container-page flex flex-col items-center justify-between gap-2 text-[11px] text-slate-500 sm:flex-row dark:text-slate-400">
          <p>© {year} Chardho LLP · Chardho Aspire Institute, Hindupur. All rights reserved.</p>
          <div className="flex flex-wrap items-center justify-center gap-x-4 gap-y-1 font-semibold sm:justify-end">
            <Link to="/terms" className="transition hover:text-brand-600 dark:hover:text-accent-400">Terms</Link>
            <Link to="/fee-policy" className="transition hover:text-brand-600 dark:hover:text-accent-400">Fee policy</Link>
            <Link to="/privacy" className="transition hover:text-brand-600 dark:hover:text-accent-400">Privacy & security</Link>
            <span className="hidden text-slate-400 sm:inline dark:text-slate-500">Built for Hindupur &amp; Sri Sathya Sai district.</span>
          </div>
        </div>
      </div>
    </footer>
  );
}
