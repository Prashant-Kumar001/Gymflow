import { clsx, type ClassValue } from 'clsx';
import { format, formatDistanceToNowStrict, isValid, parseISO } from 'date-fns';
import { twMerge } from 'tailwind-merge';

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

const toDate = (v: string | Date | null | undefined) => {
  if (!v) return null;
  const d = typeof v === 'string' ? parseISO(v) : v;
  return isValid(d) ? d : null;
};

export const formatDate = (v?: string | Date | null) => {
  const d = toDate(v);
  return d ? format(d, 'dd MMM yyyy') : '-';
};

export const formatDateTime = (v?: string | Date | null) => {
  const d = toDate(v);
  return d ? format(d, 'dd MMM, h:mm a') : '-';
};

export const formatTime = (v?: string | Date | null) => {
  const d = toDate(v);
  return d ? format(d, 'h:mm a') : '-';
};

export const timeAgo = (v?: string | Date | null) => {
  const d = toDate(v);
  return d ? `${formatDistanceToNowStrict(d)} ago` : '-';
};

export const formatCurrency = (n: number | null | undefined) =>
  new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 }).format(n ?? 0);

export const formatCompact = (n: number) =>
  new Intl.NumberFormat('en-IN', { notation: 'compact', maximumFractionDigits: 1 }).format(n);

export const formatDuration = (minutes?: number | null) => {
  if (minutes == null) return '-';
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return h ? `${h}h ${m}m` : `${m}m`;
};

export const initials = (name?: string) =>
  (name ?? '?')
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase())
    .join('');

export const greeting = () => {
  const h = new Date().getHours();
  return h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : 'Good evening';
};

/** Strips empty strings so optional fields are omitted (or nulled) instead of failing server validation. */
export function emptyToNull<T extends Record<string, unknown>>(obj: T): T {
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(obj)) out[k] = v === '' ? null : v;
  return out as T;
}
