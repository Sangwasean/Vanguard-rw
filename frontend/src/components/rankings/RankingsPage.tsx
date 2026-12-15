'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { BadgeCheck, ChevronDown, ChevronLeft, ChevronRight, Info, LogIn, RotateCcw, Search, ShieldCheck, Trophy, X } from 'lucide-react';
import {
  AGE_GROUPS,
  categoryLabel,
  formatRating,
  getRankings,
  getStatMetrics,
  type AgeGroup,
  type RankingTable,
  type StatMetricsReference,
} from '@/lib/api-rankings';
import { GAME_BOARD_SPORTS } from '@/lib/api-events';
import { GEO } from '@/lib/geo';
import { apiRole, canViewTalent, useSession } from '@/lib/session';
import { SPORT_CONFIG, SPORT_KEYS } from '@/lib/sports';
import type { SportKey } from '@/lib/types';
import { buttonClass } from '@/lib/ui';
import { cn, fullName } from '@/lib/utils';
import { NoticeCard, PageHeader } from '@/components/layout/PageHeader';
import { SelectField } from '@/components/ui/SelectField';
import { Avatar } from '@/components/ui/Avatar';
import { VerifiedBadge } from '@/components/ui/VerifiedBadge';

const ALL = 'ALL';
const PER_PAGE_OPTIONS = [10, 25, 50] as const;
const DISTRICTS = GEO.flatMap((province) => province.districts.map((district) => district.name)).sort();
const MEDAL: Record<number, string> = {
  1: 'bg-sun text-ink ring-sun',
  2: 'bg-slate-200 text-ink ring-slate-300',
  3: 'bg-amber-200 text-ink ring-amber-300',
};

interface State {
  sport: SportKey;
  season: string;
  district: string;
  ageGroup: AgeGroup | '';
  gender: 'MALE' | 'FEMALE' | '';
  q: string;
  club: string;
  verified: boolean;
  page: number;
  perPage: number;
}

function stateFromParams(params: URLSearchParams): State {
  const sport = params.get('sport') as SportKey | null;
  const age = params.get('age') as AgeGroup | null;
  const cat = params.get('cat');
  const perPage = Number(params.get('per'));
  return {
    sport: sport && SPORT_KEYS.includes(sport) ? sport : 'SOCCER',
    season: params.get('season') ?? '',
    district: params.get('district') ?? '',
    ageGroup: age && (AGE_GROUPS as readonly string[]).includes(age) ? age : '',
    gender: cat === 'MALE' || cat === 'FEMALE' ? cat : '',
    q: params.get('q') ?? '',
    club: params.get('club') ?? '',
    verified: params.get('verified') === '1',
    page: Math.max(1, Number(params.get('page')) || 1),
    perPage: (PER_PAGE_OPTIONS as readonly number[]).includes(perPage) ? perPage : 10,
  };
}

function paramsFromState(state: State): string {
  const params = new URLSearchParams({ sport: state.sport });
  if (state.season) params.set('season', state.season);
  if (state.district) params.set('district', state.district);
  if (state.ageGroup) params.set('age', state.ageGroup);
  if (state.gender) params.set('cat', state.gender);
  if (state.q.trim()) params.set('q', state.q.trim());
  if (state.club) params.set('club', state.club);
  if (state.verified) params.set('verified', '1');
  if (state.page > 1) params.set('page', String(state.page));
  if (state.perPage !== 10) params.set('per', String(state.perPage));
  return params.toString();
}

/** Page numbers to show, with gaps: 1 … 4 5 6 … 12. */
function pageList(page: number, last: number): (number | 'gap')[] {
  const pages = new Set([1, last, page - 1, page, page + 1].filter((p) => p >= 1 && p <= last));
  const sorted = [...pages].sort((a, b) => a - b);
  return sorted.flatMap((p, index) => (index > 0 && p - sorted[index - 1] > 1 ? ['gap' as const, p] : [p]));
}

/**
 * National rankings, one age group and category at a time. Ranks come from the whole table; search, club and
 * "verified only" narrow the rows without changing anyone's rank. Filters live in the URL so a view can be shared.
 */
