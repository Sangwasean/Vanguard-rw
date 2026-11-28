'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { CalendarDays, Ticket } from 'lucide-react';
import { getMyPasses, type EventPass } from '@/lib/api-events';
import { formatDate } from '@/lib/utils';
import { Empty, Section } from './parts';

const SHOWN = 4;

/** The guardian's next event registrations, soonest first. */
export function UpcomingPassesPanel({ token }: { token: string }) {
  const [passes, setPasses] = useState<EventPass[] | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let active = true;
    getMyPasses(token)
      .then((all) => {
        if (!active) return;
        const now = Date.now();
        setPasses(
          all
            .filter((pass) => !pass.eventCancelled && new Date(pass.endsAt).getTime() >= now)
            .sort((a, b) => new Date(a.startsAt).getTime() - new Date(b.startsAt).getTime()),
        );
      })
      .catch(() => {
        if (active) setFailed(true);
      });
    return () => {
      active = false;
    };
  }, [token]);

  return (
    <Section
      icon={Ticket}
      id="upcoming-passes-h"
      title="Upcoming events"
      action={<Link href="/me/passes" className="text-sm font-semibold text-pitch-dark hover:underline">Open passes</Link>}
    >
      {failed ? (
        <Empty>Could not load your registrations. Refresh the page to try again.</Empty>
      ) : passes === null ? (
        <p className="text-sm text-mute" role="status">Loading your registrations…</p>
      ) : passes.length === 0 ? (
        <Empty>No upcoming registrations. <Link href="/events" className="font-semibold text-lake underline">Browse events</Link></Empty>
      ) : (
        <ul className="divide-y divide-line">
          {passes.slice(0, SHOWN).map((pass) => (
            <li key={pass.id} className="flex items-start gap-3 py-3 first:pt-0 last:pb-0">
              <CalendarDays className="mt-0.5 h-5 w-5 shrink-0 text-pitch" aria-hidden="true" />
              <div className="min-w-0">
                <Link href={`/events/${pass.eventId}`} className="font-semibold hover:underline">{pass.eventTitle}</Link>
                <p className="text-sm text-mute">
                  {pass.athleteName}, {formatDate(pass.startsAt, true)}, {pass.venue}
                </p>
              </div>
              <span className="ml-auto shrink-0 font-mono text-sm font-semibold">{pass.code}</span>
            </li>
          ))}
        </ul>
      )}
    </Section>
  );
}
