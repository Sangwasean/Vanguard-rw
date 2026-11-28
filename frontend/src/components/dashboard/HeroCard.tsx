import Link from 'next/link';
import type { LucideIcon } from 'lucide-react';
import { ProgressRing } from '@/components/ui/ProgressRing';
import { buttonClass } from '@/lib/ui';
import { cn } from '@/lib/utils';

export interface HeroAction {
  href: string;
  label: string;
}

export interface HeroUpNext {
  icon: LucideIcon;
  label: string;
  title: string;
  meta?: string;
  href: string;
}

/**
 * The large card at the top of the dashboard: what to do next, with a progress ring summarising where the user stands.
 */
export function HeroCard({
  eyebrow,
  badge,
  title,
  subtitle,
  facts,
  upNext,
  primary,
  secondary,
  ring,
}: {
  eyebrow: string;
  badge?: string;
  title: string;
  subtitle?: string;
  facts?: string[];
  upNext?: HeroUpNext;
  primary: HeroAction;
  secondary?: HeroAction;
  ring?: { value: number; caption: string; label: string; tone?: 'pitch' | 'sun' | 'lake' };
}) {
  return (
    <section aria-labelledby="hero-title" className="card relative overflow-hidden">
      <div className="absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-pitch via-pitch to-sun" aria-hidden="true" />
      <div className="pointer-events-none absolute -right-24 -top-24 size-72 rounded-full bg-gradient-to-br from-sun-soft via-pitch-soft/60 to-transparent opacity-80 blur-2xl" aria-hidden="true" />
      <div className="relative flex flex-col gap-6 p-6 sm:p-8 md:flex-row md:items-center md:justify-between">
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <p className="eyebrow text-pitch">{eyebrow}</p>
            {badge && (
              <span className="rounded-full border border-line bg-white px-2.5 py-0.5 font-mono text-[11px] font-semibold text-ink/80">{badge}</span>
            )}
          </div>
          <h2 id="hero-title" className="mt-3 text-2xl font-extrabold leading-tight sm:text-3xl">{title}</h2>
          {subtitle && <p className="mt-2 max-w-2xl text-[15px] text-mute">{subtitle}</p>}
          {facts && facts.length > 0 && (
            <ul className="mt-3 flex flex-wrap gap-2">
              {facts.map((fact) => (
                <li key={fact} className="rounded-full bg-chalk px-3 py-1 text-xs font-medium text-ink/80 ring-1 ring-inset ring-line/70">{fact}</li>
              ))}
            </ul>
          )}
          <div className="mt-6 flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center">
            {upNext && <UpNext {...upNext} />}
            <div className="flex flex-wrap gap-3">
              <Link href={primary.href} className={buttonClass('primary', 'md', 'rounded-xl bg-gradient-to-r from-pitch to-pitch-dark shadow-sm hover:brightness-110')}>
                {primary.label}
              </Link>
              {secondary && (
                <Link href={secondary.href} className={buttonClass('outline', 'md', 'rounded-xl')}>
                  {secondary.label}
                </Link>
              )}
            </div>
          </div>
        </div>
        {ring && (
          <div className="flex justify-center md:pl-4">
            <ProgressRing value={ring.value} caption={ring.caption} label={ring.label} tone={ring.tone} size={148} stroke={13} />
          </div>
        )}
      </div>
    </section>
  );
}

function UpNext({ icon: Icon, label, title, meta, href }: HeroUpNext) {
  return (
    <Link href={href} className="flex min-h-14 items-center gap-3 rounded-xl border border-line bg-white/80 px-3 py-2 pr-4 hover:border-pitch/50 hover:bg-white">
      <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-gradient-to-br from-pitch to-pitch-dark text-white">
        <Icon className="size-4" aria-hidden="true" />
      </span>
      <span className="min-w-0">
        <span className="block text-xs text-mute">{label}</span>
        <span className="block max-w-[16rem] truncate text-sm font-semibold">{title}</span>
      </span>
      {meta && <span className={cn('ml-2 shrink-0 text-sm font-semibold text-pitch')}>{meta}</span>}
    </Link>
  );
}

export function HeroSkeleton() {
  return (
    <div className="card relative overflow-hidden p-8" aria-busy="true" aria-label="Loading">
      <div className="absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-pitch to-sun" aria-hidden="true" />
      <div className="flex animate-pulse items-center justify-between gap-6">
        <div className="flex-1">
          <div className="h-3 w-32 rounded bg-line/70" />
          <div className="mt-4 h-7 w-3/4 rounded bg-line/70" />
          <div className="mt-3 h-4 w-1/2 rounded bg-line/50" />
          <div className="mt-6 h-11 w-64 rounded-xl bg-line/50" />
        </div>
        <div className="hidden size-36 rounded-full border-[13px] border-line/60 md:block" />
      </div>
    </div>
  );
}
