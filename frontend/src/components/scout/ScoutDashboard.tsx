'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { Bookmark, ClipboardList, Columns3, KanbanSquare, LayoutGrid, Lightbulb, List, Search, SlidersHorizontal } from 'lucide-react';
import type { Athlete, SportKey } from '@/lib/types';
import { SPORT_KEYS } from '@/lib/sports';
import { activeFilterCount, emptyFilters, type Filters } from '@/lib/discover';
import { useShortlist } from '@/lib/use-shortlist';
import { discoverAthletes } from '@/lib/api';
import { apiRole, canSearchAthletes, canViewTalent, ROLE_LABEL, useSession } from '@/lib/session';
import { buttonClass } from '@/lib/ui';
import { cn } from '@/lib/utils';
import { FilterBar } from './FilterBar';
import { AthleteCard } from './AthleteCard';
import { ShortlistDrawer } from './ShortlistDrawer';
import { SavedSearches } from './SavedSearches';
import { PageHeader } from '@/components/layout/PageHeader';

type Mode = 'loading' | 'live' | 'scout-unapproved' | 'not-permitted' | 'signed-out';

interface LiveResults {
  athletes: Athlete[];
  total: number;
  page: number;
  lastPage: number;
}

const SEARCH_DELAY_MS = 300;

/**
 * Talent search for approved scouts, clubs and admins. Everyone else is told how to get access.
 */
