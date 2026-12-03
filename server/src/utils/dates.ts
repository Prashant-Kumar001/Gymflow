import { env } from '../config/env';

export const DAY_MS = 86_400_000;

const dayFormatter = new Intl.DateTimeFormat('en-CA', {
  timeZone: env.TIMEZONE,
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
});

/** YYYY-MM-DD in the gym's configured timezone. */
export const dayKey = (d: Date = new Date()): string => dayFormatter.format(d);

export const addDays = (d: Date, n: number): Date => new Date(d.getTime() + n * DAY_MS);

/** Oldest-first list of the last n day keys, ending today. */
export function lastNDayKeys(n: number): string[] {
  const now = Date.now();
  const keys: string[] = [];
  for (let i = n - 1; i >= 0; i--) keys.push(dayKey(new Date(now - i * DAY_MS)));
  return keys;
}

/** Oldest-first list of the last n month keys (YYYY-MM), ending this month. */
export function monthKeys(n: number): string[] {
  const [y, m] = dayKey().split('-').map(Number);
  const keys: string[] = [];
  for (let i = n - 1; i >= 0; i--) {
    const idx = y * 12 + (m - 1) - i;
    keys.push(`${Math.floor(idx / 12)}-${String((idx % 12) + 1).padStart(2, '0')}`);
  }
  return keys;
}

export const monthLabel = (key: string): string =>
  new Date(`${key}-01T00:00:00Z`).toLocaleString('en-US', { month: 'short', timeZone: 'UTC' });
