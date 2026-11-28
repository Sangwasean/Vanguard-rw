import Link from 'next/link';
import { cn } from '@/lib/utils';

export function StatCard({ label, value, href, tone = 'neutral' }: { label: string; value: number | string; href?: string; tone?: 'neutral' | 'alert' }) {
  const body = (
    <div className={cn('panel h-full p-4', tone === 'alert' && 'border-sun bg-sun-soft', href && 'hover:border-pitch')}>
      <p className="text-sm text-mute">{label}</p>
      <p className="mt-1 font-display text-3xl font-extrabold">{value}</p>
    </div>
  );
  return href ? <Link href={href} className="block h-full">{body}</Link> : body;
}

export function Section({ title, action, children, id }: { title: string; action?: React.ReactNode; children: React.ReactNode; id: string }) {
  return (
    <section aria-labelledby={id} className="panel p-4">
      <div className="mb-3 flex items-center justify-between gap-3">
        <h2 id={id} className="text-lg font-bold">{title}</h2>
        {action}
      </div>
      {children}
    </section>
  );
}

export function Empty({ children }: { children: React.ReactNode }) {
  return <p className="rounded-lg bg-chalk p-4 text-sm text-mute">{children}</p>;
}

export function ProgressBar({ pct, label }: { pct: number; label: string }) {
  return (
    <div className="h-2 overflow-hidden rounded-full bg-line" role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100} aria-label={label}>
      <div className="h-full bg-pitch" style={{ width: `${pct}%` }} />
    </div>
  );
}
