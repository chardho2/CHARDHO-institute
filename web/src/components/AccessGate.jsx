import { LockKeyhole } from 'lucide-react';
import { useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthProvider';
import { Spinner } from './ui';
import LoginPage from '../pages/LoginPage';

/**
 * Gate only campus workspaces and the explicit sign-in route. Public pages
 * remain visible to guests; protected APIs still enforce their own roles.
 */
export default function AccessGate({ children }) {
  const { user, ready } = useAuth();
  const { pathname } = useLocation();
  const protectedRoute = /^\/portal\/(student|faculty|admin|login)(?:\/|$)/.test(pathname);
  if (!protectedRoute) return children;

  if (!ready) {
    return (
      <div className="relative flex min-h-dvh flex-col items-center justify-center overflow-hidden bg-ink-950 px-6 text-center text-white">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0"
          style={{
            background:
              'radial-gradient(55% 65% at 30% 10%, rgba(34,211,238,0.22), transparent 60%), radial-gradient(50% 60% at 80% 90%, rgba(245,158,11,0.18), transparent 60%)',
          }}
        />
        <div className="relative flex flex-col items-center gap-4">
          <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-white/10 ring-1 ring-white/20">
            <LockKeyhole className="h-6 w-6 text-accent-300" aria-hidden="true" />
          </span>
          <p className="font-display text-lg font-extrabold tracking-tight">Checking your campus session…</p>
          <p className="max-w-sm text-xs leading-relaxed text-slate-400">
            Campus workspaces require a valid sign-in.
          </p>
          <Spinner className="h-5 w-5 text-accent-300" />
        </div>
      </div>
    );
  }

  if (!user) return <LoginPage />;
  return children;
}
