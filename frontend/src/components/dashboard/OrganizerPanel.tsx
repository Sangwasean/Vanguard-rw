'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { CalendarDays, Download, History, Plus, QrCode } from 'lucide-react';
import { getEventAttendees, getMyEvents, type ApiEvent } from '@/lib/api-events';
import { buttonClass } from '@/lib/ui';
import { formatDate } from '@/lib/utils';
import { Chip } from '@/components/ui/Chip';
import { CancelEventButton } from '@/components/events/CancelEventButton';
import { Empty, ProgressBar, Section, StatCard } from './parts';

/** The signed-in host's own events: upcoming and past, with edit, cancel, check-in and attendance export. */
export function OrganizerPanel({ token, organizationSlug }: { token: string; organizationSlug?: string }) {
  const [events, setEvents] = useState<ApiEvent[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [retry, setRetry] = useState(0);

  useEffect(() => {
    let active = true;
    getMyEvents(token, organizationSlug)
      .then((mine) => { if (active) setEvents(mine); })
      .catch(() => { if (active) setFailed(true); });
    return () => { active = false; };
  }, [token, organizationSlug, retry]);

  const replace = (updated: ApiEvent) => setEvents((list) => list?.map((e) => (e.id === updated.id ? updated : e)) ?? null);

  const now = new Date();
  const upcoming = (events ?? []).filter((e) => new Date(e.endsAt) >= now).sort((a, b) => a.startsAt.localeCompare(b.startsAt));
  const past = (events ?? []).filter((e) => new Date(e.endsAt) < now);
  const live = upcoming.filter((e) => !e.cancelled);
  const registered = live.reduce((sum, e) => sum + e.registered, 0);

  const createLink = <Link href="/events/new" className={buttonClass('outline', 'sm')}><Plus className="h-4 w-4" aria-hidden="true" />Create event</Link>;
  const id = organizationSlug ? `org-events-${organizationSlug}` : 'my-events';

  if (failed) {
    return (
      <Section icon={CalendarDays} id={`${id}-h`} title="Your events" action={createLink}>
        <div role="alert" className="text-sm">
          <p>Could not load your events.</p>
          <button type="button" onClick={() => { setFailed(false); setRetry((n) => n + 1); }} className={buttonClass('primary', 'sm', 'mt-3')}>Try again</button>
        </div>
      </Section>
    );
  }

  if (events === null) {
    return <Section icon={CalendarDays} id={`${id}-h`} title="Your events" action={createLink}><p className="text-sm text-mute" role="status">Loading your events…</p></Section>;
  }

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-3">
        <StatCard label="Upcoming events" value={live.length} />
        <StatCard label="Athletes registered" value={registered} />
        <StatCard label="Past events" value={past.length} />
      </div>

      <Section icon={CalendarDays} id={`${id}-h`} title="Upcoming events" action={createLink}>
        {upcoming.length === 0 ? (
          <Empty>No upcoming events. <Link href="/events/new" className="font-semibold text-lake underline">Create one</Link> and athletes can register straight away.</Empty>
        ) : (
          <ul className="divide-y divide-line">
            {upcoming.map((event) => <EventRow key={event.id} event={event} token={token} onChange={replace} />)}
          </ul>
        )}
      </Section>

      {past.length > 0 && (
        <Section icon={History} id={`${id}-past-h`} title="Past events">
          <ul className="divide-y divide-line">
            {past.map((event) => <EventRow key={event.id} event={event} token={token} onChange={replace} />)}
          </ul>
        </Section>
      )}
    </div>
  );
}

function EventRow({ event, token, onChange }: { event: ApiEvent; token: string; onChange: (event: ApiEvent) => void }) {
  const started = new Date(event.startsAt) <= new Date();
  const pct = event.capacity ? Math.min(100, Math.round((event.registered / event.capacity) * 100)) : 0;

  return (
    <li className="py-3 first:pt-0 last:pb-0">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0">
          <Link href={`/events/${event.id}`} className="font-semibold hover:underline">{event.title}</Link>
          <p className="text-sm text-mute">
            {formatDate(event.startsAt, true)} · {event.venue}, {event.district}
            {event.organization ? ` · ${event.organization.name}` : ''}
          </p>
        </div>
        <div className="flex flex-wrap gap-1">
          {event.cancelled && <Chip tone="sun">Cancelled</Chip>}
          {event.visibility === 'INVITE_ONLY' && <Chip>Invite only</Chip>}
        </div>
      </div>
      <div className="mt-2 max-w-sm">
        <p className="mb-1 text-xs text-mute">{event.registered} of {event.capacity} spots taken</p>
        <ProgressBar pct={pct} label={`${event.title} registrations`} />
      </div>
      <div className="mt-3 flex flex-wrap items-center gap-2">
        <Link href={`/events/${event.id}#registered-athletes`} className={buttonClass('outline', 'sm')}>View registrations</Link>
        {event.isOrganizer && (
          <>
            {!event.cancelled && !started && <Link href={`/events/${event.id}/edit`} className={buttonClass('outline', 'sm')}>Edit</Link>}
            {!event.cancelled && (
              <Link href={`/events/${event.id}/checkin`} className={buttonClass('outline', 'sm')}>
                <QrCode className="h-4 w-4" aria-hidden="true" />
                Check-in
              </Link>
            )}
            <AttendanceCsvButton event={event} token={token} />
            {!started && <CancelEventButton event={event} onCancelled={onChange} />}
          </>
        )}
      </div>
    </li>
  );
}

/** Downloads the gate list as CSV. Minors appear as first name and last initial, never with a date of birth. */
function AttendanceCsvButton({ event, token }: { event: ApiEvent; token: string }) {
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState('');

  async function download() {
    if (busy) return;
    setBusy(true);
    setFailure('');
    try {
      const attendees = await getEventAttendees(token, event.id);
      const cell = (value: string | number) => `"${String(value).replace(/"/g, '""')}"`;
      const lines = [
        ['Athlete', 'Age', 'Pass code', 'ID verified', 'Checked in at', 'Method'].map(cell).join(','),
        ...attendees.map((a) => [a.name, a.age, a.code, a.verified ? 'Yes' : 'No', a.checkedInAt ?? '', a.checkInMethod ?? ''].map(cell).join(',')),
      ];
      const url = URL.createObjectURL(new Blob(['﻿' + lines.join('\n')], { type: 'text/csv;charset=utf-8' }));
      const link = document.createElement('a');
      link.href = url;
      link.download = `event-${event.id}-attendance.csv`;
      link.click();
      URL.revokeObjectURL(url);
    } catch (cause) {
      setFailure(cause instanceof Error ? cause.message : 'Could not download the list.');
    } finally {
      setBusy(false);
    }
  }

  if (event.registered === 0) return null;

  return (
    <span className="inline-flex flex-col items-start gap-1">
      <button type="button" disabled={busy} onClick={() => void download()} className={buttonClass('ghost', 'sm')}>
        <Download className="h-4 w-4" aria-hidden="true" />
        {busy ? 'Preparing…' : 'Attendance CSV'}
      </button>
      {failure && <span role="alert" className="text-xs text-danger">{failure}</span>}
    </span>
  );
}
