'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { CalendarClock, History, Radio, Search } from 'lucide-react';
import { getMatches, type MatchPage, type MatchSummary, type MatchTab } from '@/lib/api-matches';
import { useSession } from '@/lib/session';
import { SPORT_CONFIG } from '@/lib/sports';
import type { SportKey } from '@/lib/types';
import { buttonClass } from '@/lib/ui';
import { cn } from '@/lib/utils';
import { NoticeCard } from '@/components/layout/PageHeader';
import { MatchCard } from './MatchCard';

const TABS: { key: MatchTab; label: string; icon: typeof Radio }[] = [
  { key: 'upcoming', label: 'Upcoming', icon: CalendarClock },
  { key: 'live', label: 'Live', icon: Radio },
  { key: 'results', label: 'Results', icon: History },
];

const EMPTY: Record<MatchTab, { title: string; body: string }> = {
  upcoming: { title: 'No upcoming matches', body: 'Fixtures appear here as soon as clubs schedule public matches.' },
  live: { title: 'Nothing live right now', body: 'Matches show up here the moment registrars start the game board.' },
  results: { title: 'No results yet', body: 'Final scores and box scores appear here once a match ends.' },
};

const LIVE_REFRESH_MS = 15000;
const TZ = 'Africa/Kigali';

export interface MatchesQuery { tab: MatchTab; sport: SportKey | ''; q: string }

