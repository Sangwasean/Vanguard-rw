import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { CalendarDays, MapPin, Users, Wallet } from 'lucide-react';
import { getEvent, getEvents, getMyChildren } from '@/lib/api';
import { EVENT_TYPE_LABEL, spotsLeft } from '@/lib/events';
import { SPORT_CONFIG } from '@/lib/sports';
import { formatDate, formatRwf } from '@/lib/utils';
import { Chip } from '@/components/ui/Chip';
import { RegisterPanel } from '@/components/events/RegisterPanel';
import { EventLocationMap } from '@/components/events/EventLocationMap';

type Props = { params: { id: string } };

export async function generateStaticParams() {
  return (await getEvents()).map((e) => ({ id: e.id }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const e = await getEvent(params.id);
  return { title: e ? e.title : 'Event not found', description: e?.description };
}

export default async function EventPage({ params }: Props) {
  const event = await getEvent(params.id);
  if (!event) notFound();
  const kids = await getMyChildren();
  const left = spotsLeft(event);
  const fill = Math.round((event.registered / event.capacity) * 100);

  return (
    <div className="container-page py-6">
      <div className="mb-3 flex flex-wrap gap-2">
        <Chip tone="green">{SPORT_CONFIG[event.sport].label}</Chip>
        <Chip tone="neutral">{EVENT_TYPE_LABEL[event.type]}</Chip>
      </div>
      <h1 className="text-3xl font-extrabold leading-tight sm:text-4xl">{event.title}</h1>
      <p className="mt-1 text-mute">Hosted by {event.host}</p>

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
              <div><dt className="text-xs text-mute">Where</dt><dd className="font-semibold">{event.venue}</dd><dd className="text-sm text-mute">{event.sector}, {event.district}, {event.province}</dd></div>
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

          <div>
            <div className="mb-1 flex justify-between text-sm">
              <span className="font-medium">{event.registered} of {event.capacity} spots taken</span>
              <span className="text-mute">{left === 0 ? 'Full' : `${left} left`}</span>
            </div>
            <div className="h-2 overflow-hidden rounded-full bg-line" role="progressbar" aria-valuenow={fill} aria-valuemin={0} aria-valuemax={100} aria-label="Spots taken">
              <div className="h-full bg-pitch" style={{ width: `${fill}%` }} />
            </div>
          </div>

          <div className="h-72 overflow-hidden rounded-xl border border-line">
            <EventLocationMap event={event} />
          </div>
        </div>

        <aside>
          <RegisterPanel event={event} kids={kids} />
        </aside>
      </div>
    </div>
  );
}