export function ScoutDashboard() {
  const params = useSearchParams();
  const { apiUser, accessToken, ready } = useSession();
  const initialSport = params.get('sport') as SportKey | null;
  const role = apiRole(apiUser);

  const mode: Mode = !ready
    ? 'loading'
    : !apiUser || !accessToken
      ? 'signed-out'
      : canSearchAthletes(apiUser)
        ? 'live'
        : role === 'SCOUT'
          ? 'scout-unapproved'
          : 'not-permitted';

  const [filters, setFilters] = useState<Filters>({
    ...emptyFilters,
    sport: initialSport && SPORT_KEYS.includes(initialSport) ? initialSport : '',
    query: params.get('q') ?? '',
  });
  const [view, setView] = useState<'grid' | 'list'>('grid');
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [drawer, setDrawer] = useState(params.get('shortlist') === '1');
  const { entries, change, error: listError, busy } = useShortlist(mode === 'live' ? accessToken : null);
  const shortlist = new Set(entries.map(row => row.athlete.id));
  const notes = Object.fromEntries(entries.map(row => [row.athlete.id, row.note]));
  const [live, setLive] = useState<LiveResults | null>(null);
  const [page, setPage] = useState(1);
  const [searching, setSearching] = useState(false);
  const [searchError, setSearchError] = useState('');
  const [retry, setRetry] = useState(0);

  /** Changing a filter starts a fresh search from the first page. */
  const updateFilters = (next: Filters) => {
    setFilters(next);
    setPage(1);
  };

  /** A new search from the top bar (?q=) replaces the name filter, even when this page is already open. */
  const searchedFor = params.get('q');
  const [lastSearchedFor, setLastSearchedFor] = useState(searchedFor);
  if (lastSearchedFor !== searchedFor) {
    setLastSearchedFor(searchedFor);
    if (searchedFor !== null) {
      setFilters((current) => (current.query === searchedFor ? current : { ...current, query: searchedFor }));
      setPage(1);
    }
  }

  /** Each new search shows the searching state and clears the previous error while it runs. */
  const [lastSearch, setLastSearch] = useState<{ mode: typeof mode; accessToken: string | null; filters: Filters; page: number; retry: number } | null>(null);
  if (!lastSearch || lastSearch.mode !== mode || lastSearch.accessToken !== accessToken || lastSearch.filters !== filters
    || lastSearch.page !== page || lastSearch.retry !== retry) {
    setLastSearch({ mode, accessToken, filters, page, retry });
    if (mode === 'live' && accessToken) {
      setSearching(true);
      setSearchError('');
    }
  }

  useEffect(() => {
    if (mode !== 'live' || !accessToken) return;
    let active = true;
    const timer = window.setTimeout(() => {
      discoverAthletes(accessToken, filters, page)
        .then((response) => {
          if (!active) return;
          setLive((previous) => ({
            athletes: page > 1 && previous ? [...previous.athletes, ...response.data] : response.data,
            total: response.meta.total,
            page: response.meta.current_page,
            lastPage: response.meta.last_page,
          }));
        })
        .catch((cause) => {
          if (active) setSearchError(cause instanceof Error ? cause.message : 'Search failed. Try again.');
        })
        .finally(() => {
          if (active) setSearching(false);
        });
    }, page > 1 ? 0 : SEARCH_DELAY_MS);
    return () => {
      active = false;
      window.clearTimeout(timer);
    };
  }, [mode, accessToken, filters, page, retry]);

  const results = live?.athletes ?? [];
  const total = live?.total ?? 0;
  const count = activeFilterCount(filters);

  if (mode === 'loading') {
    return <div className="container-page py-10 text-mute" role="status">Loading your account…</div>;
  }

  if (mode === 'signed-out') {
    return (
      <div className="container-page py-10">
        <div className="panel mx-auto max-w-xl p-6">
          <h1 className="text-2xl font-extrabold">Sign in to discover athletes</h1>
          <p className="mt-2 text-sm text-mute">
            Athlete portfolios are shown only to verified scouts, coaches and clubs, to protect young players.
          </p>
          <div className="mt-5 flex flex-wrap gap-3">
            <Link href="/login" className={buttonClass('primary', 'md')}>Sign in</Link>
            <Link href="/register" className={buttonClass('outline', 'md')}>Create an account</Link>
          </div>
        </div>
      </div>
    );
  }

  if (mode === 'scout-unapproved') {
    const status = apiUser?.scout_status ?? null;
    return (
      <div className="container-page py-10">
        <div className="panel mx-auto max-w-xl p-6">
          <h1 className="text-2xl font-extrabold">
            {status === 'pending' ? 'Your scout application is being reviewed' : 'Get verified to discover athletes'}
          </h1>
          <p className="mt-2 text-sm text-mute">
            {status === 'pending'
              ? 'A Vanguard administrator checks every scout and coach before they can see athlete portfolios. We will let you know once your application is approved.'
              : status === 'rejected'
                ? 'Your last application was not approved. Review the reason, update your details and apply again.'
                : 'To protect young athletes, every scout and coach is checked by a Vanguard administrator before they can search portfolios. Tell us about your club or organisation to apply.'}
          </p>
          <div className="mt-5 flex flex-wrap gap-3">
            <Link href="/scout/apply" className={buttonClass('primary', 'md')}>
              {status === 'pending' ? 'View application' : status === 'rejected' ? 'Update application' : 'Apply for verification'}
            </Link>
            <Link href="/dashboard" className={buttonClass('outline', 'md')}>Back to dashboard</Link>
          </div>
        </div>
      </div>
    );
  }

  if (mode === 'not-permitted') {
    return (
      <div className="container-page py-10">
        <div className="panel mx-auto max-w-xl p-6">
          <h1 className="text-2xl font-extrabold">Discovery is for scouts, coaches and clubs</h1>
          <p className="mt-2 text-sm text-mute">
            {role === 'COACH'
              ? 'Your coach account is ready. Ask your club’s admin to add you to its staff on Vanguard, then you can search athletes and follow your squad.'
              : role
              ? `Your account is set up as ${ROLE_LABEL[role].toLowerCase()}. Athlete search protects young players, so only scout, coach and club accounts can use it.`
              : 'Finish setting up your account and choose “Create scout profile” to apply for scout access.'}
          </p>
          <div className="mt-5 flex flex-wrap gap-3">
            {!role && <Link href="/onboarding" className={buttonClass('primary', 'md')}>Finish setup</Link>}
            <Link href="/dashboard" className={buttonClass(role ? 'primary' : 'outline', 'md')}>Back to dashboard</Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="container-page py-8">
      <PageHeader
        icon={Search}
        title="Discover talent"
        description="Filter by sport, position, age and place. Families approve every contact request."
        actions={
          <div className="flex flex-wrap gap-2">
            <button type="button" onClick={() => setDrawer(true)} className={buttonClass('outline', 'md')}>
              <Bookmark className="h-4 w-4" aria-hidden="true" />
              Shortlist ({shortlist.size})
            </button>
            <Link href="/scout/pipeline" className={buttonClass('outline', 'md')}>
              <KanbanSquare className="h-4 w-4" aria-hidden="true" />
              Pipeline
            </Link>
            <Link href="/scout/reports" className={buttonClass('outline', 'md')}>
              <ClipboardList className="h-4 w-4" aria-hidden="true" />
              Reports
            </Link>
            <Link href="/scout/videos" className={buttonClass('outline', 'md')}>Video scouting</Link>
            <Link href="/scout/compare" className={buttonClass('outline', 'md')}>
              <Columns3 className="h-4 w-4" aria-hidden="true" />
              Compare
            </Link>
            {canViewTalent(apiUser) && (
              <>
              <Link href="/scout/pipeline?monitoring=1" className={buttonClass('outline', 'md')}>Players being monitored</Link>
              <Link href="/matches?tab=upcoming" className={buttonClass('outline', 'md')}>Upcoming matches</Link>
              <Link href="/scout/recommended" className={buttonClass('outline', 'md')}>
                <Lightbulb className="h-4 w-4" aria-hidden="true" />
                Recommended
              </Link>
              </>
            )}
          </div>
        }
      />


      <div className="grid gap-6 lg:grid-cols-[280px_1fr]">
        <div>
          <button
            type="button"
            onClick={() => setFiltersOpen((o) => !o)}
            aria-expanded={filtersOpen}
            aria-controls="filters-panel"
            className={buttonClass('outline', 'md', 'w-full lg:hidden')}
          >
            <SlidersHorizontal className="h-4 w-4" aria-hidden="true" />
            Filters{count > 0 ? ` (${count})` : ''}
          </button>
          <div id="filters-panel" className={cn('panel mt-3 p-4 lg:mt-0 lg:block', filtersOpen ? 'block' : 'hidden')}>
            <FilterBar filters={filters} onChange={updateFilters} showPhysical={false} />
          </div>
        </div>

        <section aria-labelledby="results-heading" aria-busy={searching}>
          {mode === 'live' && accessToken && <SavedSearches token={accessToken} filters={filters} onApply={updateFilters} initialId={params.get('saved')} />}
          <div className="mb-3 flex items-center justify-between">
            <h2 id="results-heading" className="text-sm font-medium text-mute" aria-live="polite">
              {mode === 'live' && searching && !live
                ? 'Searching…'
                : `${total} ${total === 1 ? 'athlete' : 'athletes'} found`}
            </h2>
            <div className="flex gap-1" role="group" aria-label="Layout">
              <button type="button" aria-pressed={view === 'grid'} aria-label="Grid view" onClick={() => setView('grid')} className={cn('flex h-10 w-10 items-center justify-center rounded-lg', view === 'grid' ? 'bg-ink text-white' : 'hover:bg-pitch-soft')}>
                <LayoutGrid className="h-4 w-4" aria-hidden="true" />
              </button>
              <button type="button" aria-pressed={view === 'list'} aria-label="List view" onClick={() => setView('list')} className={cn('flex h-10 w-10 items-center justify-center rounded-lg', view === 'list' ? 'bg-ink text-white' : 'hover:bg-pitch-soft')}>
                <List className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
          </div>

          {searchError ? (
            <div role="alert" className="panel p-6 text-center">
              <p className="font-semibold text-danger">{searchError}</p>
              <button type="button" onClick={() => setRetry((n) => n + 1)} className={buttonClass('primary', 'md', 'mt-4')}>Try again</button>
            </div>
          ) : results.length === 0 && !(mode === 'live' && searching) ? (
            <div className="panel p-8 text-center">
              <p className="font-semibold">No athletes match these filters.</p>
              <p className="mt-1 text-sm text-mute">Widen the age range or choose a larger area, then try again.</p>
              <button type="button" onClick={() => updateFilters(emptyFilters)} className={buttonClass('primary', 'md', 'mt-4')}>Clear all filters</button>
            </div>
          ) : (
            <>
              <div className={cn('grid gap-4', view === 'grid' ? 'sm:grid-cols-2 xl:grid-cols-3' : 'grid-cols-1')}>
                {results.map((a) => (
                  <AthleteCard key={a.id} athlete={a} sport={filters.sport} shortlisted={shortlist.has(a.id)} busy={busy} onToggleShortlist={() => void change(a)} />
                ))}
              </div>
              {mode === 'live' && live && live.page < live.lastPage && (
                <div className="mt-6 text-center">
                  <button type="button" disabled={searching} onClick={() => setPage(live.page + 1)} className={buttonClass('outline', 'md')}>
                    {searching ? 'Loading…' : 'Show more athletes'}
                  </button>
                </div>
              )}
            </>
          )}
        </section>
      </div>

      {!drawer && listError && <p role="alert" className="fixed bottom-4 right-4 z-50 rounded-xl bg-white p-4 text-danger shadow">{listError}</p>}
      <ShortlistDrawer
        token={accessToken}
        open={drawer}
        onClose={() => setDrawer(false)}
        athletes={entries.map(row => row.athlete)}
        error={listError}
        busy={busy}
        notes={notes}
        onNote={change}
        onRemove={athlete => void change(athlete)}
      />
    </div>
  );
}
