'use client';

import { useCallback, useState } from 'react';
import Link from 'next/link';
import { Eye, Trophy } from 'lucide-react';
import type { MatchResultPost } from '@/lib/api-public';
import { matchWinner } from '@/lib/api-matches';
import { SPORT_CONFIG } from '@/lib/sports';
import { buttonClass } from '@/lib/ui';
import { formatDate } from '@/lib/utils';
import { MatchBanner } from '@/components/matches/MatchBanner';
import { MatchHighlights } from '@/components/matches/MatchHighlights';
import { MatchPreviewDialog } from '@/components/matches/MatchPreviewDialog';

/** A finished match, posted to everyone's feed when its registrars end the game board. */
export function MatchResultPostCard({ item, token }: { item: MatchResultPost; token: string }) {
  const { match } = item;
  const [previewing, setPreviewing] = useState(false);
  const close = useCallback(() => setPreviewing(false), []);
  const winner = matchWinner(match);

  return (
    <article className="panel overflow-hidden">
      <button type="button" onClick={() => setPreviewing(true)} className="block w-full text-left transition-[filter] hover:brightness-110" aria-label={`Preview the result of ${match.title}`}>
        <MatchBanner match={match} />
      </button>
      <div className="space-y-3 p-4">
        <div>
          <p className="flex items-center gap-2 text-xs font-bold text-pitch-dark">
            <Trophy className="h-4 w-4" aria-hidden="true" />Full time · {SPORT_CONFIG[match.sport].label}
          </p>
          <h2 className="mt-1 text-lg font-extrabold leading-tight">
            <Link href={`/matches/${match.id}`} className="hover:underline">{match.title}</Link>
          </h2>
          <p className="text-sm text-mute">
            {winner ? `${match[winner].name} won ${Math.max(match.homeScore ?? 0, match.awayScore ?? 0)}–${Math.min(match.homeScore ?? 0, match.awayScore ?? 0)}` : `${match.home.name} and ${match.away.name} drew ${match.homeScore}–${match.awayScore}`}
            {match.scoring === 'SETS' && ' in sets'}
          </p>
        </div>
        <MatchHighlights match={match} />
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line pt-3">
          <p className="text-xs text-mute">Final {formatDate(item.occurredAt, true)}</p>
          <div className="flex gap-2">
            <button type="button" onClick={() => setPreviewing(true)} className={buttonClass('outline', 'sm')}><Eye className="size-4" aria-hidden="true" />Preview result</button>
            <Link href={`/matches/${match.id}`} className={buttonClass('ghost', 'sm')}>Match centre</Link>
          </div>
        </div>
      </div>
      {previewing && <MatchPreviewDialog match={match} token={token} onClose={close} />}
    </article>
  );
}
