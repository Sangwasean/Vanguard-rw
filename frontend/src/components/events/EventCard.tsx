import Link from 'next/link';
import { CalendarDays, MapPin, Users } from 'lucide-react';
import type { EventItem } from '@/lib/types';
import { EVENT_TYPE_LABEL, spotsLeft } from '@/lib/events';
import { SPORT_CONFIG } from '@/lib/sports';
import { formatDate, formatRwf } from '@/lib/utils';
import { Chip } from '@/components/ui/Chip';

export function EventCard({ event }: { event: EventItem }) {
  const left = spotsLeft(event);
  return (
    <article className="panel p-4">
      <div className="mb-2 flex flex-wrap gap-2">
        <Chip tone="green">{SPORT_CONFIG[event.sport].label}</Chip>
        <Chip tone={event.type === 'TOURNAMENT' ? 'sun' : 'neutral'}>{EVENT_TYPE_LABEL[event.type]}</Chip>
        {left === 0 && <Chip tone="neutral">Full, waitlist open</Chip>}
      </div>
      <h3 className="text-lg font-bold leading-snug">
        <Link href={`/events/${event.id}`} className="hover:underline">{event.title}</Link>
      </h3>
      {event.opponentOrganization && (
        <p className="mt-1 text-sm font-semibold text-pitch-dark">{event.host} vs {event.opponentOrganization.name}</p>
      )}
      <ul className="mt-3 space-y-1.5 text-sm text-mute">
        <li className="flex items-center gap-2"><CalendarDays className="h-4 w-4 shrink-0" aria-hidden="true" />{formatDate(event.startsAt, true)}</li>
        <li className="flex items-center gap-2"><MapPin className="h-4 w-4 shrink-0" aria-hidden="true" />{event.venue}, {event.district}</li>
        <li className="flex items-center gap-2">
          <Users className="h-4 w-4 shrink-0" aria-hidden="true" />
          Ages {event.minAge} to {event.maxAge}{left > 0 ? `, ${left} spots left` : ''}
        </li>
      </ul>
      <div className="mt-3 flex items-center justify-between border-t border-line pt-3">
        <span className="font-display text-lg font-bold">{formatRwf(event.feeRwf)}</span>
        <Link href={`/events/${event.id}`} className="text-sm font-semibold text-pitch-dark hover:underline">See details</Link>
      </div>
    </article>
  );
}
