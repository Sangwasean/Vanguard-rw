import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { getEvent } from '@/lib/api';
import { getAttendees } from '@/lib/checkin';
import { RoleGate } from '@/components/session/RoleGate';
import { CheckinClient } from '@/components/checkin/CheckinClient';

export const metadata: Metadata = { title: 'Event check-in' };

export default async function CheckinPage({ params }: { params: { id: string } }) {
  const event = await getEvent(params.id);
  if (!event) notFound();

  return (
    <div className="container-page py-6 pb-10">
      <RoleGate
        allow={['ORG_ADMIN', 'EVENT_ORGANIZER', 'SUPER_ADMIN']}
        fallback={<p className="panel mx-auto max-w-xl p-6 text-center">Only event organisers can open check-in. In demo mode, switch the role in the yellow bar.</p>}
      >
        <CheckinClient event={event} attendees={getAttendees(event.id)} />
      </RoleGate>
    </div>
  );
}