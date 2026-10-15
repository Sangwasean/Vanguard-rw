'use client';

import { Check } from 'lucide-react';
import type { SportKey } from '@/lib/types';
import { SPORT_CONFIG, SPORT_KEYS } from '@/lib/sports';
import { emptySportDraft, fid, type StepProps } from '@/lib/wizard';
import { cn } from '@/lib/utils';

export function StepSports({ d, errors, update }: StepProps) {
  function toggle(sport: SportKey) {
    const on = d.sports.includes(sport);
    const sports = on ? d.sports.filter((s) => s !== sport) : [...d.sports, sport];
    const details = { ...d.details };
    if (!on && !details[sport]) details[sport] = emptySportDraft(sport);
    const primary = sports.includes(d.primary as SportKey) ? d.primary : sports[0] ?? '';
    update({ sports, details, primary });
  }

  return (
    <div className="space-y-6">
      <fieldset>
        <legend className="label">Which sports does the athlete play?</legend>
        <p className="mb-3 text-sm text-mute">Choose every sport you want scouts to see. You can add more later.</p>
        <div id={fid('sports')} tabIndex={-1} className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
          {SPORT_KEYS.map((k) => {
            const on = d.sports.includes(k);
            return (
              <label key={k} className={cn('relative flex min-h-[72px] cursor-pointer flex-col justify-center rounded-xl border p-3', on ? 'border-pitch bg-pitch-soft ring-1 ring-pitch' : 'border-line bg-white hover:bg-pitch-soft')}>
                <input type="checkbox" checked={on} onChange={() => toggle(k)} className="peer sr-only" />
                <span className="font-display text-lg font-bold">{SPORT_CONFIG[k].label}</span>
                {on && <Check className="absolute right-2 top-2 h-4 w-4 text-pitch" aria-hidden="true" />}
                <span className="absolute inset-0 rounded-xl peer-focus-visible:outline peer-focus-visible:outline-[3px] peer-focus-visible:outline-offset-2 peer-focus-visible:outline-lake" aria-hidden="true" />
              </label>
            );
          })}
        </div>
        {errors.sports && <p role="alert" className="mt-2 text-sm font-medium text-danger">{errors.sports}</p>}
      </fieldset>

      {d.sports.length > 1 && (
        <fieldset>
          <legend className="label">Main sport</legend>
          <p className="mb-3 text-sm text-mute">This one is shown first on the portfolio.</p>
          <div id={fid('primary')} tabIndex={-1} className="flex flex-wrap gap-2">
            {d.sports.map((k) => (
              <label key={k} className={cn('inline-flex min-h-[44px] cursor-pointer items-center gap-2 rounded-lg border px-4 text-sm font-semibold', d.primary === k ? 'border-pitch bg-pitch text-white' : 'border-line bg-white')}>
                <input type="radio" name="primary-sport" checked={d.primary === k} onChange={() => update({ primary: k })} className="sr-only" />
                {SPORT_CONFIG[k].label}
              </label>
            ))}
          </div>
          {errors.primary && <p role="alert" className="mt-2 text-sm font-medium text-danger">{errors.primary}</p>}
        </fieldset>
      )}
    </div>
  );
}
