'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { cancelPass, getMyPasses, passesCacheKey, readCache, writeCache, type EventPass } from '@/lib/api-events';
import { useSession } from '@/lib/session';
import { buttonClass } from '@/lib/ui';
import { QrPass } from './QrPass';

/**
 * A signed-in guardian's passes, kept on the phone so they open with no signal at the gate.
 */
export function MyPasses() {
  const { apiUser, accessToken, ready } = useSession();
  const [passes, setPasses] = useState<EventPass[] | null>(null);
  const [offline, setOffline] = useState(false);
  const [failure, setFailure] = useState('');
  const [busyId, setBusyId] = useState('');

  const cacheKey = apiUser ? passesCacheKey(apiUser.id) : null;

  // Show the passes saved on this phone straight away (the session, and so the cache key, only exists in the browser).
  const [cacheShownFor, setCacheShownFor] = useState<string | null>(null);
  if (accessToken && cacheKey && cacheShownFor !== cacheKey) {
    setCacheShownFor(cacheKey);
    const cached = readCache<EventPass[]>(cacheKey);
    if (cached) setPasses(cached);
  }

  useEffect(() => {
    if (!accessToken || !cacheKey) return;
    let active = true;

    getMyPasses(accessToken)
      .then((live) => {
        if (!active) return;
        setPasses(live);
        setOffline(false);
        writeCache(cacheKey, live);
      })
      .catch(() => {
        if (!active) return;
        setOffline(true);
        setPasses((current) => current ?? []);
      });
    return () => {
      active = false;
    };
  }, [accessToken, cacheKey]);

  async function cancel(pass: EventPass) {
    if (!accessToken || !cacheKey || busyId) return;
    if (!window.confirm(`Cancel ${pass.athleteName}'s place at ${pass.eventTitle}?`)) return;
    setBusyId(pass.id);
    setFailure('');
    try {
      await cancelPass(accessToken, pass.id);
      const remaining = (passes ?? []).filter((p) => p.id !== pass.id);
      setPasses(remaining);
      writeCache(cacheKey, remaining);
    } catch (cause) {
      setFailure(cause instanceof Error ? cause.message : 'Could not cancel the pass.');
    } finally {
      setBusyId('');
    }
  }

  if (!ready) return <p className="mt-6 text-mute" role="status">Loading…</p>;

  if (!apiUser || !accessToken) {
    return (
      <div className="panel mt-6 max-w-xl p-6">
        <p className="font-semibold">Sign in to see your athletes’ passes</p>
        <p className="mt-1 text-sm text-mute">Passes appear here after you register an athlete for an event.</p>
        <Link href="/login" className={buttonClass('primary', 'md', 'mt-4')}>Sign in</Link>
      </div>
    );
  }

  if (passes === null) return <p className="mt-6 text-mute" role="status">Loading your passes…</p>;

  const upcoming = passes.filter((p) => new Date(p.endsAt) >= new Date());

  return (
    <>
      {offline && <p className="mt-4 rounded-lg bg-sun-soft p-3 text-sm" role="status">You are offline. Showing the passes saved on this phone.</p>}
      {failure && <p className="mt-4 rounded-lg bg-red-50 p-3 text-sm text-danger" role="alert">{failure}</p>}
      {upcoming.length === 0 ? (
        <p className="panel mt-6 p-6 text-sm text-mute">No upcoming passes. Register an athlete for an event to get one.</p>
      ) : (
        <div className="mt-6 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {upcoming.map((pass) => (
            <div key={pass.id} className="space-y-2">
              {pass.eventCancelled && <p className="rounded-lg bg-red-50 p-2 text-sm font-semibold text-danger">This event was cancelled.</p>}
              {pass.checkedInAt && <p className="rounded-lg bg-pitch-soft p-2 text-sm font-semibold text-pitch-dark">Checked in</p>}
              <QrPass pass={{ eventTitle: pass.eventTitle, athleteName: pass.athleteName, startsAt: pass.startsAt, venue: pass.venue, token: pass.token, code: pass.code }} />
              {!pass.checkedInAt && !pass.eventCancelled && new Date(pass.startsAt) > new Date() && (
                <button type="button" disabled={busyId === pass.id || offline} onClick={() => void cancel(pass)} className={buttonClass('ghost', 'sm', 'w-full')}>
                  {busyId === pass.id ? 'Cancelling…' : 'Cancel registration'}
                </button>
              )}
            </div>
          ))}
        </div>
      )}
    </>
  );
}
