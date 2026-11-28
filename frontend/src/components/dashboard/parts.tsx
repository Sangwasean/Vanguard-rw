import Link from 'next/link';
import { ArrowRight, type LucideIcon } from 'lucide-react';
import { cn } from '@/lib/utils';

/** A compact metric tile. Alert tiles draw attention to something waiting on the user. */
export function StatCard({
  label,
  value,
  href,
  tone = 'neutral',
  icon: Icon,
  hint,
}: {
  label: string;
  value: number | string;
  href?: string;
  tone?: 'neutral' | 'alert';
  icon?: LucideIcon;
  hint?: string;
}) {
  const body = (
    <div
      className={cn(
        'card flex h-full items-start gap-3 p-4 transition-shadow',
        tone === 'alert' && 'border-sun bg-sun-soft/60',
        href && 'hover:shadow-lift',
      )}
    >
      {Icon && (
        <span className={cn('flex size-10 shrink-0 items-center justify-center rounded-xl', tone === 'alert' ? 'bg-sun text-ink' : 'bg-pitch-soft text-pitch-dark')}>
          <Icon className="size-5" aria-hidden="true" />
        </span>
      )}
      <div className="min-w-0">
        <p className="text-sm text-mute">{label}</p>
        <p className="mt-0.5 font-display text-2xl font-extrabold leading-tight">{value}</p>
        {hint && <p className="mt-0.5 text-xs text-mute">{hint}</p>}
      </div>
    </div>
  );
  return href ? <Link href={href} className="block h-full rounded-2xl">{body}</Link> : body;
}

/** A dashboard card with an icon, a title and an optional action in the top-right corner. */
export function Section({
  title,
  action,
  children,
  id,
  icon: Icon,
  description,
  className,
}: {
  title: string;
  action?: React.ReactNode;
  children: React.ReactNode;
  id: string;
  icon?: LucideIcon;
  description?: string;
  className?: string;
}) {
  return (
    <section aria-labelledby={id} className={cn('card p-5 sm:p-6', className)}>
      <div className="mb-4 flex items-start justify-between gap-3">
        <div className="flex min-w-0 items-start gap-3">
          {Icon && (
            <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-pitch-soft text-pitch-dark">
              <Icon className="size-5" aria-hidden="true" />
            </span>
          )}
          <div className="min-w-0">
            <h2 id={id} className="text-lg font-bold leading-tight">{title}</h2>
            {description && <p className="mt-0.5 text-sm text-mute">{description}</p>}
          </div>
        </div>
        {action && <div className="shrink-0">{action}</div>}
      </div>
      {children}
    </section>
  );
}

/** A text link styled for the top-right corner of a card. */
export function CardLink({ href, children }: { href: string; children: React.ReactNode }) {
  return (
    <Link href={href} className="inline-flex min-h-9 items-center gap-1 text-sm font-semibold text-pitch-dark hover:underline">
      {children}
      <ArrowRight className="size-3.5" aria-hidden="true" />
    </Link>
  );
}

export function Empty({ children }: { children: React.ReactNode }) {
  return <p className="rounded-xl border border-dashed border-line bg-chalk/60 p-4 text-sm text-mute">{children}</p>;
}

export function ProgressBar({ pct, label, tone = 'pitch' }: { pct: number; label: string; tone?: 'pitch' | 'sun' }) {
  return (
    <div className="h-2 overflow-hidden rounded-full bg-line/70" role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100} aria-label={label}>
      <div className={cn('h-full rounded-full transition-[width] duration-700', tone === 'sun' ? 'bg-sun' : 'bg-pitch')} style={{ width: `${pct}%` }} />
    </div>
  );
}

/** Loading placeholder shaped like a card. */
export function CardSkeleton({ className }: { className?: string }) {
  return (
    <div className={cn('card animate-pulse p-6', className)} aria-hidden="true">
      <div className="h-5 w-40 rounded bg-line/70" />
      <div className="mt-4 h-4 w-full rounded bg-line/50" />
      <div className="mt-2 h-4 w-2/3 rounded bg-line/50" />
    </div>
  );
}