/** Fixtures, live scores and results across the platform, filterable by sport and team. */
export function MatchesClient({ initial }: { initial: MatchesQuery }) {
  const { accessToken, ready } = useSession();
  const [query, setQuery] = useState(initial);
  const [search, setSearch] = useState(initial.q);
  const [page, setPage] = useState(1);
  const [result, setResult] = useState<{ key: string; data: MatchPage; items: MatchSummary[] } | null>(null);
  const [error, setError] = useState('');
  const [reload, setReload] = useState(0);
  const key = `${query.tab}|${query.sport}|${query.q}`;

  // The search box waits for a pause in typing before it filters.
  useEffect(() => {
    if (search === query.q) return;
    const timer = window.setTimeout(() => { setPage(1); setQuery((current) => ({ ...current, q: search })); }, 350);
    return () => window.clearTimeout(timer);
  }, [search, query.q]);

  // Keeps the address shareable: /matches?tab=results&sport=VOLLEYBALL
  useEffect(() => {
    const params = new URLSearchParams();
    if (query.tab !== 'upcoming') params.set('tab', query.tab);
    if (query.sport) params.set('sport', query.sport);
    if (query.q) params.set('q', query.q);
    const search = params.toString();
    const next = `${window.location.pathname}${search ? `?${search}` : ''}`;
    if (next !== `${window.location.pathname}${window.location.search}`) window.history.replaceState(null, '', next);
  }, [query]);

  useEffect(() => {
    if (!accessToken) return;
    let active = true;
    getMatches(accessToken, { status: query.tab, sport: query.sport, q: query.q, page })
      .then((data) => {
        if (!active) return;
        setError('');
        setResult((previous) => ({
          key,
          data,
          items: page > 1 && previous?.key === key
            ? [...new Map([...previous.items, ...data.data].map((match) => [match.id, match])).values()]
            : data.data,
        }));
      })
      .catch((cause) => { if (active) setError(cause instanceof Error ? cause.message : 'Matches could not be loaded.'); });
    return () => { active = false; };
  }, [accessToken, query, page, key, reload]);

  // Live scores refresh on their own while the tab is open and visible.
  useEffect(() => {
    if (query.tab !== 'live' || page !== 1) return;
    const timer = window.setInterval(() => { if (!document.hidden) setReload((value) => value + 1); }, LIVE_REFRESH_MS);
    return () => window.clearInterval(timer);
  }, [query.tab, page]);

  if (!ready) return <p className="text-mute" role="status">Loading…</p>;
  if (!accessToken) {
    return (
      <NoticeCard title="Sign in to follow matches" actions={<Link href="/login" className={buttonClass('primary', 'md')}>Sign in</Link>}>
        Fixtures, live scores and results are open to every member of the platform.
      </NoticeCard>
    );
  }

  const current = result?.key === key ? result : null;
  const loading = !current && !error;
  const liveCount = result?.data.counts.live ?? 0;

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div aria-label="Show matches" role="group" className="inline-flex w-full rounded-2xl border border-line bg-white p-1 shadow-sm sm:w-auto">
          {TABS.map(({ key: tab, label, icon: Icon }) => {
            const selected = query.tab === tab;
            return (
              <button
                key={tab}
                type="button"
                aria-pressed={selected}
                onClick={() => { setPage(1); setQuery((value) => ({ ...value, tab })); }}
                className={cn('inline-flex min-h-[44px] flex-1 items-center justify-center gap-2 rounded-xl px-4 text-sm font-semibold transition-colors sm:flex-none',
                  selected ? 'bg-pitch text-white shadow-sm' : 'text-mute hover:bg-pitch-soft hover:text-ink')}
              >
                <Icon className="size-4" aria-hidden="true" />{label}
                {tab === 'live' && liveCount > 0 && (
                  <span className={cn('rounded-full px-1.5 text-[11px] font-bold tabular-nums', selected ? 'bg-white/20' : 'bg-red-500 text-white')}>{liveCount}</span>
                )}
              </button>
            );
          })}
        </div>

        <div className="flex flex-col gap-2 sm:flex-row">
          <label className="relative block sm:w-64">
            <span className="sr-only">Search by team or match</span>
            <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-mute" aria-hidden="true" />
            <input type="search" value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search teams or matches" maxLength={80} className="field pl-9" />
          </label>
          <label className="block sm:w-44">
            <span className="sr-only">Sport</span>
            <select value={query.sport} onChange={(event) => { setPage(1); setQuery((value) => ({ ...value, sport: event.target.value as SportKey | '' })); }} className="field">
              <option value="">All sports</option>
              {(Object.keys(SPORT_CONFIG) as SportKey[]).map((sport) => <option key={sport} value={sport}>{SPORT_CONFIG[sport].label}</option>)}
            </select>
          </label>
        </div>
      </div>

      <div aria-busy={loading}>
        {error && (
          <div role="alert" className="panel p-6 text-center">
            <p className="font-semibold text-danger">{error}</p>
            <button type="button" onClick={() => { setError(''); setReload((value) => value + 1); }} className={buttonClass('primary', 'md', 'mt-4')}>Try again</button>
          </div>
        )}

        {loading && (
          <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3" role="status" aria-label="Loading matches">
            {Array.from({ length: 6 }, (_, index) => <div key={index} className="h-64 animate-pulse rounded-2xl bg-line/60" />)}
          </div>
        )}

        {current && current.items.length === 0 && (
          <div className="panel p-8 text-center">
            <p className="font-semibold">{query.q || query.sport ? 'No matches match your filters' : EMPTY[query.tab].title}</p>
            <p className="mt-1 text-sm text-mute">{query.q || query.sport ? 'Try another sport or search term.' : EMPTY[query.tab].body}</p>
            {(query.q || query.sport) && (
              <button type="button" onClick={() => { setSearch(''); setPage(1); setQuery((value) => ({ ...value, sport: '', q: '' })); }} className={buttonClass('outline', 'md', 'mt-4')}>Clear filters</button>
            )}
          </div>
        )}

        {current && current.items.length > 0 && (
          query.tab === 'upcoming'
            ? <DayGroups matches={current.items} />
            : <MatchGrid matches={current.items} />
        )}

        {current && current.data.meta.current_page < current.data.meta.last_page && (
          <div className="mt-6 text-center">
            <button type="button" onClick={() => setPage(current.data.meta.current_page + 1)} disabled={page > current.data.meta.current_page} className={buttonClass('outline', 'md')}>
              {page > current.data.meta.current_page ? 'Loading…' : 'Show more matches'}
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

function MatchGrid({ matches }: { matches: MatchSummary[] }) {
  return <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">{matches.map((match) => <MatchCard key={match.id} match={match} />)}</div>;
}

/** Upcoming fixtures under "Today", "Tomorrow" and date headings, in Kigali time. */
function DayGroups({ matches }: { matches: MatchSummary[] }) {
  const groups = new Map<string, MatchSummary[]>();
  for (const match of matches) {
    const day = dayKey(new Date(match.startsAt));
    groups.set(day, [...(groups.get(day) ?? []), match]);
  }

  return (
    <div className="space-y-8">
      {[...groups.entries()].map(([day, dayMatches]) => (
        <section key={day} aria-label={dayHeading(day)}>
          <h2 className="mb-3 text-sm font-bold uppercase tracking-wider text-mute">{dayHeading(day)}</h2>
          <MatchGrid matches={dayMatches} />
        </section>
      ))}
    </div>
  );
}

const dayKey = (date: Date) => new Intl.DateTimeFormat('en-CA', { timeZone: TZ, year: 'numeric', month: '2-digit', day: '2-digit' }).format(date);

function dayHeading(day: string): string {
  const today = dayKey(new Date());
  const tomorrow = dayKey(new Date(Date.now() + 86_400_000));
  if (day === today) return 'Today';
  if (day === tomorrow) return 'Tomorrow';
  return new Intl.DateTimeFormat('en-GB', { timeZone: TZ, weekday: 'long', day: 'numeric', month: 'long' }).format(new Date(`${day}T12:00:00+02:00`));
}
