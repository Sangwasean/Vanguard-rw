'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { Bookmark, Columns3, Info } from 'lucide-react';
import { compareAthletes, MAX_COMPARED, type ComparedPlayer, type Comparison, type ComparisonRow } from '@/lib/api-compare';
import { positionLabel, SPORT_CONFIG, SPORT_KEYS } from '@/lib/sports';
import { canViewTalent, useSession } from '@/lib/session';
import { useShortlist } from '@/lib/use-shortlist';
import type { SportKey } from '@/lib/types';
import { buttonClass } from '@/lib/ui';
import { fullName } from '@/lib/utils';
import { PageHeader } from '@/components/layout/PageHeader';
import { RadarChart, SERIES } from '@/components/ui/RadarChart';

const dateFormat = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short' });
const numberFormat = new Intl.NumberFormat('en-GB', { maximumFractionDigits: 2 });

const isSport = (value: string | null): value is SportKey => !!value && (SPORT_KEYS as string[]).includes(value);

function formatValue(value: number | string | null, unit: string | null) {
  if (value === null) return '—';
  if (typeof value === 'string') return value;
  const text = numberFormat.format(value);
  return unit === '%' ? `${text}%` : unit ? `${text} ${unit}` : text;
}

/** Compare 2 to 4 athletes in one sport, side by side. The selection lives in the URL so it can be bookmarked. */
export function PlayerComparison() {
  const { apiUser, accessToken, ready } = useSession();
  const allowed = canViewTalent(apiUser);
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const { entries, busy: shortlistBusy, error: shortlistError } = useShortlist(allowed ? accessToken : null);

  const ids = useMemo(() => [...new Set((params.get('athletes') ?? '').split(',').filter(id => /^\d+$/.test(id)))].slice(0, MAX_COMPARED), [params]);
  const requestedSport = params.get('sport');
  const sport: SportKey = isSport(requestedSport) ? requestedSport : entries[0]?.athlete.sports[0]?.sport ?? 'SOCCER';
  const queryKey = ids.length >= 2 ? `${sport}:${ids.join(',')}` : null;

  const [result, setResult] = useState<{ key: string; data: Comparison } | null>(null);
  const [failure, setFailure] = useState<{ key: string; message: string } | null>(null);
  const comparison = result?.key === queryKey ? result.data : null;
  const error = failure?.key === queryKey ? failure.message : '';

  useEffect(() => {
    if (!accessToken || !allowed || !queryKey) return;
    let active = true;
    compareAthletes(accessToken, sport, ids)
      .then(data => { if (active) setResult({ key: queryKey, data }); })
      .catch(cause => { if (active) setFailure({ key: queryKey, message: cause instanceof Error ? cause.message : 'Could not compare these athletes.' }); });
    return () => { active = false; };
  }, [accessToken, allowed, queryKey, sport, ids]);

  function select(nextSport: SportKey, nextIds: string[]) {
    const query = new URLSearchParams({ sport: nextSport });
    if (nextIds.length) query.set('athletes', nextIds.join(','));
    router.replace(`${pathname}?${query}`, { scroll: false });
  }

  function toggle(id: string) {
    select(sport, ids.includes(id) ? ids.filter(other => other !== id) : [...ids, id]);
  }

  if (!ready) return <div className="container-page py-10 text-mute" role="status">Loading your account…</div>;
  if (!accessToken || !allowed) {
    return (
      <div className="container-page py-10">
        <div className="panel mx-auto max-w-xl p-6">
          <h1 className="text-2xl font-extrabold">Player comparison is for verified scouts, coaches and clubs</h1>
          <Link href="/scout" className={buttonClass('primary', 'md', 'mt-5')}>Go to discovery</Link>
        </div>
      </div>
    );
  }

  const candidates = entries.filter(row => row.athlete.sports.some(s => s.sport === sport));
  const others = entries.length - candidates.length;
  const loading = !!queryKey && !comparison && !error;

  return (
    <div className="container-page py-8">
      <PageHeader
        icon={Columns3}
        title="Compare players"
        description="Put 2 to 4 shortlisted athletes side by side. Numbers come from verified match game boards."
        actions={<Link href="/scout" className={buttonClass('outline', 'md')}><Bookmark className="h-4 w-4" aria-hidden="true" />Discover</Link>}
      />

      <section aria-labelledby="compare-picker" className="panel mb-6 p-5">
        <h2 id="compare-picker" className="sr-only">Choose who to compare</h2>
        <div className="flex flex-wrap items-end gap-4">
          <div>
            <label htmlFor="compare-sport" className="label">Sport</label>
            <select id="compare-sport" className="field w-48" value={sport} onChange={event => select(event.target.value as SportKey, [])}>
              {SPORT_KEYS.map(key => <option key={key} value={key}>{SPORT_CONFIG[key].label}</option>)}
            </select>
          </div>
          <p className="pb-3 text-sm text-mute" aria-live="polite">{ids.length} of {MAX_COMPARED} selected</p>
        </div>

        <fieldset className="mt-4">
          <legend className="label">From your shortlist</legend>
          {shortlistError && <p role="alert" className="text-sm text-danger">{shortlistError}</p>}
          {shortlistBusy && !shortlistError && <p role="status" className="text-sm text-mute">Loading your shortlist…</p>}
          {!shortlistBusy && candidates.length === 0 && (
            <p className="text-sm text-mute">
              No one on your shortlist plays {SPORT_CONFIG[sport].label.toLowerCase()} yet.{' '}
              <Link href="/scout" className="font-semibold text-pitch-dark underline">Find athletes to shortlist</Link>.
            </p>
          )}
          <ul className="mt-1 flex flex-wrap gap-2">
            {candidates.map(({ athlete }) => {
              const checked = ids.includes(athlete.id);
              const disabled = !checked && ids.length >= MAX_COMPARED;
              const position = athlete.sports.find(s => s.sport === sport)?.position;
              return (
                <li key={athlete.id}>
                  <label className={`flex min-h-[44px] cursor-pointer items-center gap-2 rounded-xl border px-3 text-sm ${checked ? 'border-pitch bg-pitch-soft font-semibold' : 'border-line bg-white'} ${disabled ? 'cursor-not-allowed opacity-50' : ''}`}>
                    <input type="checkbox" className="h-4 w-4 accent-pitch" checked={checked} disabled={disabled} onChange={() => toggle(athlete.id)} />
                    {fullName(athlete)}
                    {position && <span className="text-mute">· {positionLabel(sport, position)}</span>}
                  </label>
                </li>
              );
            })}
          </ul>
          {others > 0 && <p className="mt-2 text-xs text-mute">{others} shortlisted {others === 1 ? 'athlete plays' : 'athletes play'} other sports. Change the sport to compare them.</p>}
        </fieldset>
      </section>

      {ids.length < 2 && <div className="panel p-8 text-center text-mute">Select at least 2 athletes to compare.</div>}
      {error && <p role="alert" className="panel p-5 font-medium text-danger">{error}</p>}
      {loading && <p role="status" className="text-mute">Comparing…</p>}
      {comparison && <ComparisonView comparison={comparison} />}
    </div>
  );
}

