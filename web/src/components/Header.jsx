import { useEffect, useRef, useState } from 'react';
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom';
import {
  ChevronDown,
  Clock,
  GraduationCap,
  LogOut,
  MapPin,
  Menu,
  Moon,
  Phone,
  ShieldCheck,
  Sparkles,
  Sun,
  UserRound,
  Users,
  X,
} from 'lucide-react';
import { cx } from '../lib/format';
import { useTheme } from '../context/ThemeProvider';
import { useAuth } from '../context/AuthProvider';
import { Button } from './ui';

const navLinks = [
  { to: '/', label: 'Home' },
  { to: '/courses', label: 'Courses' },
  { to: '/guidance', label: 'Guidance' },
  { to: '/faculty', label: 'Faculty' },
  { to: '/timetable', label: 'Timetable' },
  { to: '/verify', label: 'Verify' },
  { to: '/contact', label: 'Contact' },
];

const portals = [
  {
    to: '/portal/student',
    label: 'Student Portal',
    description: 'Courses, notes & certificates',
    icon: GraduationCap,
    tone: 'text-brand-600 dark:text-brand-300',
  },
  {
    to: '/portal/faculty',
    label: 'Faculty Portal',
    description: 'Publish notes & view classes',
    icon: Users,
    tone: 'text-emerald-600 dark:text-emerald-400',
  },
  {
    to: '/portal/admin',
    label: 'Admin Command',
    description: 'Enrollments, courses & records',
    icon: ShieldCheck,
    tone: 'text-gold-600 dark:text-gold-400',
  },
];

