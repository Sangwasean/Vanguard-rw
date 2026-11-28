import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { isLiveEventId } from '@/lib/api-events';
import { HostGate } from '@/components/events/HostGate';
import { LiveCheckin } from '@/components/checkin/LiveCheckin';

export const metadata: Metadata = { title: 'Event check-in', robots: { index: false } };

/** Gate check-in for the event's organiser. The API refuses anyone else. */
export default async function CheckinPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!isLiveEventId(id)) notFound();

  return (
    <div className="container-page py-6 pb-10">
      <HostGate action="open check-in">
        <LiveCheckin eventId={id} />
      </HostGate>
    </div>
  );
}
