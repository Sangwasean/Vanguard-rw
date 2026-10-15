'use client';

import { useState } from 'react';
import type { ChildOption, EventItem } from '@/lib/types';
import { isEligible, makePassToken, spotsLeft } from '@/lib/events';
import { buttonClass } from '@/lib/ui';
import { QrPass } from './QrPass';

export function RegisterPanel({ event, kids }: { event: EventItem; kids: ChildOption[] }) {
  const firstEligible = kids.find((k) => isEligible(event, k.age));
  const [athleteId, setAthleteId] = useState(firstEligible?.id ?? '');
  const [done, setDone] = useState(false);
  const selected = kids.find((k) => k.id === athleteId);
  const full = spotsLeft(event) === 0;

  if (done && selected) {
    return (
      <div className="space-y-3">
        <p className="rounded-lg bg-pitch-soft p-3 text-sm font-medium text-pitch-dark" role="status">
          {full ? `${selected.name} is on the waitlist. We will message you if a spot opens.` : `${selected.name} is registered.`}
        </p>
        <QrPass pass={{ eventTitle: event.title, athleteName: selected.name, startsAt: event.startsAt, venue: event.venue, token: makePassToken(event.id, selected.id) }} />
      </div>
    );
  }

  return (
    <form
      className="panel space-y-4 p-4"
      onSubmit={(e) => {
        e.preventDefault();
        if (selected) setDone(true); // POST /events/:id/register
      }}
    >
      <h2 className="text-lg font-bold">Register an athlete</h2>
      <div>
        <label htmlFor="reg-athlete" className="label">Athlete</label>
        <select id="reg-athlete" className="field" value={athleteId} onChange={(e) => setAthleteId(e.target.value)}>
          <option value="">Choose athlete</option>
          {kids.map((k) => {
            const ok = isEligible(event, k.age);
            return (
              <option key={k.id} value={k.id} disabled={!ok}>
                {k.name}, age {k.age}{ok ? '' : ` (event is for ages ${event.minAge} to ${event.maxAge})`}
              </option>
            );
          })}
        </select>
      </div>
      <button type="submit" disabled={!selected} className={buttonClass(full ? 'outline' : 'primary', 'lg', 'w-full')}>
        {full ? 'Join waitlist' : event.feeRwf > 0 ? `Register and pay ${new Intl.NumberFormat('en-US').format(event.feeRwf)} RWF` : 'Register for free'}
      </button>
      {event.feeRwf > 0 && <p className="text-xs text-mute">Mobile money payment is added in a later phase. For now the organiser confirms payment at check-in.</p>}
    </form>
  );
}
