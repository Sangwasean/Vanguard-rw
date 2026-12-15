'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Play, QrCode, Swords } from 'lucide-react';
import { AuthApiError } from '@/lib/auth';
import { GAME_BOARD_SPORTS, getLiveEvent, startMatch, type ApiEvent } from '@/lib/api-events';
import { apiRole, canViewTalent, useSession } from '@/lib/session';
import { buttonClass } from '@/lib/ui';
import { CancelEventButton } from './CancelEventButton';
import { EventDetail } from './EventDetail';
import { EventParticipation } from './EventParticipation';
import { RegisteredEventAthletes } from './RegisteredEventAthletes';

/** A real event loaded from the API. Organisers also get a link to the check-in screen. */
export function LiveEventPage({ id }: { id: string }) {
  const router = useRouter();
  const { accessToken, apiUser, ready } = useSession();
  const showScoutAthletes = apiRole(apiUser) === 'SCOUT' && canViewTalent(apiUser);
  const [event, setEvent] = useState<ApiEvent | null>(null);
  const [state, setState] = useState<'loading' | 'ready' | 'missing' | 'failed'>('loading');
  const [starting, setStarting] = useState(false);
  const [startFailure, setStartFailure] = useState('');

  async function start() {
    if (!accessToken || !event || starting) return;
    setStarting(true);
    setStartFailure('');
    try {
      const started = await startMatch(accessToken, event.id);
      setEvent(started);
      router.push(`/events/${started.id}/game-board`);
    } catch (cause) {
      setStartFailure(cause instanceof Error ? cause.message : 'Could not start this match.');
    } finally {
      setStarting(false);
    }
  }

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
          {event.type === 'MATCH' && accessToken && !event.cancelled && event.visibility === 'PUBLIC' && GAME_BOARD_SPORTS.includes(event.sport) && (
            <div className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-lg border border-line bg-white p-3 text-sm">
              <span className="flex items-center gap-2"><Swords className="h-4 w-4 text-pitch-dark" aria-hidden="true" />{event.startedAt ? 'Follow the score, box score and play-by-play in the match centre.' : 'The live score and box score appear in the match centre once the match starts.'}</span>
              <Link href={`/matches/${event.id}`} className={buttonClass('outline', 'sm')}>Match centre</Link>
            </div>
          )}
          {event.isOrganizer && (
            <div className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-lg bg-pitch-soft p-3 text-sm">
              <span>You organise this event.</span>
              <span className="flex flex-wrap items-center gap-2">
                {!event.cancelled && !event.startedAt && new Date(event.startsAt) > new Date() && (
                  <Link href={`/events/${event.id}/edit`} className={buttonClass('outline', 'sm')}>Edit</Link>
                )}
                {event.type === 'MATCH' && GAME_BOARD_SPORTS.includes(event.sport) && !event.cancelled && !event.startedAt && (
                  <button type="button" onClick={() => void start()} disabled={starting} className={buttonClass('primary', 'sm')}><Play className="h-4 w-4" aria-hidden="true" />{starting ? 'Starting…' : 'Start match'}</button>
                )}
                {event.type === 'MATCH' && GAME_BOARD_SPORTS.includes(event.sport) && event.startedAt && (
                  <Link href={`/events/${event.id}/game-board`} className={buttonClass('primary', 'sm')}>Open game board</Link>
                )}
                <CancelEventButton event={event} onCancelled={(updated) => setEvent({ ...updated, canViewHostRegistrations: event.canViewHostRegistrations })} />
                <Link href={`/events/${event.id}/checkin`} className={buttonClass('primary', 'sm')}>
                  <QrCode className="h-4 w-4" aria-hidden="true" />
                  Open check-in
                </Link>
              </span>
            </div>
          )}
          {startFailure && <p role="alert" className="mb-4 rounded-lg bg-red-50 p-3 text-sm text-danger">{startFailure}</p>}
          {event.type === 'MATCH' && event.isOrganizer && (
            <section className="mb-4 rounded-xl border border-line bg-white p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-lg font-bold">Match preview</h2>
                {event.startedAt && <span className="rounded-full bg-red-100 px-3 py-1 text-sm font-semibold text-red-800">Match started</span>}
              </div>
              <div className="mt-3 grid gap-4 sm:grid-cols-2">
                {[event.organization, event.opponentOrganization].map((team) => team && (
                  <div key={team.slug} className="rounded-lg bg-pitch-soft p-3">
                    <h3 className="font-semibold">{team.name}</h3>
                    <p className="mt-2 text-xs font-semibold uppercase tracking-wide text-mute">Lineup</p>
                    {(event.lineups ?? []).filter((player) => player.organizationSlug === team.slug).length === 0
                      ? <p className="mt-1 text-sm text-mute">No players assigned yet.</p>
                      : <ul className="mt-1 space-y-1 text-sm">{(event.lineups ?? []).filter((player) => player.organizationSlug === team.slug).map((player) => <li key={player.athleteId} className="flex justify-between gap-3"><span>{player.athleteName}</span><span className="font-semibold">#{player.jerseyNumber}</span></li>)}</ul>}
                  </div>
                ))}
              </div>
              <p className="mt-3 text-sm text-mute">Registrars: {(event.assignedRegistrars ?? []).map((registrar) => registrar.name).join(', ') || 'None assigned'}</p>
            </section>
          )}
        </>
      }
      aside={<EventParticipation key={`${event.id}:${apiUser?.id ?? ''}`} event={event} onRegistered={load} />}
    />
  );
}
