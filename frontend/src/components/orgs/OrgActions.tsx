'use client';

import { useState } from 'react';
import Link from 'next/link';
import { Check, Heart, LayoutDashboard } from 'lucide-react';
import type { ChildOption } from '@/lib/types';
import type { Org } from '@/lib/orgs';
import { useSession } from '@/lib/session';
import { useStoredState } from '@/lib/use-stored-state';
import { buttonClass } from '@/lib/ui';

export function OrgActions({ org, kids }: { org: Pick<Org, 'slug' | 'name' | 'type' | 'followers'>; kids: ChildOption[] }) {
  const { user, ready } = useSession();
  const [following, setFollowing] = useStoredState<boolean>(`vanguard:follow:${org.slug}`, false);
  const [athleteId, setAthleteId] = useState('');
  const [message, setMessage] = useState('');
  const [sent, setSent] = useState('');

  if (!ready) return <div className="panel h-32 animate-pulse bg-line" aria-busy="true" />;

  const canJoin = user.role === 'GUARDIAN' && org.type !== 'FEDERATION';
  const isMine = user.role === 'ORG_ADMIN' && user.org === org.name;

  function requestJoin(e: React.FormEvent) {
    e.preventDefault();
    const kid = kids.find((k) => k.id === athleteId);
    if (!kid) return;
    // Real flow: POST /orgs/:id/join-requests { athleteId, message }
    setSent(kid.name);
  }

  return (
    <div className="space-y-4">
      <div className="panel p-4">
        <button type="button" onClick={() => setFollowing((f) => !f)} aria-pressed={following} className={buttonClass(following ? 'sun' : 'primary', 'md', 'w-full')}>
          {following ? <Check className="h-4 w-4" aria-hidden="true" /> : <Heart className="h-4 w-4" aria-hidden="true" />}
          {following ? 'Following' : 'Follow'}
        </button>
        <p className="mt-2 text-center text-xs text-mute">{org.followers + (following ? 1 : 0)} followers. You see their announcements in your feed.</p>
      </div>

      {canJoin && (
        <section className="panel p-4" aria-labelledby="join-h">
          <h2 id="join-h" className="text-lg font-bold">Ask to join</h2>
          {sent ? (
            <p role="status" className="mt-2 rounded-lg bg-pitch-soft p-3 text-sm">Request sent for {sent}. {org.name} will review it and you will get a notification.</p>
          ) : (
            <form onSubmit={requestJoin} className="mt-2 space-y-3">
              <div>
                <label htmlFor="join-kid" className="label">Which athlete?</label>
                <select id="join-kid" className="field" value={athleteId} onChange={(e) => setAthleteId(e.target.value)} required>
                  <option value="">Select</option>
                  {kids.map((k) => <option key={k.id} value={k.id}>{k.name}, age {k.age}</option>)}
                </select>
              </div>
              <div>
                <label htmlFor="join-msg" className="label">Message (optional)</label>
                <textarea id="join-msg" rows={3} className="field py-2" value={message} onChange={(e) => setMessage(e.target.value)} placeholder="Experience, goals, training days that suit you" />
              </div>
              <button type="submit" disabled={!athleteId} className={buttonClass('primary', 'md', 'w-full')}>Send request</button>
              <p className="text-xs text-mute">Only a guardian can send this. The athlete appears on the roster after you confirm.</p>
            </form>
          )}
        </section>
      )}

      {isMine && (
        <div className="panel p-4">
          <p className="text-sm font-semibold">You manage this page</p>
          <div className="mt-2 flex flex-col gap-2">
            <Link href="/dashboard" className={buttonClass('outline', 'md')}><LayoutDashboard className="h-4 w-4" aria-hidden="true" />Open dashboard</Link>
            <Link href="/events/new" className={buttonClass('outline', 'md')}>Create an event</Link>
          </div>
        </div>
      )}
    </div>
  );
}