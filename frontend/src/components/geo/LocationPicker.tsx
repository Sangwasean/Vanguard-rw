'use client';

import { districtsOf, provinceNames, sectorsOf } from '@/lib/geo';

export interface LocationValue { province: string; district: string; sector: string }

/** Province -> District -> Sector. Each level resets the ones below it. */
export function LocationPicker({
  value, onChange, idPrefix = 'loc', allowAny = true,
}: {
  value: LocationValue;
  onChange: (v: LocationValue) => void;
  idPrefix?: string;
  allowAny?: boolean;
}) {
  const districts = districtsOf(value.province);
  const sectors = sectorsOf(value.province, value.district);
  const any = allowAny ? <option value="">Any</option> : <option value="">Select</option>;

  return (
    <div className="grid gap-3">
      <div>
        <label htmlFor={`${idPrefix}-province`} className="label">Province</label>
        <select
          id={`${idPrefix}-province`}
          className="field"
          value={value.province}
          onChange={(e) => onChange({ province: e.target.value, district: '', sector: '' })}
        >
          {any}
          {provinceNames.map((p) => <option key={p}>{p}</option>)}
        </select>
      </div>
      <div>
        <label htmlFor={`${idPrefix}-district`} className="label">District</label>
        <select
          id={`${idPrefix}-district`}
          className="field"
          value={value.district}
          disabled={!value.province}
          onChange={(e) => onChange({ ...value, district: e.target.value, sector: '' })}
        >
          {any}
          {districts.map((d) => <option key={d.name}>{d.name}</option>)}
        </select>
      </div>
      <div>
        <label htmlFor={`${idPrefix}-sector`} className="label">Sector</label>
        <select
          id={`${idPrefix}-sector`}
          className="field"
          value={value.sector}
          disabled={!value.district || sectors.length === 0}
          onChange={(e) => onChange({ ...value, sector: e.target.value })}
        >
          {any}
          {sectors.map((s) => <option key={s}>{s}</option>)}
        </select>
        {value.district && sectors.length === 0 && (
          <p className="mt-1 text-xs text-mute">Sectors for this district load from the server once connected.</p>
        )}
      </div>
    </div>
  );
}
