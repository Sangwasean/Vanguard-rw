'use client';

import { RotateCcw } from 'lucide-react';
import { emptyFilters, type Filters } from '@/lib/discover';
import { SPORT_CONFIG, SPORT_KEYS } from '@/lib/sports';
import type { SportKey } from '@/lib/types';
import { LocationPicker } from '@/components/geo/LocationPicker';
import { cn } from '@/lib/utils';
import { SelectField } from '@/components/ui/SelectField';

const num = (v: string): number | '' => (v === '' ? '' : Number(v));

/** `showPhysical` is off for live search until the API stores height and jump measurements. */
export function FilterBar({ filters, onChange, showPhysical = true }: { filters: Filters; onChange: (f: Filters) => void; showPhysical?: boolean }) {
  const set = <K extends keyof Filters>(key: K, value: Filters[K]) => onChange({ ...filters, [key]: value });
  const positions = filters.sport ? SPORT_CONFIG[filters.sport].positions : [];

  return (
    <form className="space-y-5" onSubmit={(e) => e.preventDefault()} aria-label="Talent filters">
      <div>
        <label htmlFor="f-query" className="label">Name</label>
        <input id="f-query" className="field" type="search" placeholder="Search by name" value={filters.query} onChange={(e) => set('query', e.target.value)} />
      </div>

      <SelectField id="f-sport" label="Sport" placeholder="All sports" value={filters.sport} onValueChange={(sport) => onChange({ ...filters, sport: sport as SportKey, positions: [] })} options={SPORT_KEYS.map((k) => ({ value: k, label: SPORT_CONFIG[k].label }))} />

      <div>
        <SelectField
          id="f-sort"
          label="Sort by"
          value={filters.sort === 'rating' && filters.sport ? 'rating' : 'default'}
          onValueChange={(value) => onChange({ ...filters, sort: value === 'rating' ? 'rating' : '' })}
          disabled={!filters.sport}
          options={[{ value: 'default', label: 'Verified first, youngest first' }, { value: 'rating', label: 'Best verified rating' }]}
        />
        {!filters.sport && <p className="mt-1 text-xs text-mute">Choose a sport to sort by rating.</p>}
      </div>

      {positions.length > 0 && (
        <fieldset>
          <legend className="label">Position</legend>
          <div className="flex flex-wrap gap-2">
            {positions.map((p) => {
              const on = filters.positions.includes(p.code);
              return (
                <button
                  key={p.code}
                  type="button"
                  title={p.label}
                  aria-pressed={on}
                  onClick={() => set('positions', on ? filters.positions.filter((c) => c !== p.code) : [...filters.positions, p.code])}
                  className={cn('min-h-[36px] rounded-md px-2.5 text-sm font-semibold ring-1', on ? 'bg-pitch text-white ring-pitch' : 'bg-white ring-line')}
                >
                  {p.code}
                </button>
              );
            })}
          </div>
        </fieldset>
      )}

      <fieldset>
        <legend className="label">Age</legend>
        <div className="grid grid-cols-2 gap-3">
          <input aria-label="Minimum age" className="field" type="number" inputMode="numeric" min={8} max={25} placeholder="From" value={filters.ageMin} onChange={(e) => set('ageMin', num(e.target.value))} />
          <input aria-label="Maximum age" className="field" type="number" inputMode="numeric" min={8} max={25} placeholder="To" value={filters.ageMax} onChange={(e) => set('ageMax', num(e.target.value))} />
        </div>
      </fieldset>

      <LocationPicker
        idPrefix="filter"
        value={{ province: filters.province, district: filters.district, sector: filters.sector }}
        onChange={(v) => onChange({ ...filters, ...v })}
      />

      {showPhysical && <fieldset>
        <legend className="label">Physical attributes</legend>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label htmlFor="f-height" className="mb-1 block text-xs text-mute">Min height (cm)</label>
            <input id="f-height" className="field" type="number" inputMode="numeric" placeholder="e.g. 190" value={filters.minHeight} onChange={(e) => set('minHeight', num(e.target.value))} />
          </div>
          <div>
            <label htmlFor="f-jump" className="mb-1 block text-xs text-mute">Min jump (cm)</label>
            <input id="f-jump" className="field" type="number" inputMode="numeric" placeholder="e.g. 60" value={filters.minJump} onChange={(e) => set('minJump', num(e.target.value))} />
          </div>
        </div>
      </fieldset>}

      <label className="flex min-h-[44px] items-center gap-3 text-sm font-medium">
        <input type="checkbox" className="h-5 w-5 accent-[#1D6B45]" checked={filters.verifiedOnly} onChange={(e) => set('verifiedOnly', e.target.checked)} />
        Show ID-verified athletes only
      </label>

      <button type="button" onClick={() => onChange(emptyFilters)} className="inline-flex min-h-[44px] items-center gap-2 text-sm font-semibold text-lake hover:underline">
        <RotateCcw className="h-4 w-4" aria-hidden="true" />
        Clear all filters
      </button>
    </form>
  );
}
