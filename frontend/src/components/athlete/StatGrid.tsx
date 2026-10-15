import type { SportProfile } from '@/lib/types';
import { SPORT_CONFIG, displayStat, statValue } from '@/lib/sports';

export function StatGrid({ profile }: { profile: SportProfile }) {
  const tiles = SPORT_CONFIG[profile.sport].statTiles;
  return (
    <dl className="grid grid-cols-2 gap-3 sm:grid-cols-3">
      {tiles.map((t) => {
        const v = statValue(profile, t.key);
        const missing = v === undefined || v === null || v === '';
        return (
          <div key={t.key} className="panel p-3">
            <dt className="text-xs font-medium text-mute">{t.label}</dt>
            <dd className={missing ? 'mt-1 text-sm text-mute' : 'mt-1 font-display text-2xl font-bold'}>
              {displayStat(t, v)}
            </dd>
          </div>
        );
      })}
    </dl>
  );
}
