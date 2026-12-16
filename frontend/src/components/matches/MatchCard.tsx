import Link from 'next/link';
import { ChevronRight } from 'lucide-react';
import type { MatchSummary } from '@/lib/api-matches';
import { MatchBanner } from './MatchBanner';
import { MatchHighlights } from './MatchHighlights';

/** One fixture or result in the matches list. The whole card opens the match centre. */
export function MatchCard({ match }: { match: MatchSummary }) {
  return (
    <article className="group panel relative overflow-hidden transition-shadow hover:shadow-lg">
      <MatchBanner match={match} />
      <div className="flex items-start justify-between gap-3 p-4">
        <div className="min-w-0 space-y-3">
          <h2 className="truncate font-extrabold leading-tight">
            <Link href={`/matches/${match.id}`} className="after:absolute after:inset-0 group-hover:underline">{match.title}</Link>
          </h2>
          <MatchHighlights match={match} />
        </div>
        <ChevronRight className="mt-0.5 size-5 shrink-0 text-mute transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
      </div>
    </article>
  );
}
