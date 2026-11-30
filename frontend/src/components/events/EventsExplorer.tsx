'use client';

import { useMemo, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { CalendarDays, Search } from 'lucide-react';
import dynamic from 'next/dynamic';
import type { EventItem, EventType, SportKey } from '@/lib/types';
import { SPORT_CONFIG, SPORT_KEYS } from '@/lib/sports';
import { EVENT_TYPE_LABEL } from '@/lib/events';
import { cn } from '@/lib/utils';
import { EventCard } from './EventCard';
import { SelectField } from '@/components/ui/SelectField';
import { PageHeader } from '@/components/layout/PageHeader';

const EventsMap = dynamic(() => import('./EventsMap'), {
  ssr: false,
  loading: () => <div className="flex h-full items-center justify-center rounded-xl bg-pitch-soft text-sm text-mute">Loading map...</div>,
});

export function EventsExplorer({ events }: { events: EventItem[] }) {
  const params = useSearchParams();
  const searchedFor = params.get('q');
  const sportParam = params.get('sport') as SportKey | null;
  const [query, setQuery] = useState(searchedFor ?? '');
  const [sport, setSport] = useState<SportKey | ''>(sportParam && SPORT_KEYS.includes(sportParam) ? sportParam : '');
  const [type, setType] = useState<EventType | ''>('');
  const [mobileView, setMobileView] = useState<'list' | 'map'>('list');

  // A new search from the header (?q=) replaces whatever was typed here.
  const [lastSearchedFor, setLastSearchedFor] = useState(searchedFor);
  if (lastSearchedFor !== searchedFor) {
    setLastSearchedFor(searchedFor);
    if (searchedFor !== null) setQuery(searchedFor);
  }

  const visible = useMemo(() => {
    const term = query.trim().toLowerCase();
    return events.filter((e) =>
      (!sport || e.sport === sport)
      && (!type || e.type === type)
      && (!term || [e.title, e.host, e.district, e.venue].some((text) => text?.toLowerCase().includes(term))));
  }, [events, sport, type, query]);

  return (
    <div className="container-page py-8">
      <PageHeader icon={CalendarDays} title="Events and tryouts" description="Find tryouts, camps, tournaments and workshops across Rwanda." className="mb-2" />

      <div className="mt-4 grid gap-3 sm:grid-cols-[1.4fr_1fr_1fr_auto]">
        <div>
          <label htmlFor="ev-query" className="label">Search</label>
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-mute" aria-hidden="true" />
            <input id="ev-query" type="search" className="field pl-9" placeholder="Event, host or district" value={query} onChange={(e) => setQuery(e.target.value)} />
          </div>
        </div>
        <SelectField id="ev-sport" label="Sport" placeholder="All sports" value={sport} onValueChange={(v) => setSport(v as SportKey)} options={SPORT_KEYS.map((k) => ({ value: k, label: SPORT_CONFIG[k].label }))} />
        <SelectField id="ev-type" label="Event type" placeholder="All types" value={type} onValueChange={(v) => setType(v as EventType)} options={(Object.keys(EVENT_TYPE_LABEL) as EventType[]).map((k) => ({ value: k, label: EVENT_TYPE_LABEL[k] }))} />
        <div className="flex items-end lg:hidden" role="group" aria-label="Show as">
          {(['list', 'map'] as const).map((v) => (
            <button
              key={v}
              type="button"
              aria-pressed={mobileView === v}
              onClick={() => setMobileView(v)}
              className={cn('min-h-[44px] px-4 text-sm font-semibold ring-1 first:rounded-l-lg last:rounded-r-lg', mobileView === v ? 'bg-ink text-white ring-ink' : 'bg-white ring-line')}
            >
              {v === 'list' ? 'List' : 'Map'}
            </button>
          ))}
        </div>
      </div>

      <p className="mt-4 text-sm font-medium text-mute" aria-live="polite">
        {visible.length} {visible.length === 1 ? 'event' : 'events'}
      </p>

      <div className="mt-3 grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)]">
        <div className={cn('space-y-4', mobileView === 'map' ? 'hidden lg:block' : 'block')}>
          {visible.length === 0 ? (
            <div className="panel p-6 text-center">
              <p className="font-semibold">No events match.</p>
              <p className="mt-1 text-sm text-mute">Try a different search, sport or event type.</p>
            </div>
          ) : (
            visible.map((e) => <EventCard key={e.id} event={e} />)
          )}
        </div>
        <div className={cn('h-[420px] lg:sticky lg:top-20 lg:h-[calc(100vh-7rem)]', mobileView === 'list' ? 'hidden lg:block' : 'block')}>
          <EventsMap key={mobileView} events={visible} />
        </div>
      </div>
    </div>
  );
}
