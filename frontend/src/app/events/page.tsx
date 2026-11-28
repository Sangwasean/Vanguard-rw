import type { Metadata } from 'next';
import { Suspense } from 'react';
import { LiveEventsExplorer } from '@/components/events/LiveEventsExplorer';

export const metadata: Metadata = { title: 'Events and tryouts' };

export default function EventsPage() {
  return (
    <Suspense fallback={<div className="container-page py-10 text-mute" role="status">Loading events…</div>}>
      <LiveEventsExplorer />
    </Suspense>
  );
}
