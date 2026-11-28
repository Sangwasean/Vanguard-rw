'use client';

import { ShieldCheck } from 'lucide-react';
import type { ChildOption } from '@/lib/types';
import { useSession } from '@/lib/session';
import { useStoredState } from '@/lib/use-stored-state';
import { Toggle } from './Toggle';

interface AthletePrivacy { discoverable: boolean; allowRequests: boolean; showSchool: boolean; locationDetail: 'district' | 'sector' }
const DEFAULT_ATHLETE: AthletePrivacy = { discoverable: true, allowRequests: true, showSchool: false, locationDetail: 'district' };

function GuardianPrivacy({ kids }: { kids: ChildOption[] }) {
  const { user } = useSession();
  const [map, setMap] = useStoredState<Record<string, AthletePrivacy>>(`vanguard:settings:privacy:${user.id}`, {});
  const get = (id: string) => ({ ...DEFAULT_ATHLETE, ...map[id] });
  const set = (id: string, patch: Partial<AthletePrivacy>) => setMap((m) => ({ ...m, [id]: { ...get(id), ...patch } })); // PATCH /athletes/:id privacy

  return (
    <div className="space-y-4">
      {kids.map((k) => {
        const p = get(k.id);
        return (
          <fieldset key={k.id} className="rounded-xl border border-line p-4">
            <legend className="px-1 font-display text-lg font-bold">{k.name} <span className="font-sans text-sm font-normal text-mute">age {k.age}</span></legend>
            <div className="divide-y divide-line">
              <Toggle label="Show in talent search" description="Verified scouts and coaches can find this profile. Turn off to share it only by link." checked={p.discoverable} onChange={(v) => set(k.id, { discoverable: v })} />
              <Toggle label="Accept requests to make contact" description="When off, scouts cannot ask to message. Existing chats stay open." checked={p.allowRequests} onChange={(v) => set(k.id, { allowRequests: v })} />
              <Toggle label="Show the school name" description="Off by default." checked={p.showSchool} onChange={(v) => set(k.id, { showSchool: v })} />
              {k.age < 18 && (
                <Toggle label="You approve every contact" description="Always on for athletes under 18. This cannot be turned off." checked disabled onChange={() => {}} />
              )}
              <fieldset className="py-3">
                <legend className="font-semibold">How exact is the location?</legend>
                <div className="mt-2 flex flex-wrap gap-2">
                  {(['district', 'sector'] as const).map((opt) => (
                    <label key={opt} className={`inline-flex min-h-[44px] cursor-pointer items-center gap-2 rounded-lg border px-4 text-sm font-semibold ${p.locationDetail === opt ? 'border-pitch bg-pitch text-white' : 'border-line bg-white'}`}>
                      <input type="radio" className="sr-only" name={`loc-${k.id}`} checked={p.locationDetail === opt} onChange={() => set(k.id, { locationDetail: opt })} />
                      {opt === 'district' ? 'District only' : 'District and sector'}
                    </label>
                  ))}
                </div>
                <p className="mt-1 text-xs text-mute">Cell and street are never shown.</p>
              </fieldset>
            </div>
            <p className="mt-3 rounded-lg bg-chalk p-3 text-sm">
              <span className="font-semibold">Scouts will see:</span> name, age, {p.locationDetail === 'sector' ? 'district and sector' : 'district'}, sports, stats, videos and milestones{p.showSchool ? ', school' : ''}.
              They will <span className="font-semibold">not</span> see the exact date of birth, phone number or your details.
            </p>
          </fieldset>
        );
      })}
    </div>
  );
}

function ScoutPrivacy() {
  const { user } = useSession();
  const [s, setS] = useStoredState(`vanguard:settings:scout:${user.id}`, { showOrg: true });
  return (
    <div className="divide-y divide-line">
      <Toggle label="Show my organisation on requests" description={`Guardians see "${user.org ?? 'your organisation'}" next to your name. Most guardians say yes faster when they can see this.`} checked={s.showOrg} onChange={(v) => setS({ showOrg: v })} />
      <Toggle label="Show my verified badge" description="Always on. Guardians must be able to see that an admin checked your credentials." checked disabled onChange={() => {}} />
    </div>
  );
}

export function PrivacySection({ kids }: { kids: ChildOption[] }) {
  const { user } = useSession();
  return (
    <section id="privacy" aria-labelledby="privacy-h" className="panel p-4">
      <h2 id="privacy-h" className="flex items-center gap-2 text-xl font-bold"><ShieldCheck className="h-5 w-5 text-pitch" aria-hidden="true" />Privacy and visibility</h2>
      <div className="mt-3">
        {user.role === 'GUARDIAN' && <GuardianPrivacy kids={kids} />}
        {user.role === 'SCOUT' && <ScoutPrivacy />}
        {user.role !== 'GUARDIAN' && user.role !== 'SCOUT' && (
          <p className="rounded-lg bg-chalk p-4 text-sm text-mute">Your organisation page is public. Edit its details from your dashboard. Athlete privacy is controlled by each athlete&apos;s guardian.</p>
        )}
      </div>
    </section>
  );
}