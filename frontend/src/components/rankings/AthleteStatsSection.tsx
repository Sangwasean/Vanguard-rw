'use client';

import { useEffect, useState } from 'react';
import { BarChart3, ShieldCheck } from 'lucide-react';
import { formatRating, getAthleteStats, getStatMetrics, type StatLine, type StatMetricsReference } from '@/lib/api-rankings';
import { useSession } from '@/lib/session';
import { SPORT_CONFIG } from '@/lib/sports';
import { formatDate } from '@/lib/utils';
import { RankBadge } from './RankBadge';

/**
 * Registrar-recorded statistics on a portfolio, with each season's national rank and where the numbers came from.
 * Renders nothing when there are no statistics or the viewer may not see them.
 */
export function AthleteStatsSection({ slug }: { slug: string }) {
  const { accessToken } = useSession();
  const [lines, setLines] = useState<StatLine[] | null>(null);
  const [reference, setReference] = useState<StatMetricsReference | null>(null);

  useEffect(() => {
    if (!accessToken) return;
    let active = true;
    Promise.all([getAthleteStats(accessToken, slug), getStatMetrics()])
      .then(([stats, metrics]) => {
        if (!active) return;
        setLines(stats);
        setReference(metrics);
      })
      .catch(() => { if (active) setLines([]); });
    return () => { active = false; };
  }, [accessToken, slug]);

  if (!lines || lines.length === 0 || !reference) return null;

  return (
    <section aria-labelledby="stats-heading">
      <h2 id="stats-heading" className="mb-1 flex items-center gap-2 text-xl font-bold">
        <BarChart3 className="size-5 text-pitch" aria-hidden="true" />
        Verified statistics
      </h2>
      <p className="mb-4 flex items-center gap-1.5 text-sm text-mute">
        <ShieldCheck className="size-4 text-pitch" aria-hidden="true" />
        Recorded by club registrars. Only these numbers count towards rankings.
      </p>
      <ul className="space-y-3">
        {lines.map((line) => {
          const definition = reference.sports[line.sport];
          return (
            <li key={line.id} className="panel p-4">
              <div className="flex flex-wrap items-center gap-2">
                <h3 className="font-bold">{SPORT_CONFIG[line.sport].label} · {line.season} season</h3>
                {line.rank && <RankBadge rank={line.rank} />}
              </div>
              <dl className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-4">
                {definition.metrics.filter((metric) => line.metrics[metric.key] !== undefined).map((metric) => (
                  <div key={metric.key} className="rounded-xl bg-chalk p-3">
                    <dt className="text-[11px] leading-tight text-mute">{metric.label}</dt>
                    <dd className="mt-0.5 font-display text-lg font-extrabold">{line.metrics[metric.key]}{metric.unit ? ` ${metric.unit}` : ''}</dd>
                  </div>
                ))}
              </dl>
              <p className="mt-3 text-xs text-mute">
                {line.qualified && line.rating !== null
                  ? <><span className="font-semibold text-ink">{line.ratingLabel}: {formatRating(line.rating, definition)}</span> · </>
                  : <>Not enough appearances to be ranked yet · </>}
                {line.organization ? `Recorded by the ${line.organization.name} registrar` : 'Recorded by a club registrar'}, {formatDate(line.recordedAt)}
              </p>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
