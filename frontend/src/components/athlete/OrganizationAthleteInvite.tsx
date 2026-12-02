'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { X } from 'lucide-react';
import { getMyEvents, inviteAthleteToEvent } from '@/lib/api-events';
import { getMyOrganizations, inviteToRoster } from '@/lib/api-orgs';
import { buttonClass } from '@/lib/ui';
import { formatDate } from '@/lib/utils';

type Choice = { id: string; label: string };

export function OrganizationAthleteInvite({ kind, token, slug, onClose }: {
  kind: 'event' | 'roster';
  token: string;
  slug: string;
  onClose: () => void;
}) {
  const forEvent = kind === 'event';
  const [choices, setChoices] = useState<Choice[] | null>(null);
  const [selectedId, setSelectedId] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [sent, setSent] = useState(false);
  const selected = choices?.find((choice) => choice.id === selectedId);

  useEffect(() => {
    let active = true;
    const load = forEvent
      ? getMyEvents(token).then((events) => events
        .filter((event) => event.acceptingRegistrations)
        .map((event) => ({
          id: event.id,
          label: `${event.title} · ${formatDate(event.startsAt, true)}`,
        })))
      : getMyOrganizations(token).then((organizations) => organizations
        .filter((organization) => organization.type !== 'FEDERATION')
        .map((organization) => ({ id: organization.slug, label: organization.name })));

    load.then((options) => {
      if (active) setChoices(options);
    }).catch((cause) => {
      if (active) setError(cause instanceof Error ? cause.message : 'Could not load invitation options.');
    });

    return () => { active = false; };
  }, [forEvent, token]);

  async function submit(formEvent: React.FormEvent<HTMLFormElement>) {
    formEvent.preventDefault();
    if (!selected || busy || sent) return;
    setBusy(true);
    setError('');

    try {
      if (forEvent) {
        await inviteAthleteToEvent(token, selected.id, slug);
      } else {
        await inviteToRoster(token, selected.id, slug);
      }
      setSent(true);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not send the invitation.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <form className="container-page space-y-3 border-b border-line py-3" onSubmit={(event) => void submit(event)}>
      <div className="flex items-center justify-between gap-3">
        <h2 className="font-bold">{forEvent ? 'Invite to an event' : 'Invite to join a roster'}</h2>
        <button type="button" onClick={onClose} aria-label="Close invitation form" className={buttonClass('ghost', 'sm')}>
          <X className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>
      {sent ? (
        <p role="status" className="text-sm font-medium text-pitch-dark">Invitation sent.</p>
      ) : choices?.length ? (
        <div className="flex flex-wrap items-end gap-3">
          <label className="flex-1 basis-48 text-sm font-medium">
            {forEvent ? 'Event' : 'Organisation'}
            <select className="field mt-1" value={selectedId} onChange={(event) => setSelectedId(event.target.value)} disabled={busy} required>
              <option value="">{forEvent ? 'Choose an event' : 'Choose an organisation'}</option>
              {choices.map((choice) => <option key={choice.id} value={choice.id}>{choice.label}</option>)}
            </select>
          </label>
          <button type="submit" disabled={!selected || busy} className={buttonClass('primary', 'sm')}>
            {busy ? 'Sending…' : 'Send invitation'}
          </button>
        </div>
      ) : choices ? (
        <p className="text-sm text-mute">
          {forEvent ? <>You have no events open for registration. <Link href="/events/new" className="font-semibold underline">Create an event</Link></>
            : 'None of the organisations you manage keep athlete rosters.'}
        </p>
      ) : !error && <p role="status" className="text-sm text-mute">Loading {forEvent ? 'events' : 'organisations'}…</p>}
      {error && <p role="alert" className="text-sm text-danger">{error}</p>}
    </form>
  );
}
