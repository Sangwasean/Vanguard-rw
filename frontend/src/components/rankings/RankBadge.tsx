import { Medal, Trophy } from 'lucide-react';
import { categoryLabel, type RankSummary } from '@/lib/api-rankings';
import { SPORT_CONFIG } from '@/lib/sports';
import { cn } from '@/lib/utils';

const MEDAL_TONE: Record<number, string> = {
  1: 'bg-sun text-ink ring-sun',
  2: 'bg-slate-200 text-ink ring-slate-300',
  3: 'bg-amber-200 text-ink ring-amber-300',
};

/** The athlete's national rank in their age group and category, e.g. "#2 · U16 Girls · Soccer". Top three get a medal colour. */
export function RankBadge({ rank, size = 'sm', className }: { rank: RankSummary; size?: 'sm' | 'md'; className?: string }) {
  const Icon = rank.rank <= 3 ? Trophy : Medal;
  return (
    <span
      title={`Ranked ${rank.rank} of ${rank.total} in ${categoryLabel(rank.ageGroup, rank.gender)} ${SPORT_CONFIG[rank.sport].label}, ${rank.season} season, from registrar-recorded statistics`}
      className={cn(
        'inline-flex items-center gap-1 rounded-full font-semibold ring-1',
        size === 'sm' ? 'px-2 py-0.5 text-xs' : 'px-3 py-1 text-sm',
        MEDAL_TONE[rank.rank] ?? 'bg-pitch-soft text-pitch-dark ring-pitch/25',
        className,
      )}
    >
      <Icon className={size === 'sm' ? 'size-3.5' : 'size-4'} aria-hidden="true" />
      #{rank.rank} · {categoryLabel(rank.ageGroup, rank.gender)} · {SPORT_CONFIG[rank.sport].label}
    </span>
  );
}
