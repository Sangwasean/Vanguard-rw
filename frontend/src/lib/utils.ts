import clsx, { type ClassValue } from 'clsx';

export const cn = (...inputs: ClassValue[]) => clsx(inputs);

const TZ = 'Africa/Kigali';

export function formatDate(iso: string, withTime = false): string {
  return new Intl.DateTimeFormat('en-GB', {
    timeZone: TZ,
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    ...(withTime ? { hour: '2-digit', minute: '2-digit', hour12: false } : {}),
  }).format(new Date(iso));
}

export const formatRwf = (n: number) =>
  n === 0 ? 'Free' : `${new Intl.NumberFormat('en-US').format(n)} RWF`;

export function initials(name: string): string {
  return name.split(' ').filter(Boolean).slice(0, 2).map((p) => p[0]!.toUpperCase()).join('');
}

export function formatDuration(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = String(sec % 60).padStart(2, '0');
  return `${m}:${s}`;
}

export const fullName = (a: { firstName: string; lastName: string }) => `${a.firstName} ${a.lastName}`;
