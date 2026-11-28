import type { Metadata } from 'next';
import { EventForm } from '@/components/events/EventForm';
import { HostGate } from '@/components/events/HostGate';

export const metadata: Metadata = { title: 'Create an event' };

export default function NewEventPage() {
  return (
    <div className="container-page py-6 pb-10">
      <HostGate action="create an event">
        <EventForm />
      </HostGate>
    </div>
  );
}
