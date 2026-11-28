'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { AuthApiError } from '@/lib/auth';
import { getLiveEvent, type ApiEvent } from '@/lib/api-events';
import { useSession } from '@/lib/session';
import { buttonClass } from '@/lib/ui';
import { EventForm } from './EventForm';
import { GateNotice, HostGate } from './HostGate';

/** Loads an event for its organiser to edit. Started or cancelled events can no longer be changed. */
export function EditEventClient({ id }: { id: string }) {
  return (
    <HostGate action="edit this event">
      <EditEvent id={id} />
    </HostGate>
  );
}

function EditEvent({ id }: { id: string }) {
  const { accessToken } = useSession();
  const [event, setEvent] = useState<ApiEvent | null>(null);
  const [state, setState] = useState<'loading' | 'ready' | 'missing' | 'failed'>('loading');

  useEffect(() => {
    if (!accessToken) return;
    let active = true;
    getLiveEvent(id, accessToken)
      .then((loaded) => {
        if (!active) return;
        setEvent(loaded);
        setState('ready');
      })
      .catch((cause) => {
        if (active) setState(cause instanceof AuthApiError && cause.status === 404 ? 'missing' : 'failed');
      });
    return () => { active = false; };
  }, [id, accessToken]);

  if (state === 'loading') return <p className="text-mute" role="status">Loading event…</p>;
  if (state === 'missing') return <GateNotice title="Event not found" body="This event does not exist." />;
  if (state === 'failed' || !event) return <GateNotice title="Could not load this event" body="Check your connection and try again." />;

  const back = <Link href={`/events/${event.id}`} className={buttonClass('primary', 'md')}>Back to event</Link>;

  if (!event.isOrganizer) {
    return <GateNotice title="You cannot edit this event" body="Only the organiser who created it, or a platform admin, can change it.">{back}</GateNotice>;
  }
  if (event.cancelled) {
    return <GateNotice title="This event was cancelled" body="Cancelled events cannot be edited. Create a new event instead.">{back}</GateNotice>;
  }
  if (new Date(event.startsAt) <= new Date()) {
    return <GateNotice title="This event has started" body="Events can only be edited before they start.">{back}</GateNotice>;
  }

  return <EventForm event={event} />;
}
