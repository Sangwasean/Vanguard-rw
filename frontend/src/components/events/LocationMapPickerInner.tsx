'use client';

import { useEffect } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { MapContainer, Marker, TileLayer, useMap, useMapEvents } from 'react-leaflet';

const pin = L.divIcon({
  className: '',
  html: '<span class="event-pin" data-type="TRYOUT"></span>',
  iconSize: [22, 22],
  iconAnchor: [11, 22],
});

function Clicker({ onPick }: { onPick: (lat: number, lng: number) => void }) {
  useMapEvents({ click: (e) => onPick(e.latlng.lat, e.latlng.lng) });
  return null;
}

function Focus({ target }: { target: [number, number] | null }) {
  const map = useMap();
  useEffect(() => {
    if (target) map.setView(target, Math.max(map.getZoom(), 12));
  }, [target, map]);
  return null;
}

export default function LocationMapPickerInner({
  value, onChange, focus,
}: {
  value: { lat: number; lng: number } | null;
  onChange: (lat: number, lng: number) => void;
  focus: [number, number] | null;
}) {
  return (
    <MapContainer center={[-1.94, 29.87]} zoom={8} scrollWheelZoom={false} className="h-full w-full rounded-xl">
      <TileLayer
        attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
        url="https://tile.openstreetmap.org/{z}/{x}/{y}.png"
        // The site sends no Referer by default; OpenStreetMap refuses tiles without one, so tiles send the site origin.
        referrerPolicy="strict-origin-when-cross-origin"
      />
      <Clicker onPick={onChange} />
      <Focus target={focus} />
      {value && (
        <Marker
          position={[value.lat, value.lng]}
          icon={pin}
          draggable
          eventHandlers={{
            dragend: (e) => {
              const p = (e.target as L.Marker).getLatLng();
              onChange(p.lat, p.lng);
            },
          }}
        />
      )}
    </MapContainer>
  );
}