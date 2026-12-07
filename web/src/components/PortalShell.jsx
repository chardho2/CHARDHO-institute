import { useId, useRef } from 'react';
import { ArrowUpRight, LogOut, Menu } from 'lucide-react';
import { Avatar, Badge, Button } from './ui';
import { cx } from '../lib/format';

export default function PortalShell({ user, eyebrow, title, description, tabs, active, onTab, onLogout, actions, children }) {
  const prefix = useId();
  const tabRefs = useRef([]);
  const currentTab = tabs?.find((tab) => tab.id === active);
  const handleTabKey = (event, index) => {
    if (!['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Home', 'End'].includes(event.key)) return;
    event.preventDefault();
    let next = index;
    if (event.key === 'Home') next = 0;
    else if (event.key === 'End') next = tabs.length - 1;
    else if (event.key === 'ArrowRight' || event.key === 'ArrowDown') next = (index + 1) % tabs.length;
    else next = (index - 1 + tabs.length) % tabs.length;
    onTab(tabs[next].id);
    tabRefs.current[next]?.focus();
    tabRefs.current[next]?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  };
  const isWordPressAdmin = user?.role === 'admin' && typeof window !== 'undefined' && !!window.CHARDHO_WP;
  const wpAdmin = isWordPressAdmin ? (window.CHARDHO_WP.adminUrl || `${(window.CHARDHO_WP.siteUrl || '').replace(/\/$/, '')}/wp-admin/`) : null;

  return (
    <div className="container-page py-7 sm:py-10">
      <div className="relative overflow-hidden rounded-[26px] bg-[#111831] px-5 py-6 text-white shadow-[0_16px_40px_-24px_rgba(15,23,42,0.7)] sm:px-8 sm:py-8">
        <div aria-hidden="true" className="pointer-events-none absolute -right-20 -top-48 h-96 w-96 rounded-full border border-white/10 shadow-[0_0_0_48px_rgba(255,255,255,0.025),0_0_0_96px_rgba(255,255,255,0.025)]" />
        <div className="relative flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex min-w-0 items-center gap-4">
            <Avatar name={user?.name} className="h-14 w-14 rounded-2xl bg-gradient-to-br from-indigo-400 to-indigo-600 text-base ring-1 ring-white/20 sm:h-16 sm:w-16" />
            <div className="min-w-0"><p className="text-[10px] font-bold uppercase tracking-[0.17em] text-indigo-300">{eyebrow}</p><h1 className="mt-1 font-display text-xl font-bold tracking-tight sm:text-2xl">{title}</h1><p className="mt-1 break-words text-xs text-slate-300">{description}</p></div>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {user?.rollNo && <Badge tone="slate" className="bg-white/10 text-slate-200 ring-white/10">{user.rollNo}</Badge>}
            {user?.department && <Badge tone="accent" className="bg-white/10 text-indigo-100 ring-white/10">{user.department}</Badge>}
            {actions}
            <Button variant="secondary" size="sm" onClick={onLogout} className="border-white/20 bg-white/10 text-white hover:border-white/40 hover:bg-white/20 hover:text-white dark:bg-white/10"><LogOut className="h-3.5 w-3.5" aria-hidden="true" /> Sign out</Button>
          </div>
        </div>
      </div>

      <div className="mt-6 grid items-start gap-5 lg:grid-cols-[220px_minmax(0,1fr)] xl:grid-cols-[240px_minmax(0,1fr)]">
        {tabs?.length > 0 && <aside className="min-w-0 rounded-2xl border border-slate-200/80 bg-white p-3 shadow-[var(--shadow-card)] dark:border-white/10 dark:bg-ink-900">
          <div className="mb-2 flex items-center justify-between px-2"><p className="flex items-center gap-2 text-[10px] font-extrabold uppercase tracking-[0.16em] text-slate-400"><Menu className="h-3.5 w-3.5" aria-hidden="true" /> Workspace</p><span className="text-[10px] font-semibold text-slate-400 lg:hidden">Swipe to explore →</span></div>
          <div className="flex gap-1 overflow-x-auto pb-1 lg:flex-col lg:overflow-visible lg:pb-0" role="tablist" aria-label="Portal sections">
            {tabs.map((tab, index) => <button key={tab.id} ref={(node) => { tabRefs.current[index] = node; }} id={`${prefix}-tab-${tab.id}`} type="button" role="tab" tabIndex={active === tab.id ? 0 : -1} aria-selected={active === tab.id} aria-controls={`${prefix}-panel`} onClick={() => onTab(tab.id)} onKeyDown={(event) => handleTabKey(event, index)} className={cx('flex min-h-10 shrink-0 items-center justify-between gap-3 rounded-xl px-3.5 py-2 text-left text-xs font-bold transition lg:w-full', active === tab.id ? 'bg-brand-50 text-brand-700 dark:bg-brand-500/20 dark:text-accent-300' : 'text-slate-600 hover:bg-slate-50 dark:text-slate-300 dark:hover:bg-white/5')}>
              <span>{tab.label}</span>{typeof tab.count === 'number' && <span className={cx('rounded-lg px-1.5 py-0.5 text-[10px] tabular-nums', active === tab.id ? 'bg-white text-brand-700 dark:bg-white/10 dark:text-accent-300' : 'bg-slate-100 text-slate-500 dark:bg-white/10 dark:text-slate-300')}>{tab.count}</span>}
            </button>)}
          </div>
          {isWordPressAdmin && <div className="mt-3 hidden border-t border-slate-100 px-2 pt-3 lg:block dark:border-white/10"><a href={wpAdmin} className="inline-flex items-center gap-1 text-xs font-bold text-brand-700 hover:underline dark:text-accent-300">WordPress admin <ArrowUpRight className="h-3.5 w-3.5" /></a><p className="mt-1 text-[10px] leading-4 text-slate-500 dark:text-slate-400">Requires a separate WordPress administrator login.</p></div>}
        </aside>}
        <div className="min-w-0">
          {tabs?.length > 0 && <div className="mb-4 flex items-center justify-between gap-3"><div><p className="text-[10px] font-bold uppercase tracking-[0.16em] text-brand-600 dark:text-accent-400">{eyebrow}</p><h2 className="mt-1 font-display text-lg font-bold tracking-tight text-slate-900 dark:text-white">{currentTab?.label || 'Overview'}</h2></div>{isWordPressAdmin && <a href={wpAdmin} className="inline-flex items-center gap-1 text-xs font-bold text-brand-700 lg:hidden dark:text-accent-300">WP admin <ArrowUpRight className="h-3.5 w-3.5" /></a>}</div>}
          <div id={`${prefix}-panel`} role={tabs?.length ? 'tabpanel' : undefined} aria-labelledby={tabs?.length ? `${prefix}-tab-${active}` : undefined}>{children}</div>
        </div>
      </div>
    </div>
  );
}
