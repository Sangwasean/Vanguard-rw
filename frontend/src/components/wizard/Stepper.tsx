import { Check } from 'lucide-react';
import { STEPS } from '@/lib/wizard';
import { cn } from '@/lib/utils';

export function Stepper({ step, onJump }: { step: number; onJump: (i: number) => void }) {
  return (
    <nav aria-label="Progress">
      {/* Compact version for phones */}
      <div className="md:hidden">
        <p className="text-sm font-medium text-mute">Step {step + 1} of {STEPS.length}: <span className="text-ink">{STEPS[step]}</span></p>
        <div className="mt-2 h-2 overflow-hidden rounded-full bg-line" role="progressbar" aria-valuemin={1} aria-valuemax={STEPS.length} aria-valuenow={step + 1} aria-label="Profile progress">
          <div className="h-full bg-pitch transition-all" style={{ width: `${((step + 1) / STEPS.length) * 100}%` }} />
        </div>
      </div>

      <ol className="hidden gap-2 md:flex">
        {STEPS.map((label, i) => {
          const done = i < step;
          const current = i === step;
          return (
            <li key={label} className="flex-1">
              <button
                type="button"
                disabled={i > step}
                onClick={() => onJump(i)}
                aria-current={current ? 'step' : undefined}
                className={cn(
                  'flex w-full items-center gap-2 rounded-lg border px-3 py-2 text-left text-sm font-medium',
                  current ? 'border-pitch bg-pitch-soft text-pitch-dark' : done ? 'border-line bg-white hover:bg-pitch-soft' : 'border-line bg-chalk text-mute'
                )}
              >
                <span className={cn('flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-xs font-bold', done ? 'bg-pitch text-white' : current ? 'bg-pitch text-white' : 'bg-line text-mute')}>
                  {done ? <Check className="h-3.5 w-3.5" aria-hidden="true" /> : i + 1}
                </span>
                <span className="truncate">{label}</span>
              </button>
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
