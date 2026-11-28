'use client';

import { useMemo, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { Bookmark, LayoutGrid, List, SlidersHorizontal } from 'lucide-react';
import type { Athlete, SportKey } from '@/lib/types';
import { SPORT_KEYS } from '@/lib/sports';
import { activeFilterCount, applyFilters, emptyFilters, type Filters } from '@/lib/discover';
import { buttonClass } from '@/lib/ui';
import { cn } from '@/lib/utils';
import { FilterBar } from './FilterBar';
import { AthleteCard } from './AthleteCard';
import { ShortlistDrawer } from './ShortlistDrawer';

export function ScoutDashboard({ athletes }: { athletes: Athlete[] }) {
  const params = useSearchParams();
  const initialSport = params.get('sport') as SportKey | null;

  const [filters, setFilters] = useState<Filters>({
    ...emptyFilters,
    sport: initialSport && SPORT_KEYS.includes(initialSport) ? initialSport : '',
  });
  const [view, setView] = useState<'grid' | 'list'>('grid');
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [drawer, setDrawer] = useState(false);
  const [shortlist, setShortlist] = useState<string[]>([]);
  const [notes, setNotes] = useState<Record<string, string>>({});

  const results = useMemo(() => applyFilters(athletes, filters), [athletes, filters]);
  const saved = athletes.filter((a) => shortlist.includes(a.id));
  const count = activeFilterCount(filters);

  const toggle = (id: string) =>
    setShortlist((s) => (s.includes(id) ? s.filter((x) => x !== id) : [...s, id]));

  return (
    <div className="container-page py-6">
      <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-3xl font-extrabold">Discover talent</h1>
          <p className="mt-1 text-sm text-mute">Filter by sport, age, place and physical profile. Only verified coaches and scouts can message athletes.</p>
        </div>
        <button type="button" onClick={() => setDrawer(true)} className={buttonClass('outline', 'md')}>
          <Bookmark className="h-4 w-4" aria-hidden="true" />
          Shortlist ({shortlist.length})
        </button>
      </div>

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
            <FilterBar filters={filters} onChange={setFilters} />
          </div>
        </div>

        <section aria-labelledby="results-heading">
          <div className="mb-3 flex items-center justify-between">
            <h2 id="results-heading" className="text-sm font-medium text-mute" aria-live="polite">
              {results.length} {results.length === 1 ? 'athlete' : 'athletes'} found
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

          {results.length === 0 ? (
            <div className="panel p-8 text-center">
              <p className="font-semibold">No athletes match these filters.</p>
              <p className="mt-1 text-sm text-mute">Widen the age range or choose a larger area, then try again.</p>
              <button type="button" onClick={() => setFilters(emptyFilters)} className={buttonClass('primary', 'md', 'mt-4')}>Clear all filters</button>
            </div>
          ) : (
            <div className={cn('grid gap-4', view === 'grid' ? 'sm:grid-cols-2 xl:grid-cols-3' : 'grid-cols-1')}>
              {results.map((a) => (
                <AthleteCard key={a.id} athlete={a} sport={filters.sport} shortlisted={shortlist.includes(a.id)} onToggleShortlist={toggle} />
              ))}
            </div>
          )}
        </section>
      </div>

      <ShortlistDrawer
        open={drawer}
        onClose={() => setDrawer(false)}
        athletes={saved}
        notes={notes}
        onNote={(id, text) => setNotes((n) => ({ ...n, [id]: text }))}
        onRemove={toggle}
      />
    </div>
  );
}
