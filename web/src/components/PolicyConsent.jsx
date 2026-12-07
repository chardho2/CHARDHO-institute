import { Link } from 'react-router-dom';
import { ShieldCheck } from 'lucide-react';
import { cx } from '../lib/format';

const text = {
  enrollment: (
    <>
      I have read and accept the{' '}
      <Link to="/terms" target="_blank" rel="noreferrer" className="font-bold text-brand-700 underline underline-offset-2 dark:text-accent-300">
        Terms &amp; Conditions
      </Link>
      ,{' '}
      <Link to="/fee-policy" target="_blank" rel="noreferrer" className="font-bold text-brand-700 underline underline-offset-2 dark:text-accent-300">
        Fee &amp; Refund Policy
      </Link>{' '}
      and{' '}
      <Link to="/privacy" target="_blank" rel="noreferrer" className="font-bold text-brand-700 underline underline-offset-2 dark:text-accent-300">
        Privacy &amp; Security notice
      </Link>
      . I understand a seat is confirmed only after the campus verifies my details and fee payment.
    </>
  ),
  contact: (
    <>
      I agree to be contacted by the Chardho admissions desk and accept the{' '}
      <Link to="/privacy" target="_blank" rel="noreferrer" className="font-bold text-brand-700 underline underline-offset-2 dark:text-accent-300">
        Privacy &amp; Security notice
      </Link>{' '}
      and{' '}
      <Link to="/terms" target="_blank" rel="noreferrer" className="font-bold text-brand-700 underline underline-offset-2 dark:text-accent-300">
        Terms &amp; Conditions
      </Link>
      .
    </>
  ),
  guidance: (
    <>
      I agree that the admissions desk may call me about this plan, and I accept the{' '}
      <Link to="/privacy" target="_blank" rel="noreferrer" className="font-bold text-brand-700 underline underline-offset-2 dark:text-accent-300">
        Privacy &amp; Security notice
      </Link>
      .
    </>
  ),
};

export default function PolicyConsent({ id, checked, onChange, scope = 'enrollment', error, className }) {
  return (
    <div className={className}>
      <label
        htmlFor={id}
        className={cx(
          'flex cursor-pointer items-start gap-2.5 rounded-xl border p-3 transition',
          checked
            ? 'border-emerald-500/40 bg-emerald-500/5'
            : 'border-slate-200 bg-slate-50 dark:border-white/10 dark:bg-white/5',
        )}
      >
        <input
          id={id}
          name={id}
          type="checkbox"
          checked={checked}
          onChange={(event) => onChange(event.target.checked)}
          required
          className="mt-0.5 h-4 w-4 shrink-0 cursor-pointer rounded border-slate-300 text-brand-600 accent-brand-600 focus:ring-2 focus:ring-brand-500/40 dark:border-white/20"
        />
        <span className="text-[11px] leading-relaxed text-slate-600 dark:text-slate-400">
          {text[scope] || text.enrollment}
        </span>
      </label>
      {error && (
        <p role="alert" className="mt-1.5 flex items-center gap-1.5 text-[11px] font-semibold text-rose-600 dark:text-rose-400">
          <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
          {error}
        </p>
      )}
    </div>
  );
}
