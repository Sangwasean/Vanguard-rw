import { cn } from '@/lib/utils';

export interface ChoiceOption<Value extends string> {
  value: Value;
  label: string;
}

export function ChoiceGroup<Value extends string>({
  id, name, label, options, value, onChange, error, hint,
}: {
  id: string;
  name: string;
  label: string;
  options: readonly ChoiceOption<Value>[];
  value: Value | '';
  onChange: (value: Value) => void;
  error?: string;
  hint?: string;
}) {
  const errorId = `${id}-error`;
  const hintId = `${id}-hint`;

  return (
    <fieldset aria-describedby={[error ? errorId : null, !error && hint ? hintId : null].filter(Boolean).join(' ') || undefined}>
      <legend className="label">{label}</legend>
      <div className="grid grid-cols-2 gap-2">
        {options.map((option) => {
          const selected = value === option.value;

          return (
            <label key={option.value} className={cn(
              'flex min-h-12 cursor-pointer items-center gap-2.5 rounded-lg border px-3 py-2 text-sm font-medium transition-colors',
              'has-[:focus-visible]:outline has-[:focus-visible]:outline-[3px] has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-lake',
              selected ? 'border-pitch bg-pitch-soft text-pitch-dark' : 'border-line bg-white hover:border-pitch/60 hover:bg-chalk',
              error && 'border-danger/60',
            )}>
              <input
                type="radio"
                id={`${id}-${option.value}`}
                name={name}
                value={option.value}
                checked={selected}
                onChange={() => onChange(option.value)}
                aria-invalid={error ? true : undefined}
                aria-describedby={error ? errorId : !error && hint ? hintId : undefined}
                className="size-4 shrink-0 accent-pitch"
              />
              <span className="leading-snug">{option.label}</span>
            </label>
          );
        })}
      </div>
      {hint && !error && <p id={hintId} className="mt-1 text-xs text-mute">{hint}</p>}
      {error && <p id={errorId} role="alert" className="mt-1 text-sm text-danger">{error}</p>}
    </fieldset>
  );
}
