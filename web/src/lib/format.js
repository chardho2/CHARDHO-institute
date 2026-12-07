export function cx(...values) {
  return values.filter(Boolean).join(' ');
}

export function money(amount) {
  return `₹${Number(amount || 0).toLocaleString('en-IN')}`;
}

export function resolveImage(image) {
  if (!image) return '/logo.png';
  if (/^https?:\/\//i.test(image) || image.startsWith('/')) return image;
  return `/${image.replace(/^\.?\//, '')}`;
}

export function initials(name = '') {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase())
    .join('');
}

export function formatDate(value) {
  if (!value) return '';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return String(value);
  return date.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
}

export function formatDateTime(value) {
  if (!value) return '';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return String(value);
  return date.toLocaleString('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  });
}

export const statusTone = {
  verified: 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 ring-emerald-500/20',
  pending: 'bg-amber-500/10 text-amber-700 dark:text-amber-400 ring-amber-500/20',
  cancelled: 'bg-rose-500/10 text-rose-700 dark:text-rose-400 ring-rose-500/20',
  active: 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 ring-emerald-500/20',
  revoked: 'bg-rose-500/10 text-rose-700 dark:text-rose-400 ring-rose-500/20',
  new: 'bg-brand-500/10 text-brand-700 dark:text-brand-300 ring-brand-500/20',
  contacted: 'bg-amber-500/10 text-amber-700 dark:text-amber-400 ring-amber-500/20',
  closed: 'bg-slate-500/10 text-slate-600 dark:text-slate-400 ring-slate-500/20',
};

export function toneFor(status) {
  return statusTone[status] || statusTone.closed;
}

/** Format a campus calendar date (YYYY-MM-DD) without shifting time zones. */
export function formatCampusDate(value) {
  if (!value) return '';
  if (/^\d{4}-\d{2}-\d{2}$/.test(String(value))) {
    const [year, month, day] = value.split('-').map(Number);
    return new Date(year, month - 1, day).toLocaleDateString('en-IN', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
    });
  }
  return formatDate(value);
}