export default function Header() {
  const { theme, toggleTheme } = useTheme();
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [portalsOpen, setPortalsOpen] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const portalsRef = useRef(null);
  const location = useLocation();
  const availablePortals = user?.role ? portals.filter((portal) => portal.to === `/portal/${user.role}`) : portals;

  useEffect(() => {
    setPortalsOpen(false);
    setMobileOpen(false);
  }, [location.pathname]);

  useEffect(() => {
    if (!portalsOpen) return undefined;
    const onClick = (event) => {
      if (portalsRef.current && !portalsRef.current.contains(event.target)) setPortalsOpen(false);
    };
    const onKey = (event) => {
      if (event.key === 'Escape') setPortalsOpen(false);
    };
    document.addEventListener('mousedown', onClick);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onClick);
      document.removeEventListener('keydown', onKey);
    };
  }, [portalsOpen]);

  useEffect(() => {
    if (mobileOpen) {
      document.body.style.overflow = 'hidden';
      return () => {
        document.body.style.overflow = '';
      };
    }
    return undefined;
  }, [mobileOpen]);

  const handleLogout = async () => {
    await logout();
    setPortalsOpen(false);
    setMobileOpen(false);
    navigate('/', { replace: true });
  };

  const navClass = ({ isActive }) =>
    cx(
      'whitespace-nowrap rounded-xl px-2.5 py-2 text-xs font-bold transition-colors',
      isActive
        ? 'bg-brand-50 text-brand-700 dark:bg-brand-500/15 dark:text-accent-300'
        : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-white/10 dark:hover:text-white',
    );

  return (
    <header className="safe-top sticky top-0 z-50">
      <div className="hidden border-b border-slate-200/80 bg-white/95 sm:block dark:border-white/10 dark:bg-ink-950/95">
        <div className="container-page flex flex-wrap items-center justify-between gap-x-5 gap-y-1 py-2 text-[11px] font-medium text-slate-500 dark:text-slate-400">
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
            <span className="inline-flex items-center gap-1.5">
              <MapPin className="h-3 w-3 text-brand-600 dark:text-accent-400" aria-hidden="true" />
              Lakshmi Nagar, Hindupur, AP 515201
            </span>
            <a
              href="tel:+919492620142"
              className="hidden items-center gap-1.5 transition hover:text-brand-600 sm:inline-flex dark:hover:text-accent-400"
            >
              <Phone className="h-3 w-3 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
              +91 94926 20142
            </a>
            <span className="hidden items-center gap-1.5 md:inline-flex">
              <Clock className="h-3 w-3 text-gold-500" aria-hidden="true" />
              Mon–Sat · 9:00 AM – 7:00 PM
            </span>
          </div>
          <span className="inline-flex items-center gap-1.5 font-bold text-brand-700 dark:text-accent-300">
            <Sparkles className="h-3 w-3" aria-hidden="true" />
            Your campus, connected
          </span>
        </div>
      </div>

      <div className="glass border-b border-slate-200/80 dark:border-white/10">
        <div className="container-page flex items-center justify-between gap-4 py-3">
          <Link to="/" className="group flex shrink-0 items-center gap-3" aria-label="Chardho Aspire Institute home">
            <img
              src="/icon-192.png"
              alt=""
              width="40"
              height="40"
              className="h-10 w-10 rounded-2xl shadow-md ring-1 ring-slate-900/10 dark:ring-white/15"
            />
            <span className="leading-tight">
              <span className="block font-display text-sm font-extrabold tracking-tight text-slate-900 sm:text-base dark:text-white">
                CHARDHO <span className="gradient-text">ASPIRE</span>
              </span>
              <span className="block text-[10px] font-semibold uppercase tracking-[0.16em] text-slate-500 dark:text-slate-400">
                Institute · Hindupur
              </span>
            </span>
          </Link>

          <nav className="hidden min-w-0 items-center gap-0.5 xl:flex" aria-label="Primary">
            {navLinks.map((link) => (
              <NavLink key={link.to} to={link.to} end={link.to === '/'} className={navClass}>
                {link.label}
              </NavLink>
            ))}
          </nav>

          <div className="flex items-center gap-2">
            <div className="relative hidden xl:block" ref={portalsRef}>
              <button
                type="button"
                onClick={() => setPortalsOpen((open) => !open)}
                aria-expanded={portalsOpen}
                aria-haspopup="menu"
                className={cx(
                  'inline-flex items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-bold transition',
                  portalsOpen
                    ? 'border-brand-400 bg-brand-50 text-brand-700 dark:border-accent-400/50 dark:bg-brand-500/15 dark:text-accent-300'
                    : 'border-slate-200 bg-white text-slate-700 hover:border-brand-300 dark:border-white/10 dark:bg-white/5 dark:text-slate-200',
                )}
              >
                <UserRound className="h-3.5 w-3.5" aria-hidden="true" />
                My portal
                <ChevronDown
                  className={cx('h-3.5 w-3.5 transition', portalsOpen && 'rotate-180')}
                  aria-hidden="true"
                />
              </button>
              {portalsOpen && (
                <div
                  role="menu"
                  className="animate-fade-up absolute right-0 mt-2 w-72 overflow-hidden rounded-2xl border border-slate-200 bg-white p-2 shadow-2xl dark:border-white/10 dark:bg-ink-900"
                >
                  {availablePortals.map((portal) => {
                    const Icon = portal.icon;
                    return (
                      <Link
                        key={portal.to}
                        to={portal.to}
                        role="menuitem"
                        className="flex items-start gap-3 rounded-xl p-2.5 transition hover:bg-slate-50 dark:hover:bg-white/5"
                      >
                        <span
                          className={cx(
                            'mt-0.5 flex h-8 w-8 items-center justify-center rounded-lg bg-slate-100 dark:bg-white/10',
                            portal.tone,
                          )}
                        >
                          <Icon className="h-4 w-4" aria-hidden="true" />
                        </span>
                        <span>
                          <span className="block text-xs font-extrabold text-slate-900 dark:text-white">
                            {portal.label}
                          </span>
                          <span className="block text-[11px] text-slate-500 dark:text-slate-400">
                            {portal.description}
                          </span>
                        </span>
                      </Link>
                    );
                  })}
                </div>
              )}
            </div>

            <button
              type="button"
              onClick={toggleTheme}
              aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
              className="flex h-9 w-9 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-700 transition hover:border-brand-300 hover:text-brand-700 dark:border-white/10 dark:bg-white/5 dark:text-slate-200 dark:hover:text-accent-300"
            >
              {theme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </button>

            {user ? <button
              type="button"
              onClick={handleLogout}
              aria-label="Sign out"
              title={user ? `Sign out ${user.name}` : 'Sign out'}
              className="hidden h-9 w-9 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-700 transition hover:border-rose-300 hover:text-rose-600 sm:flex dark:border-white/10 dark:bg-white/5 dark:text-slate-200 dark:hover:border-rose-400/40 dark:hover:text-rose-300"
            >
              <LogOut className="h-4 w-4" aria-hidden="true" />
            </button> : <Link to="/portal/login" className="hidden whitespace-nowrap rounded-xl bg-brand-600 px-3 py-2 text-xs font-bold text-white sm:inline-flex">Sign in</Link>}

            <div className="hidden 2xl:block">
              <Button to="/courses" size="sm" className="whitespace-nowrap">Explore courses</Button>
            </div>

            <button
              type="button"
              onClick={() => setMobileOpen((open) => !open)}
              aria-expanded={mobileOpen}
              aria-controls="mobile-navigation"
              aria-label={mobileOpen ? 'Close menu' : 'Open menu'}
              className="flex h-9 w-9 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-800 xl:hidden dark:border-white/10 dark:bg-white/5 dark:text-white"
            >
              {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
            </button>
          </div>
        </div>
      </div>

      {mobileOpen && (
        <div
          id="mobile-navigation"
          className="animate-fade-in max-h-[calc(100dvh-6.5rem)] overflow-y-auto border-b border-slate-200 bg-white px-4 pb-5 shadow-xl xl:hidden dark:border-white/10 dark:bg-ink-950"
        >
          <nav className="container-page grid gap-1 pt-3" aria-label="Mobile">
            {navLinks.map((link) => (
              <NavLink
                key={link.to}
                to={link.to}
                end={link.to === '/'}
                className={({ isActive }) =>
                  cx(
                    'flex min-h-11 items-center rounded-xl px-3 text-sm font-bold',
                    isActive
                      ? 'bg-brand-50 text-brand-700 dark:bg-brand-500/15 dark:text-accent-300'
                      : 'text-slate-700 dark:text-slate-200',
                  )
                }
              >
                {link.label}
              </NavLink>
            ))}
          </nav>
          <div className="container-page mt-3 border-t border-slate-200 pt-3 dark:border-white/10">
            <p className="px-3 pb-1 text-[10px] font-extrabold uppercase tracking-wider text-slate-400">
              My portal
            </p>
            <div className="grid gap-1">
              {availablePortals.map((portal) => {
                const Icon = portal.icon;
                return (
                  <Link
                    key={portal.to}
                    to={portal.to}
                    className="flex min-h-11 items-center gap-3 rounded-xl px-3 text-sm font-bold text-slate-700 dark:text-slate-200"
                  >
                    <Icon className={cx('h-4 w-4', portal.tone)} aria-hidden="true" />
                    {portal.label}
                  </Link>
                );
              })}
            </div>
          </div>
          {user ? <div className="container-page mt-3 rounded-2xl border border-slate-200 bg-slate-50 p-3 dark:border-white/10 dark:bg-white/5">
            <p className="text-[10px] font-extrabold uppercase tracking-wider text-slate-400">
              Signed in
            </p>
            <p className="mt-0.5 truncate text-xs font-bold text-slate-800 dark:text-slate-100">
              {user?.name || 'Campus account'}
              {user?.role ? ` · ${user.role}` : ''}
            </p>
            <button
              type="button"
              onClick={handleLogout}
              className="mt-2 inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white text-xs font-bold text-rose-600 transition hover:border-rose-300 dark:border-white/10 dark:bg-white/5 dark:text-rose-300"
            >
              <LogOut className="h-4 w-4" aria-hidden="true" />
              Sign out
            </button>
          </div> : <div className="container-page mt-3"><Button to="/portal/login" variant="secondary" className="w-full">Sign in or request access</Button></div>}
          <div className="container-page mt-3">
            <Button to="/courses" className="w-full" size="lg">
              Explore courses & fees
            </Button>
          </div>
        </div>
      )}
    </header>
  );
}
