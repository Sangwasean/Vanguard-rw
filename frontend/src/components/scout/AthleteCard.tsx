import Link from 'next/link';
import { Bookmark, BookmarkCheck, MapPin, Play } from 'lucide-react';
import type { Athlete, SportKey } from '@/lib/types';
import { fullName } from '@/lib/utils';
import { SPORT_CONFIG, positionLabel, topStats } from '@/lib/sports';
import { Avatar } from '@/components/ui/Avatar';
import { Chip } from '@/components/ui/Chip';
import { VerifiedBadge } from '@/components/ui/VerifiedBadge';
import { RankBadge } from '@/components/rankings/RankBadge';
import type { RankSummary } from '@/lib/api-rankings';

export function AthleteCard({
  athlete, sport, shortlisted, onToggleShortlist,
}: {
  athlete: Athlete;
  sport?: SportKey | '';
  shortlisted: boolean;
  onToggleShortlist: (id: string) => void;
}) {
  const name = fullName(athlete);
  const bestRank = (athlete as { bestRank?: RankSummary | null }).bestRank ?? null;
  const stats = topStats(athlete, sport || undefined);
  const clipCount = athlete.clips.filter((c) => !sport || c.sport === sport).length;

  return (
    <article className="panel flex flex-col p-4">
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
          onClick={() => onToggleShortlist(athlete.id)}
          aria-pressed={shortlisted}
          aria-label={shortlisted ? `Remove ${name} from shortlist` : `Add ${name} to shortlist`}
          className="-mr-2 -mt-1 flex h-11 w-11 items-center justify-center rounded-lg text-pitch-dark hover:bg-pitch-soft"
        >
          {shortlisted ? <BookmarkCheck className="h-5 w-5" aria-hidden="true" /> : <Bookmark className="h-5 w-5" aria-hidden="true" />}
        </button>
      </div>

      <div className="mt-3 flex flex-wrap gap-2">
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

      {stats.length > 0 && (
        <dl className="mt-3 grid grid-cols-3 gap-2 border-t border-line pt-3">
          {stats.map((s) => (
            <div key={s.label}>
              <dt className="text-[11px] leading-tight text-mute">{s.label}</dt>
              <dd className="font-display text-base font-bold leading-tight">{s.text}</dd>
            </div>
          ))}
        </dl>
      )}

      <div className="mt-3 flex items-center justify-between border-t border-line pt-3 text-sm">
        <span className="inline-flex items-center gap-1 text-mute">
          <Play className="h-3.5 w-3.5" aria-hidden="true" />
          {clipCount} {clipCount === 1 ? 'video' : 'videos'}
        </span>
        <Link href={`/athletes/${athlete.slug}`} className="font-semibold text-pitch-dark hover:underline">View portfolio</Link>
      </div>
    </article>
  );
}
