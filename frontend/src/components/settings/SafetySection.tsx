'use client';

import { UserX } from 'lucide-react';
import { useSession } from '@/lib/session';
import { useStoredState } from '@/lib/use-stored-state';
import { buttonClass } from '@/lib/ui';
import { formatDate } from '@/lib/utils';

interface Blocked { id: string; name: string; org: string; at: string }
const SEED: Blocked[] = [{ id: 'b1', name: 'Tony Mugenzi', org: 'Independent', at: '2026-09-28T10:00:00+02:00' }];

export function SafetySection() {
  const { user } = useSession();
  const [blocked, setBlocked] = useStoredState<Blocked[]>(`vanguard:settings:blocked:${user.id}`, SEED);

  return (
    <section id="blocked" aria-labelledby="blocked-h" className="panel p-4">
      <h2 id="blocked-h" className="flex items-center gap-2 text-xl font-bold"><UserX className="h-5 w-5 text-pitch" aria-hidden="true" />Blocked people</h2>
      <p className="mt-1 text-sm text-mute">Blocked accounts cannot request contact, send invites or message you. They are not told.</p>
      <p className="mt-2 rounded-lg bg-pitch-soft p-3 text-sm">Requests from accounts that are not verified are always blocked automatically.</p>
      {blocked.length === 0 ? (
        <p className="mt-3 rounded-lg bg-chalk p-4 text-sm text-mute">You have not blocked anyone.</p>
      ) : (
        <ul className="mt-3 divide-y divide-line">
          {blocked.map((b) => (
            <li key={b.id} className="flex items-center justify-between gap-3 py-3">
              <div>
                <p className="font-semibold">{b.name}</p>
                <p className="text-sm text-mute">{b.org}, blocked {formatDate(b.at)}</p>
              </div>
              <button type="button" onClick={() => setBlocked((l) => l.filter((x) => x.id !== b.id))} className={buttonClass('outline', 'sm')} aria-label={`Unblock ${b.name}`}>Unblock</button>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}