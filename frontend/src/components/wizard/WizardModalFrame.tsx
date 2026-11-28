'use client';

import { useEffect, useRef } from 'react';
import { Check, X } from 'lucide-react';
import { cn } from '@/lib/utils';

/**
 * A full-height modal for multi-step forms: a header with the step tracker and a close button, and a scrolling body.
 * Escape and the backdrop close it; page scrolling is locked while it is open.
 */
export function WizardModalFrame({
  title,
  subtitle,
  steps,
  step,
  onJump,
  onClose,
  children,
}: {
  title: string;
  subtitle?: string;
  steps: readonly string[];
  step: number;
  onJump?: (index: number) => void;
  onClose: () => void;
  children: React.ReactNode;
}) {
  const dialog = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const previous = document.activeElement as HTMLElement | null;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
      if (event.key !== 'Tab' || !dialog.current) return;
      const focusable = dialog.current.querySelectorAll<HTMLElement>(
        'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])',
      );
      if (focusable.length === 0) return;
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    };
    document.addEventListener('keydown', onKey);
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = '';
      previous?.focus?.();
    };
  }, [onClose]);

  const total = steps.length;
  const current = Math.min(step, total - 1);

  return (
    <div className="fixed inset-0 z-50 !m-0 flex items-end justify-center sm:items-center sm:p-6" role="presentation">
      <button type="button" aria-label="Close" tabIndex={-1} className="absolute inset-0 bg-ink/50 backdrop-blur-[2px]" onClick={onClose} />
      <div
        ref={dialog}
        role="dialog"
        aria-modal="true"
        aria-labelledby="wizard-modal-title"
        className="relative flex max-h-[96dvh] w-full max-w-3xl flex-col overflow-hidden rounded-t-3xl bg-white shadow-lift sm:max-h-[92dvh] sm:rounded-3xl"
      >
        <header className="relative shrink-0 border-b border-line/70 px-5 pb-4 pt-5 sm:px-8">
          <div className="absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-pitch via-pitch to-sun" aria-hidden="true" />
          <div className="flex items-start justify-between gap-4">
            <div className="min-w-0">
              <p className="eyebrow text-pitch">Step {current + 1} of {total}</p>
              <h2 id="wizard-modal-title" className="mt-1 text-xl font-extrabold">{title}</h2>
              {subtitle && <p className="mt-0.5 text-sm text-mute">{subtitle}</p>}
            </div>
            <button type="button" onClick={onClose} aria-label="Close" className="-mr-2 flex size-11 shrink-0 items-center justify-center rounded-xl text-mute hover:bg-chalk hover:text-ink">
              <X className="size-5" aria-hidden="true" />
            </button>
          </div>
          <ol className="mt-4 grid gap-2" style={{ gridTemplateColumns: `repeat(${total}, minmax(0, 1fr))` }} aria-label="Progress">
            {steps.map((label, index) => {
              const done = index < current;
              const active = index === current;
              const content = (
                <>
                  <span className={cn('h-1.5 w-full rounded-full', done || active ? 'bg-pitch' : 'bg-line')} aria-hidden="true" />
                  <span className={cn('mt-1.5 flex items-center gap-1 truncate text-xs font-semibold', active ? 'text-ink' : 'text-mute')}>
                    {done && <Check className="size-3 shrink-0 text-pitch" aria-hidden="true" />}
                    <span className="truncate">{label}</span>
                  </span>
                </>
              );
              return (
                <li key={label} aria-current={active ? 'step' : undefined}>
                  {onJump && index !== current ? (
                    <button type="button" onClick={() => onJump(index)} className="flex w-full flex-col items-start text-left hover:opacity-80">{content}</button>
                  ) : (
                    <span className="flex flex-col items-start">{content}</span>
                  )}
                </li>
              );
            })}
          </ol>
        </header>
        <div className="min-h-0 flex-1 overflow-y-auto px-5 py-6 sm:px-8">{children}</div>
      </div>
    </div>
  );
}
