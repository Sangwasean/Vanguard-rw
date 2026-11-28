'use client';

import { useMemo, useState } from 'react';
import type { EventItem, SportKey } from '@/lib/types';
import { ORG_TYPE_LABEL, orgEvents, orgRosterCount, type Org, type OrgType } from '@/lib/orgs';
import { SPORT_CONFIG, SPORT_KEYS } from '@/lib/sports';
import { provinceNames } from '@/lib/geo';
import { buttonClass } from '@/lib/ui';
import { OrgCard } from './OrgCard';
import { SelectField } from '@/components/ui/SelectField';
import { PageHeader } from '@/components/layout/PageHeader';
import { Building2 } from 'lucide-react';

export function OrgDirectory({ orgs, events }: { orgs: Org[]; events: EventItem[] }) {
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
    <div className="container-page py-8 pb-10">
      <PageHeader icon={Building2} title="Academies, clubs and federations" description="Find a place to train. Verified organisations have been checked by Vanguard." className="mb-2" />

      <form className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-4" onSubmit={(e) => e.preventDefault()} aria-label="Filter organisations">
        <div>
          <label htmlFor="o-q" className="label">Name or district</label>
          <input id="o-q" type="search" className="field" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search" />
        </div>
        <SelectField id="o-type" label="Type" placeholder="All types" value={type} onValueChange={(v) => setType(v as OrgType)} options={(Object.keys(ORG_TYPE_LABEL) as OrgType[]).map((t) => ({ value: t, label: ORG_TYPE_LABEL[t] }))} />
        <SelectField id="o-sport" label="Sport" placeholder="All sports" value={sport} onValueChange={(v) => setSport(v as SportKey)} options={SPORT_KEYS.map((k) => ({ value: k, label: SPORT_CONFIG[k].label }))} />
        <SelectField id="o-prov" label="Province" placeholder="All of Rwanda" value={province} onValueChange={setProvince} options={provinceNames.map((p) => ({ value: p, label: p }))} />
      </form>

      <p className="mt-4 text-sm font-medium text-mute" aria-live="polite">{rows.length} {rows.length === 1 ? 'organisation' : 'organisations'}</p>

      {rows.length === 0 ? (
        <div className="panel mt-3 p-8 text-center">
          <p className="font-semibold">No organisations match.</p>
          <button type="button" onClick={reset} className={buttonClass('primary', 'md', 'mt-3')}>Clear filters</button>
        </div>
      ) : (
        <div className="mt-3 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {rows.map((o) => <OrgCard key={o.slug} org={o} athleteCount={orgRosterCount(o)} eventCount={orgEvents(o, events).length} />)}
        </div>
      )}
    </div>
  );
}
