'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { AuthApiError } from '@/lib/auth';
import {
  attendeesCacheKey,
  checkInPass,
  getEventAttendees,
  getLiveEvent,
  readCache,
  syncCheckIns,
  undoCheckIn,
  writeCache,
  type ApiAttendee,
  type ApiEvent,
} from '@/lib/api-events';
import type { CheckinRecord } from '@/lib/checkin';
import { useSession } from '@/lib/session';
import { buttonClass } from '@/lib/ui';
import { CheckinClient, type LiveCheckinHooks } from './CheckinClient';

interface GateList {
  event: ApiEvent;
  attendees: ApiAttendee[];
  savedAt: string;
}

/**
 * Check-in for a real event. The event and gate list are cached on the phone, so the gate keeps working
 * if the signal drops; check-ins sync to the server when it returns.
 */
export function LiveCheckin({ eventId }: { eventId: string }) {
  const { accessToken, ready } = useSession();
  const [gate, setGate] = useState<GateList | null>(null);
  const [state, setState] = useState<'loading' | 'ready' | 'forbidden' | 'missing' | 'failed'>('loading');
  const [fromCache, setFromCache] = useState(false);
  const cacheKey = attendeesCacheKey(eventId);

  useEffect(() => {
    if (!ready || !accessToken) return;
    let active = true;
    const cached = readCache<GateList>(cacheKey);

    Promise.all([getLiveEvent(eventId, accessToken), getEventAttendees(accessToken, eventId)])
      .then(([event, attendees]) => {
        if (!active) return;
        const fresh = { event, attendees, savedAt: new Date().toISOString() };
        writeCache(cacheKey, fresh);
        setGate(fresh);
        setFromCache(false);
        setState('ready');
      })
      .catch((cause) => {
        if (!active) return;
        if (cause instanceof AuthApiError && cause.status === 403) return setState('forbidden');
        if (cause instanceof AuthApiError && cause.status === 404) return setState('missing');
        if (cached) {
          setGate(cached);
          setFromCache(true);
          setState('ready');
        } else {
          setState('failed');
        }
      });
    return () => {
      active = false;
    };
  }, [ready, accessToken, eventId, cacheKey]);

  const hooks = useMemo<LiveCheckinHooks | undefined>(() => {
    if (!gate || !accessToken) return undefined;
    const initialRecords: Record<string, CheckinRecord> = Object.fromEntries(
      gate.attendees
        .filter((a) => a.checkedInAt)
        .map((a) => [a.id, { attendeeId: a.id, at: a.checkedInAt!, synced: true, method: a.checkInMethod ?? 'scan' }]),
    );

    return {
      initialRecords,
      sync: async (pending) => {
        const results = await syncCheckIns(
          accessToken,
          eventId,
          pending.map((r) => ({ registrationId: r.attendeeId, at: r.at, method: r.method })),
        );
        // A pass the server no longer knows (cancelled registration) is dropped from the queue as well
        return results.map((r) => r.registrationId);
      },
      undo: (attendeeId) => undoCheckIn(accessToken, eventId, attendeeId),
      lookup: async (raw) => {
        const text = raw.trim();
        const scan = text.startsWith('VANGUARD.') ? { token: text } : text.length === 6 ? { code: text } : null;
        if (!scan) return null;
        try {
          const { data } = await checkInPass(accessToken, eventId, scan);
          return { attendee: data, at: data.checkedInAt ?? new Date().toISOString() };
        } catch {
          return null;
        }
      },
    };
  }, [gate, accessToken, eventId]);

  if (!ready || (accessToken && state === 'loading')) {
    return <p className="text-mute" role="status">Loading the gate list…</p>;
  }

  if (!accessToken) {
    return (
      <div className="panel mx-auto max-w-xl p-6 text-center">
        <p>Sign in with the organiser account to open check-in.</p>
        <Link href="/login" className={buttonClass('primary', 'md', 'mt-4')}>Sign in</Link>
      </div>
    );
  }

  if (state === 'forbidden') {
    return <p className="panel mx-auto max-w-xl p-6 text-center">Only this event’s organiser can open check-in.</p>;
  }

  if (state === 'missing') {
    return <p className="panel mx-auto max-w-xl p-6 text-center">This event was not found.</p>;
  }

  if (state === 'failed' || !gate || !hooks) {
    return <p className="panel mx-auto max-w-xl p-6 text-center" role="alert">Could not load the gate list. Connect once to download it, then check-in works offline.</p>;
  }

  return (
    <>
      {fromCache && (
        <p className="mx-auto mb-4 max-w-3xl rounded-lg bg-sun-soft p-3 text-sm" role="status">
          Offline: using the gate list saved at {new Date(gate.savedAt).toLocaleTimeString('en-GB', { timeZone: 'Africa/Kigali', hour: '2-digit', minute: '2-digit' })}. Registrations made since then are not on it.
        </p>
      )}
      <CheckinClient key={gate.savedAt} event={gate.event} attendees={gate.attendees} live={hooks} />
    </>
  );
}
