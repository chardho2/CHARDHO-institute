import { LogOut } from 'lucide-react';
import { Avatar, Badge, Button } from './ui';
import { cx } from '../lib/format';

export default function PortalShell({
  user,
  eyebrow,
  title,
  description,
  tabs,
  active,
  onTab,
  onLogout,
  actions,
  children,
}) {
  return (
    <div className="container-page space-y-6 py-8 sm:py-10">
      <div className="relative overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-sm dark:border-white/10 dark:bg-ink-900">
        <div
          aria-hidden="true"
          className="h-24 bg-gradient-to-r from-brand-700 via-brand-600 to-accent-500 sm:h-28"
        />
        <div className="flex flex-col gap-4 px-5 pb-5 sm:flex-row sm:items-end sm:justify-between sm:px-7">
          <div className="flex items-end gap-4">
            <Avatar
              name={user?.name}
              className="-mt-8 h-16 w-16 rounded-2xl border-4 border-white text-lg shadow-xl dark:border-ink-900"
            />
            <div className="min-w-0 pb-1">
              <p className="text-[10px] font-extrabold uppercase tracking-[0.18em] text-brand-600 dark:text-accent-400">
                {eyebrow}
              </p>
              <h1 className="truncate font-display text-xl font-extrabold text-slate-900 sm:text-2xl dark:text-white">
                {title}
              </h1>
              <p className="truncate text-[11px] text-slate-500 dark:text-slate-400">{description}</p>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2 pb-1">
            {user?.rollNo && <Badge tone="slate">{user.rollNo}</Badge>}
            {user?.department && <Badge tone="accent">{user.department}</Badge>}
            {actions}
            <Button variant="secondary" size="sm" onClick={onLogout}>
              <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
              Sign out
            </Button>
          </div>
        </div>

        {tabs?.length > 0 && (
          <div className="overflow-x-auto border-t border-slate-100 px-3 scrollbar-none dark:border-white/10 sm:px-5">
            <div className="flex gap-1 py-2" role="tablist" aria-label="Portal sections">
              {tabs.map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={active === tab.id}
                  onClick={() => onTab(tab.id)}
                  className={cx(
                    'shrink-0 rounded-xl px-3.5 py-2 text-xs font-extrabold transition',
                    active === tab.id
                      ? 'bg-brand-600 text-white shadow-sm shadow-brand-600/25'
                      : 'text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-white/10',
                  )}
                >
                  {tab.label}
                  {typeof tab.count === 'number' && (
                    <span
                      className={cx(
                        'ml-1.5 rounded-full px-1.5 py-0.5 text-[10px]',
                        active === tab.id ? 'bg-white/20' : 'bg-slate-200 dark:bg-white/10',
                      )}
                    >
                      {tab.count}
                    </span>
                  )}
                </button>
              ))}
            </div>
          </div>
        )}
      </div>

      {children}
    </div>
  );
}
