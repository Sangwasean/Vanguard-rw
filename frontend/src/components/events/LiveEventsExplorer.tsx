'use client';

import { useEffect, useState } from 'react';
import { getLiveEvents, type ApiEvent } from '@/lib/api-events';
import { buttonClass } from '@/lib/ui';
import { EventsExplorer } from './EventsExplorer';

/** Loads upcoming events from the API in the browser, so the page never depends on the API at build time. */
export function LiveEventsExplorer() {
  const [events, setEvents] = useState<ApiEvent[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [retry, setRetry] = useState(0);

  useEffect(() => {
    let active = true;
    setFailed(false);
    getLiveEvents()
      .then((list) => {
        if (active) setEvents(list);
      })
      .catch(() => {
        if (active) setFailed(true);
      });
    return () => {
      active = false;
    };
  }, [retry]);

  if (failed) {
    return (
      <div className="container-page py-10">
        <div role="alert" className="panel mx-auto max-w-xl p-6 text-center">
          <p className="font-semibold">Could not load events.</p>
          <p className="mt-1 text-sm text-mute">Check your connection and try again.</p>
          <button type="button" onClick={() => setRetry((n) => n + 1)} className={buttonClass('primary', 'md', 'mt-4')}>Try again</button>
        </div>
      </div>
    );
  }

  if (!events) {
    return <div className="container-page py-10 text-mute" role="status">Loading events…</div>;
  }

  return <EventsExplorer events={events} />;
}
