import type { Metadata } from 'next';
import { getEvents } from '@/lib/api';
import { EventsExplorer } from '@/components/events/EventsExplorer';

export const metadata: Metadata = { title: 'Events and tryouts' };

export default async function EventsPage() {
  return <EventsExplorer events={await getEvents()} />;
}
