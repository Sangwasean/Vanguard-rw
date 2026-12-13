'use client';

import dynamic from 'next/dynamic';
import type { EventItem } from '@/lib/types';

const EventsMap = dynamic(() => import('./EventsMap'), {
  ssr: false,
  loading: () => <div className="flex h-full items-center justify-center bg-pitch-soft text-sm text-mute">Loading map...</div>,
});

export function EventLocationMap({ event }: { event: EventItem }) {
  if (event.lat === null || event.lng === null) {
    return <div className="flex h-full items-center justify-center rounded-xl bg-pitch-soft p-6 text-center text-sm text-mute">{event.venue}, {event.district}</div>;
  }
  return <EventsMap events={[event]} center={[event.lat, event.lng]} zoom={14} />;
}
