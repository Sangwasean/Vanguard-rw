'use client';

import dynamic from 'next/dynamic';

/** Leaflet needs the browser, so it is loaded only on the client. */
export const LocationMapPicker = dynamic(() => import('./LocationMapPickerInner'), {
  ssr: false,
  loading: () => <div className="flex h-full items-center justify-center rounded-xl bg-pitch-soft text-sm text-mute">Loading map...</div>,
});