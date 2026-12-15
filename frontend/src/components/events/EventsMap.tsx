'use client';

import Link from 'next/link';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { MapContainer, Marker, Popup, TileLayer } from 'react-leaflet';
import type { EventItem } from '@/lib/types';
import { EVENT_TYPE_LABEL } from '@/lib/events';
import { formatDate } from '@/lib/utils';

const RWANDA_CENTER: [number, number] = [-1.94, 29.87];

const pin = (type: string) =>
  L.divIcon({
    className: '',
    html: `<span class="event-pin" data-type="${type}"></span>`,
    iconSize: [22, 22],
    iconAnchor: [11, 22],
    popupAnchor: [0, -22],
  });

/** Loaded with next/dynamic (ssr: false) because Leaflet needs the browser. */
export default function EventsMap({
  events, center, zoom = 8,
}: {
  events: EventItem[];
  center?: [number, number];
  zoom?: number;
}) {
  return (
    <MapContainer
      center={center ?? RWANDA_CENTER}
      zoom={zoom}
      scrollWheelZoom={false}
      className="h-full w-full rounded-xl"
    >
      <TileLayer
        attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
        url="https://tile.openstreetmap.org/{z}/{x}/{y}.png"
        // The site sends no Referer by default; OpenStreetMap refuses tiles without one, so tiles send the site origin.
        referrerPolicy="strict-origin-when-cross-origin"
      />
      {events.map((e) => e.lat === null || e.lng === null ? null : (
        <Marker key={e.id} position={[e.lat, e.lng]} icon={pin(e.type)}>
          <Popup>
            <p className="m-0 font-semibold">{e.title}</p>
            <p className="m-0 text-xs">{EVENT_TYPE_LABEL[e.type]}, {formatDate(e.startsAt)}</p>
            <p className="m-0 text-xs">{e.venue}, {e.district}</p>
            <Link href={`/events/${e.id}`} className="text-sm font-semibold text-pitch-dark underline">View and register</Link>
          </Popup>
        </Marker>
      ))}
    </MapContainer>
  );
}
