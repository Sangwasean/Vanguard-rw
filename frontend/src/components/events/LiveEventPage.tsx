'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { QrCode } from 'lucide-react';
import { AuthApiError } from '@/lib/auth';
import { getLiveEvent, type ApiEvent } from '@/lib/api-events';
import { apiRole, canViewTalent, useSession } from '@/lib/session';
import { buttonClass } from '@/lib/ui';
import { CancelEventButton } from './CancelEventButton';
import { EventDetail } from './EventDetail';
import { EventParticipation } from './EventParticipation';
import { RegisteredEventAthletes } from './RegisteredEventAthletes';

/** A real event loaded from the API. Organisers also get a link to the check-in screen. */
export function LiveEventPage({ id }: { id: string }) {
  const { accessToken, apiUser, ready } = useSession();
  const showScoutAthletes = apiRole(apiUser) === 'SCOUT' && canViewTalent(apiUser);
  const [event, setEvent] = useState<ApiEvent | null>(null);
  const [state, setState] = useState<'loading' | 'ready' | 'missing' | 'failed'>('loading');

  const load = useCallback(() => {
    getLiveEvent(id, accessToken)
      .then((loaded) => {
        setEvent(loaded);
        setState('ready');
      })
      .catch((cause) => setState(cause instanceof AuthApiError && cause.status === 404 ? 'missing' : 'failed'));
  }, [id, accessToken]);

  useEffect(() => {
    if (ready) load();
  }, [ready, load]);

  if (state === 'missing') {
    return (
      <div className="container-page py-10">
        <div className="panel mx-auto max-w-xl p-6">
          <h1 className="text-2xl font-extrabold">Event not found</h1>
          <p className="mt-2 text-sm text-mute">This event does not exist or is no longer listed.</p>
          <Link href="/events" className={buttonClass('primary', 'md', 'mt-5')}>Browse events</Link>
        </div>
      </div>
    );
  }

  if (state === 'failed') {
    return (
      <div className="container-page py-10">
        <div role="alert" className="panel mx-auto max-w-xl p-6 text-center">
          <p className="font-semibold">Could not load this event.</p>
          <button type="button" onClick={() => { setState('loading'); load(); }} className={buttonClass('primary', 'md', 'mt-4')}>Try again</button>
        </div>
      </div>
    );
  }

  if (!event) {
    return <div className="container-page py-10 text-mute" role="status">Loading event…</div>;
  }

  return (
    <EventDetail
      event={event}
      attendees={accessToken && (event.canViewHostRegistrations || (showScoutAthletes && event.visibility === 'PUBLIC' && !event.cancelled)) ? (
        <RegisteredEventAthletes key={`${event.id}:${apiUser?.id ?? ''}`} eventId={event.id} canOpenProfiles={canViewTalent(apiUser)} />
      ) : undefined}
      notice={
        <>
          {event.cancelled && <p className="mb-4 rounded-lg bg-red-50 p-3 text-sm font-semibold text-danger" role="status">This event has been cancelled.</p>}
          {event.isOrganizer && (
            <div className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-lg bg-pitch-soft p-3 text-sm">
              <span>You organise this event.</span>
              <span className="flex flex-wrap items-center gap-2">
                {!event.cancelled && new Date(event.startsAt) > new Date() && (
                  <Link href={`/events/${event.id}/edit`} className={buttonClass('outline', 'sm')}>Edit</Link>
                )}
                <CancelEventButton event={event} onCancelled={(updated) => setEvent({ ...updated, canViewHostRegistrations: event.canViewHostRegistrations })} />
                <Link href={`/events/${event.id}/checkin`} className={buttonClass('primary', 'sm')}>
                  <QrCode className="h-4 w-4" aria-hidden="true" />
                  Open check-in
                </Link>
              </span>
            </div>
          )}
        </>
      }
      aside={<EventParticipation key={`${event.id}:${apiUser?.id ?? ''}`} event={event} onRegistered={load} />}
    />
  );
}
