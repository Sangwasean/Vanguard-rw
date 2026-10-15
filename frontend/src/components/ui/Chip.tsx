import { cn } from '@/lib/utils';

export function Chip({ children, tone = 'neutral', className }: {
  children: React.ReactNode;
  tone?: 'neutral' | 'green' | 'sun' | 'dark';
  className?: string;
}) {
  const tones = {
    neutral: 'bg-chalk text-ink ring-line',
    green: 'bg-pitch-soft text-pitch-dark ring-pitch/20',
    sun: 'bg-sun-soft text-ink ring-sun',
    dark: 'bg-white/10 text-white ring-white/25',
  };
  return (
    <span className={cn('inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-medium ring-1', tones[tone], className)}>
      {children}
    </span>
  );
}
