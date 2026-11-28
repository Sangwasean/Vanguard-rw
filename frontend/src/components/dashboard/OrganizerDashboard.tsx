import Link from 'next/link';
import type { DashboardData } from '@/lib/dashboard-data';
import { EVENT_TYPE_LABEL, spotsLeft } from '@/lib/events';
import { buttonClass } from '@/lib/ui';
import { formatDate } from '@/lib/utils';
import { Chip } from '@/components/ui/Chip';
import { ProgressBar, Section, StatCard } from './parts';

export function OrganizerDashboard({ data }: { data: DashboardData }) {
  const events = data.events.filter((e) => data.organizer.eventIds.includes(e.id));
  const registered = events.reduce((n, e) => n + e.registered, 0);
  const capacity = events.reduce((n, e) => n + e.capacity, 0);
  const full = events.filter((e) => spotsLeft(e) === 0).length;

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard label="Live events" value={events.length} />
        <StatCard label="Athletes registered" value={registered} />
        <StatCard label="Spots in total" value={capacity} />
        <StatCard label="Events full" value={full} tone={full ? 'alert' : 'neutral'} />
      </div>

      <div className="flex flex-wrap gap-3">
        <Link href="/events/new" className={buttonClass('primary', 'md')}>Create event</Link>
        <Link href="/events" className={buttonClass('outline', 'md')}>View public listing</Link>
      </div>

      <Section id="my-ev-h" title="Your events">
        <ul className="space-y-4">
          {events.map((e) => {
            const pct = Math.round((e.registered / e.capacity) * 100);
            return (
              <li key={e.id} className="rounded-xl border border-line p-3">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <div className="mb-1 flex gap-2"><Chip tone="green">{EVENT_TYPE_LABEL[e.type]}</Chip>{spotsLeft(e) === 0 && <Chip tone="sun">Full</Chip>}</div>
                    <Link href={`/events/${e.id}`} className="font-semibold hover:underline">{e.title}</Link>
                    <p className="text-sm text-mute">{formatDate(e.startsAt, true)}, {e.venue}, {e.district}</p>
                  </div>
                  <Link href={`/events/${e.id}/checkin`} className={buttonClass('outline', 'sm')}>Open check-in</Link>
                </div>
                <div className="mt-3">
                  <div className="mb-1 flex justify-between text-xs"><span className="font-medium">{e.registered} of {e.capacity} registered</span><span className="text-mute">{pct}%</span></div>
                  <ProgressBar pct={pct} label={`${e.title} registrations`} />
                </div>
              </li>
            );
          })}
        </ul>
      </Section>

      <Section id="recent-h" title="Latest registrations">
        <ul className="divide-y divide-line">
          {data.organizer.recent.map((r) => (
            <li key={r.id} className="flex flex-wrap items-center justify-between gap-2 py-2.5 first:pt-0 last:pb-0">
              <div>
                <p className="font-medium">{r.athlete}</p>
                <p className="text-sm text-mute">{r.eventTitle}</p>
              </div>
              <Chip tone={r.status === 'CONFIRMED' ? 'green' : 'neutral'}>{r.status === 'CONFIRMED' ? 'Confirmed' : r.status === 'WAITLISTED' ? 'Waitlist' : 'Awaiting payment'}</Chip>
            </li>
          ))}
        </ul>
      </Section>
    </div>
  );
}
