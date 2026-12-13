import Link from 'next/link';
import { CalendarDays, MapPin, Users, Wallet } from 'lucide-react';
import type { EventItem } from '@/lib/types';
import { EVENT_TYPE_LABEL, spotsLeft } from '@/lib/events';
import { SPORT_CONFIG } from '@/lib/sports';
import { formatDate, formatRwf } from '@/lib/utils';
import { Chip } from '@/components/ui/Chip';
import { EventLocationMap } from './EventLocationMap';

/** The event page layout. `aside` holds the registration panel. */
export function EventDetail({ event, aside, notice, attendees }: { event: EventItem & { organization?: { slug: string; name: string } | null; opponentOrganization?: { slug: string; name: string } | null; organizer?: { id: string; name: string } | null }; aside: React.ReactNode; notice?: React.ReactNode; attendees?: React.ReactNode }) {
  const left = spotsLeft(event);
  const fill = event.capacity ? Math.min(100, Math.round((event.registered / event.capacity) * 100)) : 0;
  const place = [event.sector, event.district, event.province].filter(Boolean).join(', ');

  return (
    <div className="container-page py-6">
      {notice}
      <div className="mb-3 flex flex-wrap gap-2">
        <Chip tone="green">{SPORT_CONFIG[event.sport].label}</Chip>
        <Chip tone="neutral">{EVENT_TYPE_LABEL[event.type]}</Chip>
      </div>
      <h1 className="text-3xl font-extrabold leading-tight sm:text-4xl">{event.title}</h1>
      <p className="mt-1 text-mute">
        Hosted by{' '}
        {event.organization
          ? <Link href={`/orgs/${event.organization.slug}`} className="font-semibold text-lake hover:underline">{event.organization.name}</Link>
          : event.host}
        {event.organizer && (
          <>
            {' · organised by '}
            <Link href={`/organizers/${event.organizer.id}`} className="font-semibold text-lake hover:underline">{event.organizer.name}</Link>
          </>
        )}
      </p>
      {event.opponentOrganization && (
        <p className="mt-2 font-semibold">
          {event.organization?.name ?? event.host} vs {event.opponentOrganization.name}
        </p>
      )}

      <div className="mt-6 grid gap-8 lg:grid-cols-[1fr_360px]">
        <div className="min-w-0 space-y-6">
          <p className="max-w-prose leading-relaxed">{event.description}</p>

          <dl className="panel grid gap-4 p-4 sm:grid-cols-2">
            <div className="flex gap-3">
              <CalendarDays className="mt-0.5 h-5 w-5 shrink-0 text-pitch" aria-hidden="true" />
              <div><dt className="text-xs text-mute">When</dt><dd className="font-semibold">{formatDate(event.startsAt, true)}</dd><dd className="text-sm text-mute">to {formatDate(event.endsAt, true)}</dd></div>
            </div>
            <div className="flex gap-3">
              <MapPin className="mt-0.5 h-5 w-5 shrink-0 text-pitch" aria-hidden="true" />
              <div><dt className="text-xs text-mute">Where</dt><dd className="font-semibold">{event.venue}</dd><dd className="text-sm text-mute">{place}</dd></div>
            </div>
            <div className="flex gap-3">
              <Users className="mt-0.5 h-5 w-5 shrink-0 text-pitch" aria-hidden="true" />
              <div><dt className="text-xs text-mute">Ages</dt><dd className="font-semibold">{event.minAge} to {event.maxAge} years</dd></div>
            </div>
            <div className="flex gap-3">
              <Wallet className="mt-0.5 h-5 w-5 shrink-0 text-pitch" aria-hidden="true" />
              <div><dt className="text-xs text-mute">Fee</dt><dd className="font-semibold">{formatRwf(event.feeRwf)}</dd></div>
            </div>
          </dl>

          {event.type !== 'MATCH' && <div>
            <div className="mb-1 flex justify-between text-sm">
              <span className="font-medium">{event.registered} of {event.capacity} spots taken</span>
              <span className="text-mute">{left === 0 ? 'Full' : `${left} left`}</span>
            </div>
            <div className="h-2 overflow-hidden rounded-full bg-line" role="progressbar" aria-valuenow={fill} aria-valuemin={0} aria-valuemax={100} aria-label="Spots taken">
              <div className="h-full bg-pitch" style={{ width: `${fill}%` }} />
            </div>
          </div>}

          <div className="h-72 overflow-hidden rounded-xl border border-line">
            <EventLocationMap event={event} />
          </div>
        </div>

        <aside>{event.type === 'MATCH' ? <p className="panel p-4 text-sm text-mute">This is a scheduled match. Match lineups are managed by its registrars.</p> : aside}</aside>
      </div>
      {attendees}
    </div>
  );
}
