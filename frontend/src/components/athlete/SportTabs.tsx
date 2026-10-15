'use client';

import { useState } from 'react';
import type { Athlete, SportKey } from '@/lib/types';
import { SPORT_CONFIG } from '@/lib/sports';
import { cn } from '@/lib/utils';
import { StatGrid } from './StatGrid';
import { PositionMap } from './PositionMap';
import { SwimPBTable } from './SwimPBTable';
import { HighlightReel } from './HighlightReel';

export function SportTabs({ athlete }: { athlete: Athlete }) {
  const [active, setActive] = useState<SportKey>(athlete.sports[0].sport);
  const profile = athlete.sports.find((s) => s.sport === active) ?? athlete.sports[0];
  const clips = athlete.clips.filter((c) => c.sport === profile.sport);
  const attrs = profile.attributes;

  return (
    <section aria-labelledby="sport-heading">
      <h2 id="sport-heading" className="sr-only">Sport profile</h2>

      {athlete.sports.length > 1 && (
        <div role="tablist" aria-label="Sports" className="mb-4 flex gap-2 overflow-x-auto">
          {athlete.sports.map((s) => (
            <button
              key={s.sport}
              role="tab"
              id={`tab-${s.sport}`}
              aria-selected={s.sport === active}
              aria-controls={`panel-${s.sport}`}
              onClick={() => setActive(s.sport)}
              className={cn('min-h-[44px] shrink-0 rounded-lg px-4 text-sm font-semibold ring-1', s.sport === active ? 'bg-pitch text-white ring-pitch' : 'bg-white ring-line')}
            >
              {SPORT_CONFIG[s.sport].label}
            </button>
          ))}
        </div>
      )}

      <div role="tabpanel" id={`panel-${profile.sport}`} aria-labelledby={`tab-${profile.sport}`} className="space-y-6">
        <div>
          <h3 className="mb-2 text-sm font-semibold">{SPORT_CONFIG[profile.sport].label} stats</h3>
          <StatGrid profile={profile} />
        </div>

        <PositionMap
          sport={profile.sport}
          position={profile.position}
          secondary={(attrs.secondaryPositions as string[] | undefined) ?? []}
        />

        {profile.sport === 'SWIMMING' && !!attrs.pbs && (
          <SwimPBTable pbs={attrs.pbs as Record<string, Record<string, string>>} pool={attrs.poolType as string | undefined} />
        )}

        <HighlightReel key={profile.sport} clips={clips} />
      </div>
    </section>
  );
}