function ComparisonView({ comparison }: { comparison: Comparison }) {
  const { players, sport } = comparison;
  return (
    <div className="space-y-6">
      <div className="grid gap-4" style={{ gridTemplateColumns: `repeat(auto-fit, minmax(200px, 1fr))` }}>
        {players.map((player, index) => <PlayerCard key={player.id} player={player} index={index} sport={sport} />)}
      </div>

      <p className="flex items-start gap-2 text-sm text-mute"><Info className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />{comparison.explanation}</p>

      {comparison.radar.length > 0 && (
        <section aria-labelledby="radar-title" className="panel p-5">
          <h2 id="radar-title" className="text-lg font-bold">Profile</h2>
          <p className="text-sm text-mute">Per-game averages, percentages and match rating. Each axis is scaled to the best player unless it has a fixed scale.</p>
          <RadarChart axes={comparison.radar} series={players.map((player, index) => ({ id: player.id, name: fullName(player), values: comparison.radar.map(axis => axis.values[index]) }))} />
        </section>
      )}

      {comparison.sections.map(section => (
        <section key={section.title} aria-labelledby={`section-${section.title}`} className="panel overflow-x-auto">
          <table className="w-full min-w-[480px] text-sm">
            <caption id={`section-${section.title}`} className="px-5 pt-4 text-left text-lg font-bold">{section.title}</caption>
            <thead>
              <tr className="border-b border-line text-left">
                <th scope="col" className="px-5 py-3 font-medium text-mute">Statistic</th>
                {players.map((player, index) => (
                  <th key={player.id} scope="col" className="px-3 py-3 text-right font-semibold">
                    <span className="inline-flex items-center gap-1.5"><Swatch index={index} />{player.firstName}</span>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {section.rows.map(row => <Row key={row.key} row={row} />)}
            </tbody>
          </table>
        </section>
      ))}

      {comparison.source === 'GAME_BOARDS' && (
        <section aria-labelledby="form-title" className="panel p-5">
          <h2 id="form-title" className="text-lg font-bold">Recent form</h2>
          <div className="mt-3 grid gap-4" style={{ gridTemplateColumns: `repeat(auto-fit, minmax(220px, 1fr))` }}>
            {players.map((player, index) => (
              <div key={player.id}>
                <h3 className="flex items-center gap-1.5 font-semibold"><Swatch index={index} />{fullName(player)}</h3>
                {player.recentGames.length === 0 ? (
                  <p className="mt-1 text-sm text-mute">No finished matches.</p>
                ) : (
                  <ul className="mt-2 space-y-1.5">
                    {player.recentGames.map(game => {
                      const body = (
                        <>
                          <ResultBadge result={game.result} />
                          <span className="flex-1 truncate">{game.playedAt ? dateFormat.format(new Date(game.playedAt)) + ' · ' : ''}vs {game.opponent}</span>
                          <span className="tabular-nums text-mute">{game.score}</span>
                          <span className="w-9 text-right font-semibold tabular-nums">{game.rating ?? '—'}</span>
                        </>
                      );
                      return (
                        <li key={game.eventId}>
                          {game.hasMatchCentre ? (
                            <Link href={`/matches/${game.eventId}`} className="flex min-h-[36px] items-center gap-2 rounded-lg px-2 text-sm hover:bg-pitch-soft">{body}<span className="sr-only">(open match centre)</span></Link>
                          ) : (
                            <div className="flex min-h-[36px] items-center gap-2 px-2 text-sm">{body}</div>
                          )}
                        </li>
                      );
                    })}
                  </ul>
                )}
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}

function PlayerCard({ player, index, sport }: { player: ComparedPlayer; index: number; sport: SportKey }) {
  return (
    <div className="panel p-4" style={{ borderTop: `4px solid ${SERIES[index].color}` }}>
      <Link href={`/athletes/${player.slug}`} className="font-bold hover:underline">{fullName(player)}</Link>
      <p className="text-sm text-mute">
        {[player.positionInSport && positionLabel(sport, player.positionInSport), `${player.age} yrs`, player.district].filter(Boolean).join(' · ')}
      </p>
      <dl className="mt-3 flex gap-6 text-sm">
        {player.games !== null && <div><dt className="text-mute">Matches</dt><dd className="text-lg font-bold">{player.games}</dd></div>}
        {player.averageRating !== null && <div><dt className="text-mute">Avg rating</dt><dd className="text-lg font-bold">{player.averageRating}</dd></div>}
      </dl>
    </div>
  );
}

function Row({ row }: { row: ComparisonRow }) {
  return (
    <tr className="border-b border-line/60 last:border-0">
      <th scope="row" className="px-5 py-2.5 text-left font-medium">
        {row.label}
        {row.better === 'lower' && <span className="ml-1 text-xs font-normal text-mute">(lower is better)</span>}
      </th>
      {row.values.map((value, index) => {
        const best = row.best.includes(index);
        return (
          <td key={index} className={`px-3 py-2.5 text-right tabular-nums ${best ? 'font-bold text-pitch-dark' : ''}`}>
            {best ? <span className="rounded-md bg-pitch-soft px-1.5 py-0.5">{formatValue(value, row.unit)}<span className="sr-only"> (best)</span></span> : formatValue(value, row.unit)}
          </td>
        );
      })}
    </tr>
  );
}

function ResultBadge({ result }: { result: 'WIN' | 'DRAW' | 'LOSS' }) {
  const style = result === 'WIN' ? 'bg-pitch text-white' : result === 'LOSS' ? 'bg-danger text-white' : 'bg-sun-soft text-ink';
  return <span className={`flex h-6 w-6 shrink-0 items-center justify-center rounded text-xs font-bold ${style}`} title={result.toLowerCase()}>{result[0]}<span className="sr-only">{result.toLowerCase()}</span></span>;
}

function Swatch({ index }: { index: number }) {
  return <span aria-hidden="true" className="inline-block h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: SERIES[index].color }} />;
}
