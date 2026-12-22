'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { API_BASE_URL, request } from '@/lib/auth';
import type { AthleteSummary } from '@/lib/api-recruitment';
import type { Athlete } from '@/lib/types';
import { buttonClass } from '@/lib/ui';
import { fullName } from '@/lib/utils';

interface Shortlist {
  id: string;
  name: string;
  athletes: AthleteSummary[];
}

const endpoint = API_BASE_URL + '/api/v1/me/named-shortlists';

export function NamedShortlists({ token, athletes }: { token: string; athletes: Athlete[] }) {
  const [lists, setLists] = useState<Shortlist[]>([]);
  const [selected, setSelected] = useState('');
  const [error, setError] = useState('');
  const [revision, setRevision] = useState(0);
  const [saving, setSaving] = useState(false);
  const list = lists.find(item => item.id === selected);
  const available = athletes.filter(athlete => !list?.athletes.some(member => member.id === athlete.id));

  useEffect(() => {
    let active = true;
    request<{ data: Shortlist[] }>(endpoint, undefined, token)
      .then(({ data }) => { if (active) setLists(data); })
      .catch(() => { if (active) setError('Could not load named shortlists.'); });
    return () => { active = false; };
  }, [token, revision]);

  async function save(action: () => Promise<unknown>) {
    setError('');
    setSaving(true);
    try { await action(); setRevision(value => value + 1); }
    catch (cause) { setError(cause instanceof Error ? cause.message : 'Could not save the shortlist.'); }
    finally { setSaving(false); }
  }

  return <section className="space-y-3 rounded-xl border border-line p-3">
    <h3 className="font-bold">Named shortlists</h3>
    {error && <p role="alert" className="text-sm text-danger">{error}</p>}
    <form className="flex items-end gap-2" onSubmit={event => {
      event.preventDefault();
      const form = event.currentTarget;
      const name = String(new FormData(form).get('name'));
      void save(async () => {
        const { data } = await request<{ data: Shortlist }>(endpoint, { name }, token);
        setSelected(data.id);
        form.reset();
      });
    }}>
      <label className="label flex-1">New shortlist name<input name="name" className="field" maxLength={80} required /></label>
      <button disabled={saving} className={buttonClass('outline', 'sm')}>Create</button>
    </form>
    {lists.length > 0 && <label className="label">Open a shortlist<select value={selected} onChange={event => setSelected(event.target.value)} className="field">
      <option value="">Choose a shortlist</option>
      {lists.map(item => <option key={item.id} value={item.id}>{item.name} ({item.athletes.length})</option>)}
    </select></label>}
    {list && <>
      <ul className="divide-y divide-line text-sm">{list.athletes.map(athlete => <li key={athlete.id} className="flex items-center justify-between gap-2 py-2">
        <Link href={'/athletes/' + athlete.slug} className="font-semibold hover:underline">{athlete.firstName} {athlete.lastName}</Link>
        <button type="button" disabled={saving} className="text-danger" onClick={() => void save(() => request(endpoint + '/' + list.id + '/athletes/' + athlete.id, undefined, token, 'DELETE'))}>Remove</button>
      </li>)}</ul>
      {available.length > 0 ? <form className="flex items-end gap-2" onSubmit={event => {
        event.preventDefault();
        const id = String(new FormData(event.currentTarget).get('athlete'));
        void save(() => request(endpoint + '/' + list.id + '/athletes/' + id, undefined, token, 'PUT'));
      }}>
        <label className="label flex-1">Athlete from your bookmarks<select name="athlete" className="field">
          {available.map(athlete => <option key={athlete.id} value={athlete.id}>{fullName(athlete)}</option>)}
        </select></label>
        <button disabled={saving} className={buttonClass('outline', 'sm')}>Add</button>
      </form> : <p className="text-xs text-mute">Bookmark an athlete in discovery to add them here.</p>}
    </>}
  </section>;
}
