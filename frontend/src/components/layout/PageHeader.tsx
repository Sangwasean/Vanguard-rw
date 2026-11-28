import type { LucideIcon } from 'lucide-react';
import { cn } from '@/lib/utils';

/**
 * The heading block every app page starts with: an icon tile, the title, an optional line of context,
 * and actions aligned to the right on wide screens.
 */
export function PageHeader({
  title,
  description,
  icon: Icon,
  eyebrow,
  actions,
  className,
}: {
  title: React.ReactNode;
  description?: React.ReactNode;
  icon?: LucideIcon;
  eyebrow?: string;
  actions?: React.ReactNode;
  className?: string;
}) {
  return (
    <header className={cn('mb-6 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between', className)}>
      <div className="flex min-w-0 items-start gap-4">
        {Icon && (
          <span className="hidden size-12 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-pitch to-pitch-dark text-white shadow-sm sm:flex">
            <Icon className="size-6" aria-hidden="true" />
          </span>
        )}
        <div className="min-w-0">
          {eyebrow && <p className="eyebrow mb-1 text-pitch">{eyebrow}</p>}
          <h1 className="text-3xl font-extrabold leading-tight tracking-tight">{title}</h1>
          {description && <p className="mt-1 max-w-2xl text-[15px] text-mute">{description}</p>}
        </div>
      </div>
      {actions && <div className="flex shrink-0 flex-wrap gap-2">{actions}</div>}
    </header>
  );
}

/** A centred message card for empty, signed-out and not-permitted states. */
export function NoticeCard({
  title,
  children,
  icon: Icon,
  actions,
}: {
  title: string;
  children?: React.ReactNode;
  icon?: LucideIcon;
  actions?: React.ReactNode;
}) {
  return (
    <div className="card mx-auto max-w-xl p-8 text-center">
      {Icon && (
        <span className="mx-auto mb-4 flex size-14 items-center justify-center rounded-2xl bg-pitch-soft text-pitch-dark">
          <Icon className="size-7" aria-hidden="true" />
        </span>
      )}
      <h1 className="text-2xl font-extrabold">{title}</h1>
      {children && <div className="mt-2 text-[15px] text-mute">{children}</div>}
      {actions && <div className="mt-6 flex flex-wrap justify-center gap-3">{actions}</div>}
    </div>
  );
}
