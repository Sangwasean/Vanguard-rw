'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import {
  createSpotlight, getSuggestions, listAdminSpotlights, SPOTLIGHT_CATEGORIES, STAT_LABEL, STATUS_LABEL, withdrawSpotlightAsAdmin,
  type Spotlight, type SpotlightCategory, type SpotlightSuggestion,
} from '@/lib/api-spotlights';
import { AuthApiError } from '@/lib/auth';
import { SPORT_CONFIG, SPORT_KEYS } from '@/lib/sports';
import { useSession } from '@/lib/session';
import type { SportKey } from '@/lib/types';
import { buttonClass } from '@/lib/ui';
import { formatDate } from '@/lib/utils';

const numberFormat = new Intl.NumberFormat('en-GB', { maximumFractionDigits: 1 });

/** Admins pick who to feature from suggestions built from verified match data. */
export function AdminSpotlights() {
  const { accessToken } = useSession();
  const [category, setCategory] = useState<SpotlightCategory>('PLAYER_OF_THE_WEEK');
  const [sport, setSport] = useState<SportKey>('SOCCER');
  const [suggestions, setSuggestions] = useState<{ key: string; periodStart: string; periodEnd: string; items: SpotlightSuggestion[] } | null>(null);
  const [spotlights, setSpotlights] = useState<Spotlight[] | null>(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState<string | null>(null);
  const key = `${category}:${sport}`;

  useEffect(() => {
    if (!accessToken) return;
    let active = true;
    getSuggestions(accessToken, category, sport)
      .then(data => { if (active) setSuggestions({ key, periodStart: data.periodStart, periodEnd: data.periodEnd, items: data.suggestions }); })
      .catch(() => { if (active) setError('Could not load suggestions.'); });
    return () => { active = false; };
  }, [accessToken, category, sport, key]);

  useEffect(() => {
    if (!accessToken) return;
    let active = true;
    listAdminSpotlights(accessToken).then(data => { if (active) setSpotlights(data); }).catch(() => { if (active) setError('Could not load spotlights.'); });
    return () => { active = false; };
  }, [accessToken]);

  async function feature(suggestion: SpotlightSuggestion) {
    const id = suggestion.team?.id ?? suggestion.athlete?.id;
    if (!accessToken || !id) return;
    setBusy(id);
    setError('');
    try {
      const created = await createSpotlight(accessToken, { category, sport, athlete_profile_id: suggestion.athlete?.id, organization_id: suggestion.team?.id });
      setSpotlights(current => [created, ...(current ?? [])]);
      setSuggestions(current => current && { ...current, items: current.items.map(item => (item.team?.id ?? item.athlete?.id) === id ? { ...item, alreadyFeatured: true } : item) });
    } catch (cause) {
      setError(cause instanceof AuthApiError ? cause.message : 'Could not publish this spotlight.');
    } finally {
      setBusy(null);
    }
  }

  async function withdraw(spotlight: Spotlight) {
    if (!accessToken || !window.confirm('Take this spotlight down?')) return;
    try {
      const updated = await withdrawSpotlightAsAdmin(accessToken, spotlight.id);
      setSpotlights(current => current?.map(item => item.id === updated.id ? updated : item) ?? null);
    } catch {
      setError('Could not take the spotlight down.');
    }
  }

  const current = suggestions?.key === key ? suggestions : null;

  return (
    <div className="space-y-6">
      <section aria-labelledby="suggestions-title" className="panel p-5">
        <h2 id="suggestions-title" className="text-lg font-bold">Suggestions</h2>
        <p className="text-sm text-mute">Ranked from finalized match game boards. A minor goes live only after their family approves.</p>
        <div className="mt-4 flex flex-wrap gap-4">
          <div>
            <label htmlFor="admin-spotlight-category" className="label">Category</label>
            <select id="admin-spotlight-category" className="field w-64" value={category} onChange={event => setCategory(event.target.value as SpotlightCategory)}>
              {SPOTLIGHT_CATEGORIES.map(c => <option key={c.value} value={c.value}>{c.label}</option>)}
            </select>
          </div>
          <div>
            <label htmlFor="admin-spotlight-sport" className="label">Sport</label>
            <select id="admin-spotlight-sport" className="field w-48" value={sport} onChange={event => setSport(event.target.value as SportKey)}>
              {SPORT_KEYS.map(k => <option key={k} value={k}>{SPORT_CONFIG[k].label}</option>)}
            </select>
          </div>
          {current && <p className="self-end pb-3 text-sm text-mute">Matches from {formatDate(current.periodStart)} to {formatDate(current.periodEnd)}</p>}
        </div>
        {error && <p role="alert" className="mt-3 text-sm font-medium text-danger">{error}</p>}
        {!current && !error && <p role="status" className="mt-4 text-sm text-mute">Loading suggestions…</p>}
        {current?.items.length === 0 && <p className="mt-4 text-sm text-mute">No eligible results. Suggestions need finalized matches in this period.</p>}
        <ol className="mt-4 space-y-2">
          {current?.items.map((suggestion, index) => (
            <li key={suggestion.team?.id ?? suggestion.athlete?.id} className="flex flex-wrap items-center gap-3 rounded-xl border border-line p-3">
              <span className="w-6 text-center font-bold text-mute">{index + 1}</span>
              <div className="min-w-0 flex-1">
                {suggestion.team && <Link href={`/orgs/${suggestion.team.slug}`} className="font-semibold hover:underline">{suggestion.team.name}</Link>}
                {suggestion.athlete && <>
                  <Link href={`/athletes/${suggestion.athlete.slug}`} className="font-semibold hover:underline">{suggestion.athlete.firstName} {suggestion.athlete.lastName}</Link>
                  <span className="text-sm text-mute"> · {suggestion.athlete.age} yrs · {suggestion.athlete.district}</span>
                </>}
                <p className="text-sm">{suggestion.reason}</p>
                <p className="text-xs text-mute">{Object.entries(suggestion.stats).map(([k, v]) => `${STAT_LABEL[k] ?? k} ${numberFormat.format(v)}`).join(' · ')}</p>
              </div>
              {suggestion.alreadyFeatured
                ? <span className="text-sm font-semibold text-pitch-dark">Featured</span>
                : <button type="button" disabled={busy === (suggestion.team?.id ?? suggestion.athlete?.id)} onClick={() => void feature(suggestion)} className={buttonClass('primary', 'sm')}>Feature</button>}
            </li>
          ))}
        </ol>
      </section>

      <section aria-labelledby="spotlights-title" className="panel overflow-x-auto p-5">
        <h2 id="spotlights-title" className="text-lg font-bold">All spotlights</h2>
        {spotlights?.length === 0 && <p className="mt-2 text-sm text-mute">None yet.</p>}
        {spotlights && spotlights.length > 0 && (
          <table className="mt-3 w-full min-w-[640px] text-sm">
            <thead><tr className="border-b border-line text-left text-mute"><th className="py-2 font-medium">Athlete</th><th className="font-medium">Category</th><th className="font-medium">Period</th><th className="font-medium">Status</th><th /></tr></thead>
            <tbody>
              {spotlights.map(spotlight => (
                <tr key={spotlight.id} className="border-b border-line/60 last:border-0">
                  <td className="py-2 font-medium">{spotlight.team?.name ?? spotlight.athlete?.name}</td>
                  <td>{spotlight.categoryLabel} · {SPORT_CONFIG[spotlight.sport]?.label}</td>
                  <td>{formatDate(spotlight.periodStart)} – {formatDate(spotlight.periodEnd)}</td>
                  <td>{STATUS_LABEL[spotlight.status]}</td>
                  <td className="text-right">
                    {(spotlight.status === 'PUBLISHED' || spotlight.status === 'AWAITING_GUARDIAN') && (
                      <button type="button" onClick={() => void withdraw(spotlight)} className="min-h-[44px] px-2 font-medium text-danger hover:underline">Take down</button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>
    </div>
  );
}
