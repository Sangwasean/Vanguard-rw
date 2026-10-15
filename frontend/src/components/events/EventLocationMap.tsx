'use client';

import dynamic from 'next/dynamic';
import type { EventItem } from '@/lib/types';

const EventsMap = dynamic(() => import('./EventsMap'), {
  ssr: false,
  loading: () => <div className="flex h-full items-center justify-center bg-pitch-soft text-sm text-mute">Loading map...</div>,
});

export function EventLocationMap({ event }: { event: EventItem }) {
  return <EventsMap events={[event]} center={[event.lat, event.lng]} zoom={14} />;
}
