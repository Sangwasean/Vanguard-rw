'use client';

import type { SportKey } from '@/lib/types';
import { SPORT_CONFIG, SPORT_KEYS } from '@/lib/sports';
import { emptySportDraft, fid, type StepProps } from '@/lib/wizard';
import { cn } from '@/lib/utils';

export function StepSports({ d, errors, update }: StepProps) {
  function toggle(sport: SportKey) {
    const on = d.sports.includes(sport);
    const sports = on ? d.sports.filter((s) => s !== sport) : [...d.sports, sport];
    const details = { ...d.details };
    if (!on && !details[sport]) details[sport] = emptySportDraft();
    const primary = sports.includes(d.primary as SportKey) ? d.primary : sports[0] ?? '';
    update({ sports, details, primary, milestones: d.milestones.filter((milestone) => sports.includes(milestone.sport)) });
  }

  return (
    <div className="space-y-6">
      <fieldset>
        <legend className="mb-3 block text-sm font-medium text-ink">Choose the athlete’s sports</legend>
        <div id={fid('sports')} tabIndex={-1} className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
          {SPORT_KEYS.map((k) => {
            const on = d.sports.includes(k);
            return (
              <label key={k} className={cn('flex min-h-[56px] cursor-pointer items-center gap-2 rounded-xl border p-3', on ? 'border-pitch bg-pitch-soft' : 'border-line bg-white hover:bg-pitch-soft')}>
                <input type="checkbox" checked={on} onChange={() => toggle(k)} className="size-4 shrink-0 accent-pitch" />
                <span className="font-display text-base font-bold">{SPORT_CONFIG[k].label}</span>
              </label>
            );
          })}
        </div>
        {errors.sports && <p role="alert" className="mt-2 text-sm font-medium text-danger">{errors.sports}</p>}
      </fieldset>

      {d.sports.length > 1 && (
        <fieldset>
          <legend className="label">Main sport</legend>
          <div id={fid('primary')} tabIndex={-1} className="flex flex-wrap gap-2">
            {d.sports.map((k) => (
              <label key={k} className={cn('inline-flex min-h-[44px] cursor-pointer items-center gap-2 rounded-lg border px-4 text-sm font-semibold has-[:focus-visible]:outline has-[:focus-visible]:outline-[3px] has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-lake', d.primary === k ? 'border-pitch bg-pitch text-white' : 'border-line bg-white')}>
                <input type="radio" name="primary-sport" checked={d.primary === k} onChange={() => update({ primary: k })} className="size-4 accent-pitch" />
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
