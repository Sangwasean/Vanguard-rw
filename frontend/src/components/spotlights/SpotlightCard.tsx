import { Sparkles } from 'lucide-react';
import { STAT_LABEL, type Spotlight } from '@/lib/api-spotlights';
import { positionLabel, SPORT_CONFIG } from '@/lib/sports';
import { formatDate } from '@/lib/utils';

const numberFormat = new Intl.NumberFormat('en-GB', { maximumFractionDigits: 1 });

/** One featured athlete: who, why, and the verified numbers behind it. */
export function SpotlightCard({ spotlight, children }: { spotlight: Spotlight; children?: React.ReactNode }) {
  const position = spotlight.athlete?.position ? positionLabel(spotlight.sport, spotlight.athlete.position) : null;
  return (
    <article className="panel flex flex-col p-5">
      <p className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wide text-pitch-dark">
        <Sparkles className="size-3.5" aria-hidden="true" />{spotlight.categoryLabel}
      </p>
      <h3 className="mt-2 text-lg font-extrabold">{spotlight.team?.name ?? spotlight.athlete?.name}</h3>
      <p className="text-sm text-mute">{[SPORT_CONFIG[spotlight.sport]?.label, position, spotlight.team?.district ?? spotlight.athlete?.district].filter(Boolean).join(' · ')}</p>
      {spotlight.headline !== spotlight.categoryLabel && <p className="mt-3 font-semibold">{spotlight.headline}</p>}
      <p className="mt-1 text-sm">{spotlight.reason}</p>
      {Object.keys(spotlight.stats).length > 0 && (
        <dl className="mt-3 flex flex-wrap gap-x-5 gap-y-2 text-sm">
          {Object.entries(spotlight.stats).map(([key, value]) => (
            <div key={key}>
              <dt className="text-xs text-mute">{STAT_LABEL[key] ?? key}</dt>
              <dd className="font-bold tabular-nums">{numberFormat.format(value)}</dd>
            </div>
          ))}
        </dl>
      )}
      <p className="mt-3 text-xs text-mute">{formatDate(spotlight.periodStart)} – {formatDate(spotlight.periodEnd)} · from verified match game boards</p>
      {children && <div className="mt-4 flex flex-wrap gap-2 border-t border-line pt-4">{children}</div>}
    </article>
  );
}
