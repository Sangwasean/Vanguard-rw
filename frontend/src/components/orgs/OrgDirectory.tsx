'use client';

import { useMemo, useState } from 'react';
import type { Athlete, EventItem, SportKey } from '@/lib/types';
import { ORG_TYPE_LABEL, orgEvents, orgRoster, type Org, type OrgType } from '@/lib/orgs';
import { SPORT_CONFIG, SPORT_KEYS } from '@/lib/sports';
import { provinceNames } from '@/lib/geo';
import { buttonClass } from '@/lib/ui';
import { OrgCard } from './OrgCard';

export function OrgDirectory({ orgs, athletes, events }: { orgs: Org[]; athletes: Athlete[]; events: EventItem[] }) {
  const [q, setQ] = useState('');
  const [type, setType] = useState<OrgType | ''>('');
  const [sport, setSport] = useState<SportKey | ''>('');
  const [province, setProvince] = useState('');

  const rows = useMemo(() => {
    const needle = q.trim().toLowerCase();
    return orgs
      .filter((o) =>
        (!needle || o.name.toLowerCase().includes(needle) || o.district.toLowerCase().includes(needle)) &&
        (!type || o.type === type) &&
        (!sport || o.sports.includes(sport)) &&
        (!province || o.province === province)
      )
      .sort((a, b) => Number(b.verified) - Number(a.verified) || b.followers - a.followers);
  }, [orgs, q, type, sport, province]);

  const reset = () => { setQ(''); setType(''); setSport(''); setProvince(''); };

  return (
    <div className="container-page py-6 pb-10">
      <h1 className="text-3xl font-extrabold">Academies, clubs and federations</h1>
      <p className="mt-1 max-w-prose text-sm text-mute">Find a place to train. Verified organisations have been checked by Vanguard.</p>

      <form className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-4" onSubmit={(e) => e.preventDefault()} aria-label="Filter organisations">
        <div>
          <label htmlFor="o-q" className="label">Name or district</label>
          <input id="o-q" type="search" className="field" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search" />
        </div>
        <div>
          <label htmlFor="o-type" className="label">Type</label>
          <select id="o-type" className="field" value={type} onChange={(e) => setType(e.target.value as OrgType | '')}>
            <option value="">All types</option>
            {(Object.keys(ORG_TYPE_LABEL) as OrgType[]).map((t) => <option key={t} value={t}>{ORG_TYPE_LABEL[t]}</option>)}
          </select>
        </div>
        <div>
          <label htmlFor="o-sport" className="label">Sport</label>
          <select id="o-sport" className="field" value={sport} onChange={(e) => setSport(e.target.value as SportKey | '')}>
            <option value="">All sports</option>
            {SPORT_KEYS.map((k) => <option key={k} value={k}>{SPORT_CONFIG[k].label}</option>)}
          </select>
        </div>
        <div>
          <label htmlFor="o-prov" className="label">Province</label>
          <select id="o-prov" className="field" value={province} onChange={(e) => setProvince(e.target.value)}>
            <option value="">All of Rwanda</option>
            {provinceNames.map((p) => <option key={p}>{p}</option>)}
          </select>
        </div>
      </form>

      <p className="mt-4 text-sm font-medium text-mute" aria-live="polite">{rows.length} {rows.length === 1 ? 'organisation' : 'organisations'}</p>

      {rows.length === 0 ? (
        <div className="panel mt-3 p-8 text-center">
          <p className="font-semibold">No organisations match.</p>
          <button type="button" onClick={reset} className={buttonClass('primary', 'md', 'mt-3')}>Clear filters</button>
        </div>
      ) : (
        <div className="mt-3 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {rows.map((o) => <OrgCard key={o.slug} org={o} athleteCount={orgRoster(o, athletes).length} eventCount={orgEvents(o, events).length} />)}
        </div>
      )}
    </div>
  );
}