export const DAYS = [
  { value: 1, label: 'Monday', short: 'Mon' },
  { value: 2, label: 'Tuesday', short: 'Tue' },
  { value: 3, label: 'Wednesday', short: 'Wed' },
  { value: 4, label: 'Thursday', short: 'Thu' },
  { value: 5, label: 'Friday', short: 'Fri' },
  { value: 6, label: 'Saturday', short: 'Sat' },
  { value: 7, label: 'Sunday', short: 'Sun' },
];

export const BATCHES = ['Morning', 'Evening', 'Weekend'];

export function dayLabel(value, short = false) {
  const day = DAYS.find((entry) => entry.value === Number(value));
  if (!day) return '—';
  return short ? day.short : day.label;
}

export function formatTime(value) {
  const match = /^([01]\d|2[0-3]):([0-5]\d)$/.exec(String(value || ''));
  if (!match) return value || '—';
  const hour = Number(match[1]);
  const minute = match[2];
  const suffix = hour < 12 ? 'AM' : 'PM';
  const display = hour % 12 === 0 ? 12 : hour % 12;
  return `${display}:${minute} ${suffix}`;
}

export function sortSessions(sessions) {
  return [...sessions].sort((a, b) => (
    Number(a.dayOfWeek) - Number(b.dayOfWeek)
    || String(a.startTime).localeCompare(String(b.startTime))
    || String(a.courseTitle || '').localeCompare(String(b.courseTitle || ''))
  ));
}

export function groupSessionsByBatch(sessions) {
  return BATCHES
    .map((batch) => ({
      batch,
      sessions: sortSessions(sessions.filter((session) => session.batch === batch)),
    }))
    .filter((group) => group.sessions.length > 0);
}
