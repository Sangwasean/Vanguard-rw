import type { Metadata } from 'next';
import Link from 'next/link';
import { getEvents } from '@/lib/api';
import { makePassToken } from '@/lib/events';
import { QrPass } from '@/components/events/QrPass';
import { buttonClass } from '@/lib/ui';

export const metadata: Metadata = { title: 'My passes' };

export default async function MyPasses() {
  // Replace with GET /me/registrations. Demo: two registered events.
  const events = (await getEvents()).slice(0, 2);
  const passes = [
    { e: events[0], athlete: { id: 'a-aline', name: 'Aline Uwase' } },
    { e: events[1], athlete: { id: 'a-david', name: 'David Mugisha' } },
  ];

  return (
    <div className="container-page py-6">
      <h1 className="text-3xl font-extrabold">My passes</h1>
      <p className="mt-1 max-w-prose text-sm text-mute">
        Passes are saved on this phone, so they open even with no signal at the gate.
      </p>
      <div className="mt-6 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
        {passes.map(({ e, athlete }) => (
          <QrPass
            key={e.id + athlete.id}
            pass={{ eventTitle: e.title, athleteName: athlete.name, startsAt: e.startsAt, venue: e.venue, token: makePassToken(e.id, athlete.id) }}
          />
        ))}
      </div>
      <Link href="/events" className={buttonClass('outline', 'md', 'mt-8')}>Find more events</Link>
    </div>
  );
}
