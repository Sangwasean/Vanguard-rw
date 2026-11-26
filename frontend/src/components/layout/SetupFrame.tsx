import Link from 'next/link';
import { ArrowLeft, Check } from 'lucide-react';
import { VanguardMark } from './VanguardMark';

export function SetupFrame({
  title,
  subtitle,
  steps,
  step,
  onJump,
  exitHref = '/dashboard',
  children,
}: {
  title: string;
  subtitle?: string;
  steps: readonly string[];
  step: number;
  onJump?: (index: number) => void;
  exitHref?: string;
  children: React.ReactNode;
}) {
  const total = Math.max(steps.length, 1);
  const clampedStep = Math.min(Math.max(step, 0), total - 1);
  const pct = Math.round(((clampedStep + 1) / total) * 100);
  const trackRatio = total > 1 ? clampedStep / (total - 1) : 1;
  const ringRadius = 18;
  const ringCircumference = 2 * Math.PI * ringRadius;
  const ringOffset = ringCircumference * (1 - (clampedStep + 1) / total);

  return (
    <div className="grid min-h-dvh w-full bg-white lg:grid-cols-[minmax(20rem,25rem)_minmax(0,1fr)]">
      <aside className="relative overflow-hidden bg-pitch-dark px-5 py-6 text-white sm:px-8 lg:px-10 lg:py-10">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-24 -top-24 size-64 rounded-full bg-sun/10 blur-3xl"
        />
        <div className="relative lg:sticky lg:top-10">
          <div className="flex items-center justify-between gap-4">
            <VanguardMark />
            <span className="rounded-full bg-white/10 px-2.5 py-1 text-[11px] font-bold tracking-wide text-sun lg:hidden">
              {pct}%
            </span>
          </div>

          <div className="mt-6 flex items-center justify-between gap-4 lg:mt-10">
            <div>
              <p className="font-display text-2xl font-extrabold tracking-tight">{title}</p>
              {subtitle && (
                <p className="mt-1 text-xs leading-relaxed text-pitch-soft/85">{subtitle}</p>
              )}
            </div>

            <div className="relative hidden size-14 shrink-0 place-items-center lg:grid" aria-hidden="true">
              <svg className="size-14 -rotate-90" viewBox="0 0 44 44">
                <circle
                  cx="22"
                  cy="22"
                  r={ringRadius}
                  fill="none"
                  stroke="rgba(255,255,255,0.16)"
                  strokeWidth="4"
                />
                <circle
                  cx="22"
                  cy="22"
                  r={ringRadius}
                  fill="none"
                  stroke="#F5B700"
                  strokeWidth="4"
                  strokeLinecap="round"
                  strokeDasharray={ringCircumference}
                  strokeDashoffset={ringOffset}
                  className="transition-[stroke-dashoffset] duration-500 ease-out"
                />
              </svg>
              <span className="absolute font-display text-xs font-extrabold text-white">
                {pct}%
              </span>
            </div>
          </div>

          {/* Mobile connected node progress graph */}
          <div className="mt-5 lg:hidden">
            <div className="flex items-center justify-between text-xs font-semibold text-pitch-soft">
              <span>
                Step {clampedStep + 1} of {total} · {steps[clampedStep]}
              </span>
            </div>
            <div className="relative mt-3 flex items-center justify-between" aria-label="Setup progress">
              <div className="absolute inset-x-3 top-1/2 h-0.5 -translate-y-1/2 bg-white/15" aria-hidden="true" />
              <div
                className="absolute left-3 top-1/2 h-0.5 -translate-y-1/2 bg-sun transition-all duration-500 ease-out"
                style={{ width: `calc((100% - 1.5rem) * ${trackRatio})` }}
                aria-hidden="true"
              />
              {steps.map((label, index) => {
                const done = index < clampedStep;
                const active = index === clampedStep;
                return (
                  <button
                    key={label}
                    type="button"
                    disabled={!onJump || index >= clampedStep}
                    onClick={() => onJump?.(index)}
                    aria-label={`Step ${index + 1}: ${label}`}
                    aria-current={active ? 'step' : undefined}
                    className={`relative z-10 grid size-6 place-items-center rounded-full text-[11px] font-bold transition-all duration-300 ${
                      done
                        ? 'bg-sun text-ink'
                        : active
                          ? 'bg-white text-ink ring-4 ring-sun/35'
                          : 'border border-white/30 bg-pitch-dark text-white/70'
                    }`}
                  >
                    {done ? <Check size={12} aria-hidden="true" /> : index + 1}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Desktop connected vertical progress graph */}
          <div className="mt-6 hidden lg:block">
            <div className="mb-5 rounded-xl border border-white/10 bg-white/5 p-3.5">
              <div className="flex items-center justify-between text-xs font-semibold text-pitch-soft">
                <span>
                  Step {clampedStep + 1} of {total}
                </span>
                <span className="text-sun">{clampedStep} completed</span>
              </div>
              <div className="mt-2.5 flex gap-1.5" aria-hidden="true">
                {steps.map((label, index) => (
                  <span
                    key={label}
                    className={`h-1.5 flex-1 rounded-full transition-all duration-500 ${
                      index < clampedStep
                        ? 'bg-sun'
                        : index === clampedStep
                          ? 'bg-white'
                          : 'bg-white/15'
                    }`}
                  />
                ))}
              </div>
            </div>

            <nav aria-label="Setup progress" className="relative">
              <div
                aria-hidden="true"
                className="absolute bottom-6 left-[1.6875rem] top-6 w-0.5 bg-white/15"
              />
              <div
                aria-hidden="true"
                className="absolute left-[1.6875rem] top-6 w-0.5 bg-sun transition-all duration-500 ease-out"
                style={{
                  height:
                    total > 1
                      ? `calc((100% - 3rem) * ${trackRatio})`
                      : '0px',
                }}
              />

              <ol className="relative space-y-2">
                {steps.map((label, index) => {
                  const done = index < clampedStep;
                  const active = index === clampedStep;
                  const clickable = Boolean(onJump && index < clampedStep);

                  return (
                    <li key={label}>
                      <button
                        type="button"
                        disabled={!clickable}
                        aria-current={active ? 'step' : undefined}
                        onClick={() => onJump?.(index)}
                        className={`group flex min-h-12 w-full items-center gap-3.5 rounded-xl px-3.5 py-2 text-left transition-all duration-200 ${
                          active
                            ? 'bg-white text-ink shadow-md'
                            : clickable
                              ? 'text-white/90 hover:bg-white/10'
                              : 'text-white/60'
                        }`}
                      >
                        <span
                          className={`relative z-10 grid size-7 shrink-0 place-items-center rounded-full text-xs font-extrabold transition-all duration-300 ${
                            done
                              ? 'bg-sun text-ink shadow-sm'
                              : active
                                ? 'bg-sun text-ink ring-4 ring-sun/30'
                                : 'border border-white/25 bg-pitch-dark text-white/75'
                          }`}
                        >
                          {done ? <Check size={14} aria-label="Completed" /> : index + 1}
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="block truncate text-sm font-semibold">{label}</span>
                        </span>
                        {done && (
                          <span className="text-[10px] font-bold uppercase tracking-wider text-sun/90">
                            Done
                          </span>
                        )}
                      </button>
                    </li>
                  );
                })}
              </ol>
            </nav>
          </div>
        </div>
      </aside>

      <div className="flex min-w-0 flex-col bg-chalk/40 px-5 pb-12 pt-5 sm:px-10 lg:px-16 lg:py-10">
        <div className="mx-auto w-full max-w-3xl flex-1">
          <Link
            href={exitHref}
            className="mb-6 inline-flex min-h-10 items-center gap-2 rounded-lg px-2 text-sm font-semibold text-pitch-dark transition-colors hover:bg-pitch-soft/60 hover:underline"
          >
            <ArrowLeft size={16} aria-hidden="true" />
            {exitHref === '/' ? 'Back to home' : 'Back to dashboard'}
          </Link>
          <div className="rounded-2xl border border-line bg-white p-6 shadow-sm sm:p-8 lg:p-10">
            {children}
          </div>
        </div>
      </div>
    </div>
  );
}
