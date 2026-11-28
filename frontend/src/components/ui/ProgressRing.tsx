import { cn } from '@/lib/utils';

/**
 * A circular progress meter. The value is announced to screen readers through `label`; the ring itself is decorative.
 */
export function ProgressRing({
  value,
  label,
  caption,
  size = 132,
  stroke = 12,
  tone = 'pitch',
  className,
  children,
}: {
  /** 0 to 100. */
  value: number;
  label: string;
  caption?: string;
  size?: number;
  stroke?: number;
  tone?: 'pitch' | 'sun' | 'lake';
  className?: string;
  children?: React.ReactNode;
}) {
  const clamped = Math.max(0, Math.min(100, Math.round(value)));
  const radius = (size - stroke) / 2;
  const circumference = 2 * Math.PI * radius;
  const colour = { pitch: 'stroke-pitch', sun: 'stroke-sun', lake: 'stroke-lake' }[tone];

  return (
    <div
      role="img"
      aria-label={`${label}: ${clamped}%`}
      className={cn('relative inline-flex shrink-0 items-center justify-center', className)}
      style={{ width: size, height: size }}
    >
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} className="-rotate-90" aria-hidden="true">
        <circle cx={size / 2} cy={size / 2} r={radius} fill="none" strokeWidth={stroke} className="stroke-line/70" />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={circumference * (1 - clamped / 100)}
          className={cn(colour, 'transition-[stroke-dashoffset] duration-700 ease-out')}
        />
      </svg>
      <span className="absolute inset-0 flex flex-col items-center justify-center text-center" aria-hidden="true">
        {children ?? (
          <>
            <span className="font-display text-3xl font-extrabold leading-none">{clamped}%</span>
            {caption && <span className="mt-1 max-w-[80%] text-[11px] leading-tight text-mute">{caption}</span>}
          </>
        )}
      </span>
    </div>
  );
}
