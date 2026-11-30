import { Compass, Home } from 'lucide-react';
import { Button } from '../components/ui';

export default function NotFoundPage() {
  return (
    <div className="container-page flex min-h-[60vh] flex-col items-center justify-center gap-5 py-16 text-center">
      <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-brand-500/10 text-brand-600 dark:text-accent-400">
        <Compass className="h-7 w-7" aria-hidden="true" />
      </span>
      <div className="space-y-2">
        <p className="font-display text-5xl font-black tracking-tight text-slate-900 dark:text-white">404</p>
        <h1 className="font-display text-xl font-bold text-slate-900 dark:text-white">
          This page isn’t part of the campus map
        </h1>
        <p className="mx-auto max-w-sm text-xs leading-relaxed text-slate-500 dark:text-slate-400">
          The link may be old or mistyped. Head back home, or jump straight to programs and fees.
        </p>
      </div>
      <div className="flex flex-col gap-2 sm:flex-row">
        <Button to="/" size="sm">
          <Home className="h-4 w-4" aria-hidden="true" />
          Back home
        </Button>
        <Button to="/courses" variant="secondary" size="sm">
          Browse programs
        </Button>
      </div>
    </div>
  );
}
