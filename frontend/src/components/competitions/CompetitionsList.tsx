'use client';

import { useEffect, useState, type FormEvent } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Medal } from 'lucide-react';
import { createCompetition, FORMATS, listCompetitions, type CompetitionFormat, type CompetitionSummary } from '@/lib/api-competitions';
import { getMyOrganizations } from '@/lib/api-orgs';
import { getPublicOrganizations } from '@/lib/api-public';
import { AuthApiError } from '@/lib/auth';
import type { Org } from '@/lib/orgs';
import { apiRole, useSession } from '@/lib/session';
import { SPORT_CONFIG, SPORT_KEYS } from '@/lib/sports';
import type { SportKey } from '@/lib/types';
import { buttonClass } from '@/lib/ui';
import { PageHeader } from '@/components/layout/PageHeader';

/** Every competition, with a form for organisation admins to start one. */
export function CompetitionsList() {
  const { apiUser, accessToken } = useSession();
  const role = apiRole(apiUser);
  const [sport, setSport] = useState<SportKey | ''>('');
  const [result, setResult] = useState<{ key: string; items: CompetitionSummary[] } | null>(null);
  const [error, setError] = useState('');
  const [creating, setCreating] = useState(false);

  useEffect(() => {
    let active = true;
    listCompetitions(sport || undefined)
      .then(items => { if (active) { setResult({ key: sport, items }); setError(''); } })
      .catch(() => { if (active) setError('Could not load competitions.'); });
    return () => { active = false; };
  }, [sport]);

  const items = result?.key === sport ? result.items : null;
  const canCreate = !!accessToken && (role === 'ORG_ADMIN' || role === 'SUPER_ADMIN');

  return (
    <div className="container-page py-8">
      <PageHeader
        icon={Medal}
        title="Competitions"
        description="Leagues, tournaments and cups. Tables and top scorers come from finalized match game boards."
        actions={canCreate && !creating ? <button type="button" onClick={() => setCreating(true)} className={buttonClass('primary', 'md')}>New competition</button> : undefined}
      />
      {creating && accessToken && <CreateCompetition token={accessToken} superAdmin={role === 'SUPER_ADMIN'} onCancel={() => setCreating(false)} />}
      <div className="mb-5">
        <label htmlFor="competition-sport" className="label">Sport</label>
        <select id="competition-sport" className="field w-48" value={sport} onChange={event => setSport(event.target.value as SportKey | '')}>
          <option value="">All sports</option>
          {SPORT_KEYS.map(k => <option key={k} value={k}>{SPORT_CONFIG[k].label}</option>)}
        </select>
      </div>
      {error && <p role="alert" className="text-danger">{error}</p>}
      {!items && !error && <p role="status" className="text-mute">Loading competitions…</p>}
      {items?.length === 0 && <div className="panel p-8 text-center text-mute">No competitions yet.</div>}
      <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {items?.map(competition => (
          <li key={competition.slug}>
            <Link href={`/competitions/${competition.slug}`} className="panel block h-full p-5 hover:border-pitch/40">
              <p className="text-xs font-bold uppercase tracking-wide text-pitch-dark">{competition.formatLabel} · {SPORT_CONFIG[competition.sport]?.label}{competition.ageGroup ? ` · ${competition.ageGroup}` : ''}</p>
              <h2 className="mt-1 text-lg font-bold">{competition.name}</h2>
              <p className="text-sm text-mute">Run by {competition.organization.name}</p>
              {competition.currentSeason && <p className="mt-2 text-sm">{competition.currentSeason.name} · {competition.currentSeason.teams} teams</p>}
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}

function CreateCompetition({ token, superAdmin, onCancel }: { token: string; superAdmin: boolean; onCancel: () => void }) {
  const router = useRouter();
  const [organizations, setOrganizations] = useState<Org[] | null>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    (superAdmin ? getPublicOrganizations() : getMyOrganizations(token))
      .then(orgs => { if (active) setOrganizations((orgs ?? []).filter(org => superAdmin || org.verified)); })
      .catch(() => { if (active) setError('Could not load your organisations.'); });
    return () => { active = false; };
  }, [token, superAdmin]);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    setError('');
    try {
      const created = await createCompetition(token, {
        name: String(form.get('name')).trim(),
        sport: String(form.get('sport')) as SportKey,
        format: String(form.get('format')) as CompetitionFormat,
        age_group: String(form.get('age_group') ?? '').trim() || undefined,
        organization: String(form.get('organization')),
        description: String(form.get('description') ?? '').trim() || undefined,
      });
      router.push(`/competitions/${created.slug}`);
    } catch (cause) {
      setError(cause instanceof AuthApiError ? cause.message : 'Could not create the competition.');
    }
  }

  return (
    <form onSubmit={submit} className="panel mb-6 grid gap-3 p-5 sm:grid-cols-2" aria-label="New competition">
      <div className="sm:col-span-2">
        <label htmlFor="new-competition-name" className="label">Name</label>
        <input id="new-competition-name" name="name" className="field" minLength={3} maxLength={120} required placeholder="Kigali U17 League" />
      </div>
      <div>
        <label htmlFor="new-competition-org" className="label">Organised by</label>
        <select id="new-competition-org" name="organization" className="field" required>
          {organizations?.map(org => <option key={org.slug} value={org.slug}>{org.name}</option>)}
        </select>
        {organizations?.length === 0 && <p className="mt-1 text-xs text-mute">Your organisation must be verified first.</p>}
      </div>
      <div>
        <label htmlFor="new-competition-sport" className="label">Sport</label>
        <select id="new-competition-sport" name="sport" className="field">{SPORT_KEYS.map(k => <option key={k} value={k}>{SPORT_CONFIG[k].label}</option>)}</select>
      </div>
      <div>
        <label htmlFor="new-competition-format" className="label">Format</label>
        <select id="new-competition-format" name="format" className="field">{FORMATS.map(f => <option key={f.value} value={f.value}>{f.label}</option>)}</select>
      </div>
      <div>
        <label htmlFor="new-competition-age" className="label">Age group <span className="font-normal text-mute">(optional)</span></label>
        <input id="new-competition-age" name="age_group" className="field" maxLength={20} placeholder="U17" />
      </div>
      <div className="sm:col-span-2">
        <label htmlFor="new-competition-description" className="label">Description <span className="font-normal text-mute">(optional)</span></label>
        <textarea id="new-competition-description" name="description" rows={2} className="field py-2" maxLength={2000} />
      </div>
      {error && <p role="alert" className="text-sm text-danger sm:col-span-2">{error}</p>}
      <div className="flex gap-2 sm:col-span-2">
        <button disabled={!organizations?.length} className={buttonClass('primary', 'md')}>Create</button>
        <button type="button" onClick={onCancel} className={buttonClass('ghost', 'md')}>Cancel</button>
      </div>
    </form>
  );
}
