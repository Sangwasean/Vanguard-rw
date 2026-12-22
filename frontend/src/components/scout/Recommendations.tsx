'use client';

import { useEffect, useState, type FormEvent } from 'react';
import Link from 'next/link';
import { Check, Lightbulb } from 'lucide-react';
import { getRecommendations, type Recommendation } from '@/lib/api-saved-searches';
import { canViewTalent, useSession } from '@/lib/session';
import { positionLabel, SPORT_CONFIG, SPORT_KEYS } from '@/lib/sports';
import type { SportKey } from '@/lib/types';
import { buttonClass } from '@/lib/ui';
import { PageHeader } from '@/components/layout/PageHeader';

/** Athletes recommended from the scout's shortlist, pipeline and saved searches, each with its reasons. */
export function Recommendations() {
  const { apiUser, accessToken, ready } = useSession();
  const allowed = canViewTalent(apiUser);
  const [items, setItems] = useState<Recommendation[] | null>(null);
  const [error, setError] = useState('');
  const [sport, setSport] = useState<SportKey | ''>('');
  const [query, setQuery] = useState('');

  useEffect(() => {
    if (!accessToken || !allowed) return;
    let active = true;
    getRecommendations(accessToken, query)
      .then(data => { if (active) setItems(data); })
      .catch(() => { if (active) setError('Could not load recommendations.'); });
    return () => { active = false; };
  }, [accessToken, allowed, query]);

  function search(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const next = new URLSearchParams();
    for (const [name, value] of new FormData(event.currentTarget)) {
      if (typeof value === 'string' && value.trim()) next.set(name, value.trim());
    }
    const encoded = next.toString();
    if (encoded === query) return;
    setItems(null);
    setError('');
    setQuery(encoded);
  }

  if (!ready) return <div className="container-page py-10 text-mute" role="status">Loading your account…</div>;
  if (!accessToken || !allowed) {
    return (
      <div className="container-page py-10">
        <div className="panel mx-auto max-w-xl p-6">
          <h1 className="text-2xl font-extrabold">Recommendations are for verified scouts, coaches and clubs</h1>
          <Link href="/scout" className={buttonClass('primary', 'md', 'mt-5')}>Go to discovery</Link>
        </div>
      </div>
    );
  }

  return (
    <div className="container-page py-8">
      <PageHeader
        icon={Lightbulb}
        title="Recommended for you"
        description="Athletes you are not following yet, picked by clear rules: similar to your shortlist and pipeline, matching your saved searches, in form in verified matches, ID verified, or rated highly by their coach."
        actions={<Link href="/scout" className={buttonClass('outline', 'md')}>Discover</Link>}
      />
      <form onSubmit={search} className="panel mb-5 grid gap-3 p-4 sm:grid-cols-2 lg:grid-cols-4">
        <label className="label">Sport<select name="sport" className="field" value={sport} onChange={event => setSport(event.target.value as SportKey | '')}>
          <option value="">Any sport</option>
          {SPORT_KEYS.map(item => <option key={item} value={item}>{SPORT_CONFIG[item].label}</option>)}
        </select></label>
        <label className="label">Position<select name="positions[]" key={sport} className="field" disabled={!sport}>
          <option value="">Any position</option>
          {sport && SPORT_CONFIG[sport].positions.map(item => <option key={item.code} value={item.code}>{item.label}</option>)}
        </select></label>
        <label className="label">District<input name="district" className="field" maxLength={80} placeholder="Any district" /></label>
        <label className="label">Minimum verified appearances<input name="min_appearances" type="number" min={1} max={100} disabled={!sport} className="field" /></label>
        <label className="label">Minimum goalkeeper save %<input name="min_save_percentage" type="number" min={0} max={100} step="0.1" disabled={sport !== 'SOCCER' && sport !== 'HANDBALL'} className="field" /></label>
        <label className="label">Minimum age<input name="age_min" type="number" min={8} max={99} className="field" /></label>
        <label className="label">Maximum age<input name="age_max" type="number" min={8} max={99} className="field" /></label>
        <label className="flex items-center gap-2 text-sm font-semibold"><input name="verified" type="checkbox" value="1" /> ID verified only</label>
        <button className={buttonClass('primary', 'md')}>Find athletes</button>
      </form>
      {error && <p role="alert" className="text-danger">{error}</p>}
      {!items && !error && <p role="status" className="text-mute">Finding athletes…</p>}
      {items?.length === 0 && (
        <div className="panel p-8 text-center">
          <p className="font-semibold">No recommendations yet.</p>
          <p className="mt-1 text-sm text-mute">{query ? 'Try changing your criteria.' : 'Shortlist a few athletes or save a search to get suggestions.'}</p>
        </div>
      )}
      <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {items?.map(({ athlete, reasons, score }) => (
          <li key={athlete.id} className="panel flex flex-col p-5">
            <div className="flex items-start justify-between gap-2">
              <div>
                <Link href={`/athletes/${athlete.slug}`} className="text-lg font-bold hover:underline">{athlete.firstName} {athlete.lastName}</Link>
                <p className="text-sm text-mute">
                  {[athlete.sport && SPORT_CONFIG[athlete.sport]?.label, athlete.sport && athlete.position && positionLabel(athlete.sport, athlete.position), `${athlete.age} yrs`, athlete.district].filter(Boolean).join(' · ')}
                </p>
              </div>
              <span className="rounded-lg bg-pitch-soft px-2 py-1 text-sm font-bold text-pitch-dark" title="Recommendation score">{score}</span>
            </div>
            <ul className="mt-3 space-y-1.5 text-sm">
              {reasons.map(reason => (
                <li key={reason} className="flex items-start gap-2"><Check className="mt-0.5 size-4 shrink-0 text-pitch-dark" aria-hidden="true" />{reason}</li>
              ))}
            </ul>
            <Link href={`/athletes/${athlete.slug}`} className={buttonClass('outline', 'sm', 'mt-4 self-start')}>View portfolio</Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
