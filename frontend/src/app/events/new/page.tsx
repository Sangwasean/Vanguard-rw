import type { Metadata } from 'next';
import { RoleGate } from '@/components/session/RoleGate';
import { EventForm } from '@/components/events/EventForm';

export const metadata: Metadata = { title: 'Create an event' };

export default function NewEventPage() {
  return (
    <div className="container-page py-6 pb-10">
      <RoleGate
        allow={['ORG_ADMIN', 'EVENT_ORGANIZER', 'SUPER_ADMIN']}
        fallback={<p className="panel mx-auto max-w-xl p-6 text-center">Only academies, clubs and event organisers can create events. In demo mode, switch the role in the yellow bar.</p>}
      >
        <EventForm />
      </RoleGate>
    </div>
  );
}