export function RankingsPage() {
  const params = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();
  const { apiUser, accessToken, ready } = useSession();

  const [state, setState] = useState<State>(() => stateFromParams(new URLSearchParams(params.toString())));
  const [searchInput, setSearchInput] = useState(state.q);
  const [reference, setReference] = useState<StatMetricsReference | null>(null);
  const [table, setTable] = useState<RankingTable | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [retry, setRetry] = useState(0);

  const canOpenProfiles = canViewTalent(apiUser);
  // Every signed-in account can see rankings, except scouts an admin has not approved yet.
  const unapprovedScout = apiRole(apiUser) === 'SCOUT' && !canOpenProfiles;
  const allowed = Boolean(apiUser) && !unapprovedScout;
  const season = state.season || reference?.currentSeason || '';

  const update = (patch: Partial<State>, keepPage = false) => setState((current) => ({ ...current, ...patch, page: keepPage ? (patch.page ?? current.page) : 1 }));

  useEffect(() => {
    getStatMetrics().then(setReference).catch(() => setError('Could not load the ranking rules.'));
  }, []);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      if (searchInput !== state.q) update({ q: searchInput });
    }, 300);
    return () => window.clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchInput]);

  useEffect(() => {
    const query = paramsFromState(state);
    if (query !== params.toString()) router.replace(`${pathname}?${query}`, { scroll: false });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state]);

  // Each new rankings request shows the loading state and clears the previous error while it runs.
  const requestKey = accessToken && allowed && season ? JSON.stringify([accessToken, state, season, retry]) : null;
  const [lastRequestKey, setLastRequestKey] = useState<string | null>(null);
  if (requestKey !== null && requestKey !== lastRequestKey) {
    setLastRequestKey(requestKey);
    setLoading(true);
    setError('');
  }

  useEffect(() => {
    if (!accessToken || !allowed || !season) return;
    let active = true;
    getRankings(accessToken, { ...state, season })
      .then((result) => { if (active) setTable(result); })
      .catch((cause) => { if (active) setError(cause instanceof Error ? cause.message : 'Could not load rankings.'); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [accessToken, allowed, state, season, retry]);

  const definition = reference?.sports[state.sport];
  const metrics = definition?.metrics ?? [];
  const seasons = reference ? Array.from({ length: 4 }, (_, index) => String(Number(reference.currentSeason) - index)) : [];
  const meta = table?.meta;
  const narrowed = Boolean(state.q.trim() || state.club || state.verified);
  const activeChips = useMemo(() => [
    state.district ? { key: 'district', label: `District: ${state.district}`, clear: () => update({ district: '', ageGroup: '', gender: '', club: '' }) } : null,
    state.q.trim() ? { key: 'q', label: `Name: “${state.q.trim()}”`, clear: () => { setSearchInput(''); update({ q: '' }); } } : null,
    state.club ? { key: 'club', label: `Club: ${table?.clubs.find((c) => c.slug === state.club)?.name ?? state.club}`, clear: () => update({ club: '' }) } : null,
    state.verified ? { key: 'verified', label: 'ID-verified only', clear: () => update({ verified: false }) } : null,
  ].filter((chip): chip is { key: string; label: string; clear: () => void } => chip !== null), [state, table?.clubs]);

  if (!ready) return <div className="container-page py-10 text-mute" role="status">Loading…</div>;

  if (!apiUser) {
    return (
      <div className="container-page py-10">
        <NoticeCard icon={LogIn} title="Sign in to see rankings" actions={<Link href="/login" className={buttonClass('primary', 'md')}>Sign in</Link>}>
          Sign in with any Vanguard account type to view athlete rankings.
        </NoticeCard>
      </div>
    );
  }

  if (unapprovedScout) {
    return (
      <div className="container-page py-10">
        <NoticeCard icon={ShieldCheck} title="Get verified to see rankings" actions={<Link href="/scout/apply" className={buttonClass('primary', 'md')}>Scout verification</Link>}>
          Once a Vanguard admin approves your application you can see rankings and athlete portfolios.
        </NoticeCard>
      </div>
    );
  }

  const firstRow = meta && meta.total > 0 ? (meta.page - 1) * meta.perPage + 1 : 0;
  const lastRow = meta ? Math.min(meta.page * meta.perPage, meta.total) : 0;
  const tableTitle = meta?.ageGroup && meta.gender ? `${categoryLabel(meta.ageGroup, meta.gender)} · ${SPORT_CONFIG[state.sport].label}` : SPORT_CONFIG[state.sport].label;

  return (
    <div className="container-page py-8">
      <PageHeader
        icon={Trophy}
        title="Rankings"
        description="Athletes are ranked only against others in the same sport, age group and category, using statistics from completed match game boards for soccer, basketball, volleyball, handball and netball."
      />

      {/* Filters */}
      <section aria-label="Ranking filters" className="card p-4 sm:p-5">
        <div className="grid gap-3 sm:grid-cols-3">
          <SelectField id="rk-sport" label="Sport" value={state.sport} onValueChange={(value) => update({ sport: value as SportKey, ageGroup: '', gender: '', club: '' })} options={SPORT_KEYS.map((key) => ({ value: key, label: SPORT_CONFIG[key].label }))} />
          <SelectField id="rk-season" label="Season" value={season} onValueChange={(value) => update({ season: value, ageGroup: '', gender: '', club: '' })} options={seasons.map((year) => ({ value: year, label: year }))} />
          <SelectField id="rk-district" label="District" value={state.district || ALL} onValueChange={(value) => update({ district: value === ALL ? '' : value, ageGroup: '', gender: '', club: '' })} options={[{ value: ALL, label: 'All of Rwanda' }, ...DISTRICTS.map((name) => ({ value: name, label: name }))]} />
        </div>
        <div className="mt-3 grid gap-3 sm:grid-cols-[1.4fr_1fr_auto] sm:items-end">
          <div>
            <label htmlFor="rk-q" className="label">Search by name</label>
            <div className="relative">
              <Search className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-mute" aria-hidden="true" />
              <input id="rk-q" type="search" className="field pl-10" placeholder="Athlete name" value={searchInput} onChange={(event) => setSearchInput(event.target.value)} />
            </div>
          </div>
          <SelectField
            id="rk-club"
            label="Club"
            value={state.club || ALL}
            onValueChange={(value) => update({ club: value === ALL ? '' : value })}
            disabled={!table || table.clubs.length === 0}
            options={[{ value: ALL, label: 'All clubs' }, ...(table?.clubs ?? []).map((club) => ({ value: club.slug, label: club.name }))]}
          />
          <label className="flex min-h-11 cursor-pointer items-center gap-2.5 rounded-xl border border-line bg-white px-3.5 text-sm font-medium shadow-sm">
            <input type="checkbox" className="size-4 accent-[#1D6B45]" checked={state.verified} onChange={(event) => update({ verified: event.target.checked })} />
            <BadgeCheck className="size-4 text-[#8a6500]" aria-hidden="true" />
            ID-verified only
          </label>
        </div>

        {activeChips.length > 0 && (
          <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-line/70 pt-4">
            {activeChips.map((chip) => (
              <button key={chip.key} type="button" onClick={chip.clear} className="inline-flex min-h-8 items-center gap-1.5 rounded-full bg-pitch-soft px-3 text-xs font-semibold text-pitch-dark hover:bg-pitch-soft/70" aria-label={`Remove filter ${chip.label}`}>
                {chip.label}
                <X className="size-3.5" aria-hidden="true" />
              </button>
            ))}
            <button
              type="button"
              onClick={() => { setSearchInput(''); update({ district: '', q: '', club: '', verified: false, ageGroup: '', gender: '' }); }}
              className="inline-flex min-h-8 items-center gap-1 text-xs font-semibold text-lake hover:underline"
            >
              <RotateCcw className="size-3.5" aria-hidden="true" />
              Clear all
            </button>
          </div>
        )}
      </section>

      {definition && (
        <details className="group mt-4 rounded-2xl border border-line/70 bg-white p-4 text-sm shadow-card">
          <summary className="flex cursor-pointer list-none items-center gap-2 font-semibold">
            <Info className="size-4 text-pitch" aria-hidden="true" />
            How {SPORT_CONFIG[state.sport].label.toLowerCase()} rankings work
            <ChevronDown className="ml-auto size-4 transition-transform group-open:rotate-180" aria-hidden="true" />
          </summary>
          <p className="mt-2 text-mute">{definition.explanation}</p>
          <p className="mt-1 text-mute">
            Each age group and category has its own table, so athletes are never compared across ages. Only statistics recorded
            by a club registrar count, and only for published profiles. Equal ratings share a rank. Searching or filtering by club
            hides rows but never changes a rank.
          </p>
        </details>
      )}

      {/* Tables available */}
      {table && table.groups.length > 0 && (
        <nav aria-label="Age groups and categories" className="mt-6 -mx-4 overflow-x-auto px-4">
          <ul className="flex w-max gap-2 pb-1">
            {table.groups.map((group) => {
              const active = meta?.ageGroup === group.ageGroup && meta?.gender === group.gender;
              return (
                <li key={`${group.ageGroup}-${group.gender}`}>
                  <button
                    type="button"
                    aria-pressed={active}
                    onClick={() => update({ ageGroup: group.ageGroup, gender: group.gender, club: '' })}
                    className={cn(
                      'inline-flex min-h-10 items-center gap-2 rounded-full px-4 text-sm font-semibold ring-1 transition-colors',
                      active ? 'bg-ink text-white ring-ink' : 'bg-white text-ink ring-line hover:bg-pitch-soft hover:ring-pitch/30',
                    )}
                  >
                    {categoryLabel(group.ageGroup, group.gender)}
                    <span className={cn('rounded-full px-1.5 text-xs', active ? 'bg-white/20' : 'bg-chalk text-mute')}>{group.total}</span>
                  </button>
                </li>
              );
            })}
          </ul>
        </nav>
      )}

      {/* The table */}
      <section aria-labelledby="ranking-title" aria-busy={loading} className="mt-4">
        {error ? (
          <div role="alert" className="panel p-6 text-center">
            <p className="font-semibold text-danger">{error}</p>
            <button type="button" onClick={() => setRetry((count) => count + 1)} className={buttonClass('primary', 'md', 'mt-4')}>Try again</button>
          </div>
        ) : table && table.groups.length === 0 ? (
          <div className="panel p-8 text-center">
            <Trophy className="mx-auto size-8 text-line" aria-hidden="true" />
            <p className="mt-2 font-semibold">No ranked {SPORT_CONFIG[state.sport].label.toLowerCase()} athletes{state.district ? ` in ${state.district}` : ''} for {season} yet.</p>
            <p className="mt-1 text-sm text-mute">
              {GAME_BOARD_SPORTS.includes(state.sport)
                ? `${SPORT_CONFIG[state.sport].label} players qualify after appearing in ${definition?.minSample ?? 1} finalized ${definition?.minSample === 1 ? 'match' : 'matches'} in this season. Their game-board stats are added when a registrar ends each match.`
                : 'Athletes appear once enough statistics have been recorded for this season.'}
            </p>
          </div>
        ) : (
          <div className="card overflow-hidden">
            <header className="flex flex-col gap-2 border-b border-line/70 px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <h2 id="ranking-title" className="flex items-center gap-2 text-lg font-extrabold">
                  <Trophy className="size-5 text-pitch" aria-hidden="true" />
                  {tableTitle}
                </h2>
                <p className="mt-0.5 text-sm text-mute" aria-live="polite">
                  {!meta
                    ? 'Loading rankings…'
                    : meta.total === 0
                      ? 'No athletes match these filters'
                      : `Showing ${firstRow}–${lastRow} of ${meta.total}${narrowed ? ` (filtered from ${meta.groupTotal})` : ''} · ${meta.ratingLabel}${meta.scope === 'district' ? ` · ranks within ${meta.district}` : ''}`}
                </p>
              </div>
              <label className="flex items-center gap-2 text-sm text-mute">
                Rows per page
                <select
                  className="field min-h-9 w-auto py-1 pr-8"
                  value={state.perPage}
                  onChange={(event) => update({ perPage: Number(event.target.value) })}
                >
                  {PER_PAGE_OPTIONS.map((count) => <option key={count} value={count}>{count}</option>)}
                </select>
              </label>
            </header>

            {/* Phones: a compact list so rank, rating and key numbers are visible without scrolling sideways. */}
            <ol className={cn('divide-y divide-line/60 md:hidden', loading && table && 'opacity-60')}>
              {table?.data.length === 0 && (
                <li className="px-5 py-8 text-center">
                  <p className="font-semibold">No athletes match these filters.</p>
                  <button type="button" onClick={() => { setSearchInput(''); update({ q: '', club: '', verified: false }); }} className="mt-2 text-sm font-semibold text-lake hover:underline">
                    Clear search and filters
                  </button>
                </li>
              )}
              {table?.data.map((row) => {
                const content = (
                  <>
                    <span aria-label={`Rank ${row.rank}`} className={cn('flex size-9 shrink-0 items-center justify-center rounded-lg font-display text-base font-extrabold ring-1', MEDAL[row.rank] ?? 'bg-chalk text-ink ring-line')}>
                      {row.rank}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="flex items-center gap-1.5">
                        <span className="truncate font-bold">{fullName(row.athlete)}</span>
                        {row.athlete.verified && <BadgeCheck className="size-4 shrink-0 text-[#8a6500]" aria-label="ID verified" />}
                      </span>
                      <span className="block truncate text-xs text-mute">
                        Age {row.athlete.age} · {row.athlete.district}{row.organization ? ` · ${row.organization.name}` : ''}
                      </span>
                      <span className="mt-1 block text-xs text-ink/80">
                        {metrics.filter((metric) => row.metrics[metric.key] !== undefined).slice(0, 3).map((metric) => `${metric.label}: ${row.metrics[metric.key]}`).join(' · ')}
                      </span>
                    </span>
                    <span className="shrink-0 rounded-lg bg-pitch-soft px-2 py-1 font-display text-sm font-extrabold tabular-nums text-pitch-dark">
                      {formatRating(row.rating, definition)}
                    </span>
                  </>
                );
                const className = cn('flex items-start gap-3 px-4 py-3', row.rank <= 3 && 'bg-sun-soft/20');

                return (
                  <li key={row.athlete.id}>
                    {canOpenProfiles
                      ? <Link href={`/athletes/${row.athlete.slug}`} className={className}>{content}</Link>
                      : <div className={className}>{content}</div>}
                  </li>
                );
              })}
            </ol>

            <div className={cn('hidden overflow-x-auto transition-opacity md:block', loading && table && 'opacity-60')}>
              <table className="w-full min-w-[760px] border-collapse text-left text-sm">
                <caption className="sr-only">{tableTitle} rankings, {season} season</caption>
                <thead className="bg-chalk/60">
                  <tr className="border-b border-line/70 text-xs font-semibold uppercase tracking-wide text-mute">
                    <th scope="col" className="w-16 px-5 py-3">Rank</th>
                    <th scope="col" className="px-3 py-3">Athlete</th>
                    <th scope="col" className="px-3 py-3 text-center">Age</th>
                    <th scope="col" className="px-3 py-3">District</th>
                    <th scope="col" className="px-3 py-3">Club</th>
                    {metrics.map((metric) => (
                      <th key={metric.key} scope="col" className="px-3 py-3 text-right">{metric.label}</th>
                    ))}
                    <th scope="col" className="px-5 py-3 text-right">{definition?.higherIsBetter === false ? 'Best time' : 'Rating'}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line/60">
                  {!table && loading && Array.from({ length: 5 }, (_, index) => (
                    <tr key={index} aria-hidden="true">
                      <td colSpan={6 + metrics.length} className="px-5 py-4">
                        <div className="h-5 animate-pulse rounded bg-line/60" />
                      </td>
                    </tr>
                  ))}
                  {table && table.data.length === 0 && (
                    <tr>
                      <td colSpan={6 + metrics.length} className="px-5 py-10 text-center">
                        <p className="font-semibold">No athletes match these filters.</p>
                        <button
                          type="button"
                          onClick={() => { setSearchInput(''); update({ q: '', club: '', verified: false }); }}
                          className="mt-2 text-sm font-semibold text-lake hover:underline"
                        >
                          Clear search and filters
                        </button>
                      </td>
                    </tr>
                  )}
                  {table?.data.map((row) => (
                    <tr key={row.athlete.id} className={cn('transition-colors hover:bg-pitch-soft/40', row.rank <= 3 && 'bg-sun-soft/20')}>
                      <td className="px-5 py-3">
                        <span aria-label={`Rank ${row.rank}`} className={cn('flex size-9 items-center justify-center rounded-lg font-display text-base font-extrabold ring-1', MEDAL[row.rank] ?? 'bg-chalk text-ink ring-line')}>
                          {row.rank}
                        </span>
                      </td>
                      <th scope="row" className="px-3 py-3 font-normal">
                        {canOpenProfiles ? <Link href={`/athletes/${row.athlete.slug}`} className="group flex items-center gap-3">
                          <Avatar name={fullName(row.athlete)} size="sm" />
                          <span className="flex min-w-0 items-center gap-2">
                            <span className="truncate font-bold group-hover:underline">{fullName(row.athlete)}</span>
                            {row.athlete.verified && <VerifiedBadge compact />}
                          </span>
                        </Link> : <div className="flex items-center gap-3">
                          <Avatar name={fullName(row.athlete)} size="sm" />
                          <span className="flex min-w-0 items-center gap-2">
                            <span className="truncate font-bold">{fullName(row.athlete)}</span>
                            {row.athlete.verified && <VerifiedBadge compact />}
                          </span>
                        </div>}
                      </th>
                      <td className="px-3 py-3 text-center tabular-nums">{row.athlete.age}</td>
                      <td className="px-3 py-3">{row.athlete.district}</td>
                      <td className="px-3 py-3 text-mute">{row.organization?.name ?? '–'}</td>
                      {metrics.map((metric) => (
                        <td key={metric.key} className="px-3 py-3 text-right font-semibold tabular-nums">{row.metrics[metric.key] ?? '–'}</td>
                      ))}
                      <td className="px-5 py-3 text-right">
                        <span className="inline-flex min-w-16 justify-center rounded-lg bg-pitch-soft px-2.5 py-1 font-display font-extrabold tabular-nums text-pitch-dark">
                          {formatRating(row.rating, definition)}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {meta && meta.lastPage > 1 && (
              <nav aria-label="Pages" className="flex flex-col items-center justify-between gap-3 border-t border-line/70 px-5 py-3 sm:flex-row">
                <p className="text-sm text-mute">Page {meta.page} of {meta.lastPage}</p>
                <ul className="flex items-center gap-1">
                  <li>
                    <button type="button" disabled={meta.page <= 1} onClick={() => update({ page: meta.page - 1 }, true)} className="flex size-10 items-center justify-center rounded-xl ring-1 ring-line hover:bg-chalk disabled:opacity-40" aria-label="Previous page">
                      <ChevronLeft className="size-4" aria-hidden="true" />
                    </button>
                  </li>
                  {pageList(meta.page, meta.lastPage).map((item, index) => (
                    <li key={item === 'gap' ? `gap-${index}` : item}>
                      {item === 'gap' ? (
                        <span className="px-1 text-mute" aria-hidden="true">…</span>
                      ) : (
                        <button
                          type="button"
                          aria-current={item === meta.page ? 'page' : undefined}
                          onClick={() => update({ page: item }, true)}
                          className={cn('flex size-10 items-center justify-center rounded-xl text-sm font-semibold ring-1', item === meta.page ? 'bg-ink text-white ring-ink' : 'ring-line hover:bg-chalk')}
                        >
                          {item}
                        </button>
                      )}
                    </li>
                  ))}
                  <li>
                    <button type="button" disabled={meta.page >= meta.lastPage} onClick={() => update({ page: meta.page + 1 }, true)} className="flex size-10 items-center justify-center rounded-xl ring-1 ring-line hover:bg-chalk disabled:opacity-40" aria-label="Next page">
                      <ChevronRight className="size-4" aria-hidden="true" />
                    </button>
                  </li>
                </ul>
              </nav>
            )}
          </div>
        )}
      </section>

      <p className="mt-6 flex items-center gap-1.5 text-xs text-mute">
        <BadgeCheck className="size-4 text-pitch" aria-hidden="true" />
        Athletes under 18 show only the first letter of their last name, and name search matches only their first name. Contact goes through a request the family approves.
      </p>
    </div>
  );
}
