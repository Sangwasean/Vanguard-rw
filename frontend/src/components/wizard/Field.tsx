export const ariaErr = (id: string, error?: string) =>
  error ? ({ 'aria-invalid': true, 'aria-describedby': `${id}-err` } as const) : ({} as const);

export function Field({
  id, label, error, hint, children, className,
}: {
  id: string;
  label: string;
  error?: string;
  hint?: string;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <div className={className}>
      <label htmlFor={id} className="label">{label}</label>
      {children}
      {hint && !error && <p className="mt-1 text-xs text-mute">{hint}</p>}
      {error && <p id={`${id}-err`} role="alert" className="mt-1 text-sm font-medium text-danger">{error}</p>}
    </div>
  );
}
