'use client';

import { useState } from 'react';
import type { Athlete, SportKey } from '@/lib/types';
import { SPORT_CONFIG, positionLabel } from '@/lib/sports';
import { cn } from '@/lib/utils';
import { PositionMap } from './PositionMap';

const SIDE_LABEL: Record<string, string> = { LEFT: 'Left', RIGHT: 'Right', BOTH: 'Both' };
const STYLE_LABEL: Record<string, string> = {
  FREESTYLE: 'Freestyle',
  BACKSTROKE: 'Backstroke',
  BREASTSTROKE: 'Breaststroke',
  BUTTERFLY: 'Butterfly',
  ONE_HAND: 'One-handed backhand',
  TWO_HAND: 'Two-handed backhand',
};

/**
 * The athlete's sports, one tab each: the details their club registrar recorded (position, side or style, years
 * playing) and where they play. Match statistics and ranks live in the verified statistics section.
 */
export function SportTabs({ athlete }: { athlete: Athlete }) {
  const [active, setActive] = useState<SportKey>(athlete.sports[0].sport);
  const profile = athlete.sports.find((s) => s.sport === active) ?? athlete.sports[0];
  const details = profile as typeof profile & { style?: string | null; isPrimary?: boolean };
  const sideLabel = profile.sport === 'SOCCER' ? 'Preferred foot' : 'Dominant hand';

  const facts = [
    profile.position ? { label: 'Position', value: positionLabel(profile.sport, profile.position) } : null,
    profile.dominantSide ? { label: sideLabel, value: SIDE_LABEL[profile.dominantSide] ?? profile.dominantSide } : null,
    details.style ? { label: profile.sport === 'SWIMMING' ? 'Main stroke' : 'Backhand', value: STYLE_LABEL[details.style] ?? details.style } : null,
    profile.yearsPlaying != null ? { label: 'Years playing', value: String(profile.yearsPlaying) } : null,
  ].filter((fact): fact is { label: string; value: string } => fact !== null);

  return (
    <section aria-labelledby="sport-heading">
      <h2 id="sport-heading" className="mb-3 text-xl font-bold">Sport profile</h2>

      {athlete.sports.length > 1 && (
        <div role="tablist" aria-label="Sports" className="mb-4 flex gap-2 overflow-x-auto">
          {athlete.sports.map((s) => (
            <button
              key={s.sport}
              type="button"
              role="tab"
              id={`tab-${s.sport}`}
              aria-selected={s.sport === active}
              aria-controls={`panel-${s.sport}`}
              onClick={() => setActive(s.sport)}
              className={cn('min-h-[44px] shrink-0 rounded-xl px-4 text-sm font-semibold ring-1', s.sport === active ? 'bg-pitch text-white ring-pitch' : 'bg-white ring-line')}
            >
              {SPORT_CONFIG[s.sport].label}
            </button>
          ))}
        </div>
      )}

      <div role="tabpanel" id={`panel-${profile.sport}`} aria-labelledby={`tab-${profile.sport}`} className="space-y-6">
        {facts.length > 0 ? (
          <dl className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            {facts.map((fact) => (
              <div key={fact.label} className="card p-4">
                <dt className="text-xs text-mute">{fact.label}</dt>
                <dd className="mt-1 font-display text-lg font-extrabold leading-tight">{fact.value}</dd>
              </div>
            ))}
          </dl>
        ) : (
          <p className="rounded-xl border border-dashed border-line bg-chalk/60 p-4 text-sm text-mute">
            The club registrar has not recorded {SPORT_CONFIG[profile.sport].label.toLowerCase()} details yet.
          </p>
        )}

        {SPORT_CONFIG[profile.sport].positions.length > 0 && (
          <PositionMap sport={profile.sport} position={profile.position} secondary={[]} />
        )}
      </div>
    </section>
  );
}
