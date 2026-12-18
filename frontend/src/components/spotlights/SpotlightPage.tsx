'use client';

import { useEffect, useState } from 'react';
import { Sparkles } from 'lucide-react';
import { getPublicSpotlights, SPOTLIGHT_CATEGORIES, type Spotlight, type SpotlightCategory } from '@/lib/api-spotlights';
import { SPORT_CONFIG, SPORT_KEYS } from '@/lib/sports';
import type { SportKey } from '@/lib/types';
import { PageHeader } from '@/components/layout/PageHeader';
import { SpotlightCard } from './SpotlightCard';

/** The public spotlight page, grouped by category. */
export function SpotlightPage() {
  const [category, setCategory] = useState<SpotlightCategory | ''>('');
  const [sport, setSport] = useState<SportKey | ''>('');
  const [result, setResult] = useState<{ key: string; spotlights: Spotlight[] } | null>(null);
  const [error, setError] = useState('');
  const key = `${category}:${sport}`;

  useEffect(() => {
    let active = true;
    getPublicSpotlights({ category: category || undefined, sport: sport || undefined })
      .then(spotlights => { if (active) { setResult({ key, spotlights }); setError(''); } })
      .catch(() => { if (active) setError('Could not load the spotlight. Refresh to try again.'); });
    return () => { active = false; };
  }, [category, sport, key]);

  const spotlights = result?.key === key ? result.spotlights : null;
  const groups = SPOTLIGHT_CATEGORIES
    .map(c => ({ ...c, items: spotlights?.filter(s => s.category === c.value) ?? [] }))
    .filter(group => group.items.length > 0);

  return (
    <div className="container-page py-8">
      <PageHeader
        icon={Sparkles}
        title="Young talent spotlight"
        description="Athletes standing out in verified matches. Every minor here was approved by their family, and appears with their last initial only."
      />
      <div className="mb-6 flex flex-wrap gap-4">
        <div>
          <label htmlFor="spotlight-category" className="label">Category</label>
          <select id="spotlight-category" className="field w-60" value={category} onChange={event => setCategory(event.target.value as SpotlightCategory | '')}>
            <option value="">All categories</option>
            {SPOTLIGHT_CATEGORIES.map(c => <option key={c.value} value={c.value}>{c.label}</option>)}
          </select>
        </div>
        <div>
          <label htmlFor="spotlight-sport" className="label">Sport</label>
          <select id="spotlight-sport" className="field w-48" value={sport} onChange={event => setSport(event.target.value as SportKey | '')}>
            <option value="">All sports</option>
            {SPORT_KEYS.map(k => <option key={k} value={k}>{SPORT_CONFIG[k].label}</option>)}
          </select>
        </div>
      </div>

      {error && <p role="alert" className="text-danger">{error}</p>}
      {!spotlights && !error && <p role="status" className="text-mute">Loading the spotlight…</p>}
      {spotlights && groups.length === 0 && <div className="panel p-8 text-center text-mute">No one is in the spotlight here yet. Check back after this week&apos;s matches.</div>}

      <div className="space-y-8">
        {groups.map(group => (
          <section key={group.value} aria-labelledby={`group-${group.value}`}>
            <h2 id={`group-${group.value}`} className="mb-3 text-xl font-bold">{group.label}</h2>
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {group.items.map(spotlight => <SpotlightCard key={spotlight.id} spotlight={spotlight} />)}
            </div>
          </section>
        ))}
      </div>
    </div>
  );
}
