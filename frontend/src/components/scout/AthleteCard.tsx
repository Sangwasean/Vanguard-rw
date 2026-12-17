import Link from 'next/link';
import { BarChart3, Bookmark, BookmarkCheck, MapPin } from 'lucide-react';
import type { Athlete, SportKey } from '@/lib/types';
import { fullName } from '@/lib/utils';
import { SPORT_CONFIG, positionLabel } from '@/lib/sports';
import { Avatar } from '@/components/ui/Avatar';
import { Chip } from '@/components/ui/Chip';
import { VerifiedBadge } from '@/components/ui/VerifiedBadge';
import { RankBadge } from '@/components/rankings/RankBadge';
import type { RankSummary } from '@/lib/api-rankings';

export function AthleteCard({
  athlete, sport, shortlisted, busy, onToggleShortlist,
}: {
  athlete: Athlete;
  sport?: SportKey | '';
  shortlisted: boolean;
  busy: boolean;
  onToggleShortlist: () => void;
}) {
  const name = fullName(athlete);
  const bestRank = (athlete as { bestRank?: RankSummary | null }).bestRank ?? null;

  return (
    <article className="panel flex flex-col gap-3 p-4">
      <div className="flex items-start gap-3">
        <Avatar name={name} size="md" />
        <div className="min-w-0 flex-1">
          <h3 className="truncate text-lg font-bold leading-tight">
            <Link href={`/athletes/${athlete.slug}`} className="hover:underline">{name}</Link>
          </h3>
          <p className="mt-0.5 flex items-center gap-1 text-sm text-mute">
            <MapPin className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span className="truncate">Age {athlete.age}, {athlete.district}</span>
          </p>
        </div>
        <button
          type="button"
          disabled={busy}
          onClick={onToggleShortlist}
          aria-pressed={shortlisted}
          aria-label={shortlisted ? `Remove ${name} from shortlist` : `Add ${name} to shortlist`}
          className="-mr-2 -mt-1 flex h-11 w-11 items-center justify-center rounded-lg text-pitch-dark hover:bg-pitch-soft"
        >
          {shortlisted ? <BookmarkCheck className="h-5 w-5" aria-hidden="true" /> : <Bookmark className="h-5 w-5" aria-hidden="true" />}
        </button>
      </div>

      <div className="flex flex-wrap gap-2">
        {bestRank && <RankBadge rank={bestRank} />}
        {athlete.verified && <VerifiedBadge compact />}
        {athlete.sports
          .filter((s) => !sport || s.sport === sport)
          .map((s) => (
            <Chip key={s.sport} tone="green">
              {SPORT_CONFIG[s.sport].label}
              {s.position ? `, ${positionLabel(s.sport, s.position)}` : ''}
            </Chip>
          ))}
      </div>

      <div className="mt-auto flex items-center justify-between gap-3 border-t border-line pt-3 text-sm">
        <span className="inline-flex min-w-0 items-center gap-1.5 text-mute">
          <BarChart3 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          {bestRank ? (
            <span className="truncate">
              {bestRank.sport === 'SWIMMING' ? 'Best 50 m' : 'Rating'}{' '}
              <strong className="font-semibold text-ink">{bestRank.rating.toFixed(2)}{bestRank.sport === 'SWIMMING' ? ' s' : ''}</strong>
            </span>
          ) : (
            <span className="truncate">Not ranked yet</span>
          )}
        </span>
        <Link href={`/athletes/${athlete.slug}`} className="shrink-0 whitespace-nowrap font-semibold text-pitch-dark hover:underline">View portfolio</Link>
      </div>
    </article>
  );
}
