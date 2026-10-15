'use client';

import { useMemo, useState } from 'react';
import dynamic from 'next/dynamic';
import type { EventItem, EventType, SportKey } from '@/lib/types';
import { SPORT_CONFIG, SPORT_KEYS } from '@/lib/sports';
import { EVENT_TYPE_LABEL } from '@/lib/events';
import { cn } from '@/lib/utils';
import { EventCard } from './EventCard';

const EventsMap = dynamic(() => import('./EventsMap'), {
  ssr: false,
  loading: () => <div className="flex h-full items-center justify-center rounded-xl bg-pitch-soft text-sm text-mute">Loading map...</div>,
});

export function EventsExplorer({ events }: { events: EventItem[] }) {
  const [sport, setSport] = useState<SportKey | ''>('');
  const [type, setType] = useState<EventType | ''>('');
  const [mobileView, setMobileView] = useState<'list' | 'map'>('list');

  const visible = useMemo(
    () => events.filter((e) => (!sport || e.sport === sport) && (!type || e.type === type)),
    [events, sport, type]
  );

  return (
    <div className="container-page py-6">
      <h1 className="text-3xl font-extrabold">Events and tryouts</h1>
      <p className="mt-1 text-sm text-mute">Find tryouts, camps, tournaments and workshops across Rwanda.</p>

      <div className="mt-4 grid gap-3 sm:grid-cols-[1fr_1fr_auto]">
        <div>
          <label htmlFor="ev-sport" className="label">Sport</label>
          <select id="ev-sport" className="field" value={sport} onChange={(e) => setSport(e.target.value as SportKey | '')}>
            <option value="">All sports</option>
            {SPORT_KEYS.map((k) => <option key={k} value={k}>{SPORT_CONFIG[k].label}</option>)}
          </select>
        </div>
        <div>
          <label htmlFor="ev-type" className="label">Event type</label>
          <select id="ev-type" className="field" value={type} onChange={(e) => setType(e.target.value as EventType | '')}>
            <option value="">All types</option>
            {(Object.keys(EVENT_TYPE_LABEL) as EventType[]).map((k) => <option key={k} value={k}>{EVENT_TYPE_LABEL[k]}</option>)}
          </select>
        </div>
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
              <p className="mt-1 text-sm text-mute">Try a different sport or event type.</p>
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
