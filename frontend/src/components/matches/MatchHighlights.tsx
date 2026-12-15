import { Star } from 'lucide-react';
import type { MatchSummary } from '@/lib/api-matches';
import { cn } from '@/lib/utils';

/** The match's top performers by the sport's headline statistic: "Aline U. · 3 goals". */
export function MatchHighlights({ match, className }: { match: MatchSummary; className?: string }) {
  if (match.highlights.length === 0) return null;

  return (
    <div className={className}>
      <p className="text-xs font-bold uppercase tracking-wider text-mute">Top performers</p>
      <ul className="mt-2 flex flex-wrap gap-2">
        {match.highlights.map((player) => (
          <li key={`${player.side}-${player.name}`} className={cn('inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-sm', player.side === 'home' ? 'bg-pitch-soft text-pitch-dark' : 'bg-sky-50 text-lake')}>
            <Star className="size-3.5" aria-hidden="true" />
            <span className="font-semibold">{player.name}</span>
            <span className="text-ink/70">· {player.value} {player.value === 1 ? singular(player.label) : player.label.toLowerCase()}</span>
            <span className="sr-only">for {match[player.side].name}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

const singular = (label: string) => label.toLowerCase().replace(/s$/, '');
