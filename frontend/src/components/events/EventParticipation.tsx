'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { getEventInvitations, respondToEventInvitation, type ApiEvent, type EventInvitation, type EventPass } from '@/lib/api-events';
import { apiRole, useSession } from '@/lib/session';
import { buttonClass } from '@/lib/ui';
import { LiveRegisterPanel } from './LiveRegisterPanel';
import { QrPass } from './QrPass';

export function EventParticipation({ event, onRegistered }: { event: ApiEvent; onRegistered: () => void }) {
  const { apiUser, accessToken, ready } = useSession();
  const role = apiRole(apiUser);
  const [invitations, setInvitations] = useState<EventInvitation[] | null>(null);
  const [loadFailed, setLoadFailed] = useState(false);
  const [retry, setRetry] = useState(0);
  const checksInvitations = role === 'ATHLETE' || role === 'GUARDIAN';

  useEffect(() => {
    if (!accessToken || !checksInvitations) return;
    let active = true;
    getEventInvitations(accessToken, event.id)
      .then((items) => { if (active) setInvitations(items); })
      .catch(() => { if (active) setLoadFailed(true); });
    return () => { active = false; };
  }, [accessToken, checksInvitations, event.id, retry]);

  if (!ready) return null;
  if (!accessToken || !checksInvitations || invitations?.length === 0) {
    return <LiveRegisterPanel event={event} onRegistered={onRegistered} />;
  }

  if (loadFailed) {
    return (
      <div className="panel space-y-2 p-4">
        <p role="alert" className="text-sm text-danger">Could not check your event invitations.</p>
        <button type="button" onClick={() => { setLoadFailed(false); setRetry((value) => value + 1); }} className={buttonClass('outline', 'sm')}>Try again</button>
      </div>
    );
  }

  if (!invitations) return <p className="panel p-4 text-sm text-mute" role="status">Checking invitations…</p>;

  return (
    <div className="space-y-3">
      {invitations.map((invitation) => (
        <InvitationCard key={invitation.id} initial={invitation} event={event} token={accessToken} onRegistered={onRegistered} />
      ))}
    </div>
  );
}

function InvitationCard({ initial, event, token, onRegistered }: {
  initial: EventInvitation;
  event: ApiEvent;
  token: string;
  onRegistered: () => void;
}) {
  const [invitation, setInvitation] = useState(initial);
  const [pass, setPass] = useState<EventPass | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  async function respond(decision: 'accept' | 'decline') {
    if (busy) return;
    setBusy(true);
    setError('');
    try {
      const result = await respondToEventInvitation(token, event.id, invitation.id, decision);
      setInvitation(result.data);
      setPass(result.pass);
      if (result.pass) onRegistered();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not answer the invitation.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="panel space-y-3 p-4" aria-label={`Event invitation for ${invitation.athleteName}`}>
      <h2 className="text-lg font-bold">Event invitation</h2>
      {invitation.status === 'PENDING' ? (
        <>
          <p className="text-sm">{event.host} invited {invitation.athleteName} to this event.</p>
          {event.acceptingRegistrations ? (
            <p className="text-sm text-mute">Accepting reserves a spot and issues a pass{event.feeRwf > 0 ? `. Pay ${event.feeRwf.toLocaleString('en-US')} RWF at the gate` : ''}.</p>
          ) : <p className="text-sm text-mute">Registration is closed.</p>}
          <div className="flex flex-wrap gap-2">
            <button type="button" disabled={busy || !event.acceptingRegistrations} onClick={() => void respond('accept')} className={buttonClass('primary', 'md')}>Accept invite</button>
            <button type="button" disabled={busy} onClick={() => void respond('decline')} className={buttonClass('outline', 'md')}>Decline invite</button>
          </div>
        </>
      ) : (
        <p role="status" className="text-sm">
          {invitation.status === 'ACCEPTED' ? <>Invitation accepted for {invitation.athleteName}. <Link href="/me/passes" className="font-semibold underline">My passes</Link></>
            : `Invitation declined for ${invitation.athleteName}.`}
        </p>
      )}
      {pass && <QrPass pass={{ eventTitle: pass.eventTitle, athleteName: pass.athleteName, startsAt: pass.startsAt, venue: pass.venue, token: pass.token, code: pass.code }} />}
      {error && <p role="alert" className="text-sm text-danger">{error}</p>}
    </section>
  );
}
