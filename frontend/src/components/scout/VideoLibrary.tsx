'use client';

import Link from 'next/link';
import { useEffect, useState, type FormEvent } from 'react';
import { Clapperboard } from 'lucide-react';
import { HighlightTags, HighlightVideo } from '@/components/athlete/HighlightsPanel';
import { PageHeader } from '@/components/layout/PageHeader';
import { CLIP_CATEGORIES, scoutVideos } from '@/lib/api-highlights';
import { listCompetitions, type CompetitionSummary } from '@/lib/api-competitions';
import { canViewTalent, useSession } from '@/lib/session';
import { SPORT_CONFIG, SPORT_KEYS } from '@/lib/sports';
import { buttonClass } from '@/lib/ui';

export function VideoLibrary() {
  const { accessToken, apiUser, ready } = useSession();
  const allowed = canViewTalent(apiUser);
  const [query, setQuery] = useState('');
  const [competitions, setCompetitions] = useState<CompetitionSummary[]>([]);
  const [page, setPage] = useState(1);
  const [result, setResult] = useState<{ key: string; data: Awaited<ReturnType<typeof scoutVideos>> | null }>();
  const key = [accessToken, query, page].join(':');
  const response = result?.key === key ? result.data : undefined;

  useEffect(() => {
    if (!accessToken || !allowed) return;
    let active = true;
    const params = new URLSearchParams(query);
    params.set('page', String(page));
    scoutVideos(accessToken, params)
      .then(data => { if (active) setResult({ key, data }); })
      .catch(() => { if (active) setResult({ key, data: null }); });
    return () => { active = false; };
  }, [accessToken, allowed, key, page, query]);

  useEffect(() => {
    if (!allowed) return;
    let active = true;
    listCompetitions().then(items => { if (active) setCompetitions(items); }).catch(() => undefined);
    return () => { active = false; };
  }, [allowed]);

  function search(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const params = new URLSearchParams();
    for (const [field, value] of new FormData(event.currentTarget)) {
      if (typeof value === 'string' && value.trim()) params.set(field, value.trim());
    }
    setQuery(params.toString());
    setPage(1);
  }

  return <div className="container-page space-y-5 py-6">
    <PageHeader icon={Clapperboard} title="Video scouting" description="Browse published athlete clips and see the match evidence behind verified plays." />
    {!ready && <p role="status" className="text-sm text-mute">Loading your account…</p>}
    {ready && !accessToken && <Link href="/login" className={buttonClass('primary', 'md')}>Sign in</Link>}
    {ready && accessToken && !allowed && <p className="panel p-4 text-sm">Your account needs access to the scouting workspace to view these clips.</p>}
    {ready && accessToken && allowed && <>
      <form onSubmit={search} className="panel grid gap-3 p-4 sm:grid-cols-2 lg:grid-cols-5">
        <label className="label">Sport<select name="sport" className="field"><option value="">All sports</option>
          {SPORT_KEYS.map(sport => <option key={sport} value={sport}>{SPORT_CONFIG[sport].label}</option>)}
        </select></label>
        <label className="label">Category<select name="category" className="field"><option value="">All categories</option>
          {Object.entries(CLIP_CATEGORIES).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
        </select></label>
        <label className="label">Position<select name="position" className="field"><option value="">All positions</option>
          {SPORT_KEYS.filter(sport => SPORT_CONFIG[sport].positions.length > 0).map(sport => <optgroup key={sport} label={SPORT_CONFIG[sport].label}>
            {SPORT_CONFIG[sport].positions.map(position => <option key={position.code} value={position.code}>{position.label}</option>)}
          </optgroup>)}
        </select></label>
        <label className="label">Competition<select name="competition" className="field"><option value="">All competitions</option>
          {competitions.map(competition => <option key={competition.slug} value={competition.slug}>{competition.name}</option>)}
        </select></label>
        <button className={buttonClass('primary', 'md') + ' self-end'}>Filter clips</button>
      </form>
      {response === undefined && <p role="status" className="text-sm text-mute">Loading clips…</p>}
      {response === null && <p role="alert" className="text-sm text-danger">Could not load clips.</p>}
      {response?.data.length === 0 && <p className="panel p-4 text-sm text-mute">No clips match these filters.</p>}
      {response && <>
        <ul className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {response.data.map(clip => <li key={clip.id} className="panel space-y-2 p-3">
            <HighlightVideo highlight={clip} />
            <h2 className="font-bold">{clip.title}</h2>
            <Link className="text-sm font-semibold text-pitch-dark hover:underline" href={'/athletes/' + clip.athlete.slug}>{clip.athlete.name}</Link>
            <span className="text-xs text-mute"> · {SPORT_CONFIG[clip.sport].label}</span>
            <HighlightTags highlight={clip} />
            {clip.description && <p className="text-sm">{clip.description}</p>}
          </li>)}
        </ul>
        {response.meta.last_page > 1 && <nav aria-label="Video pages" className="flex items-center gap-3">
          <button className={buttonClass('outline', 'sm')} disabled={page === 1} onClick={() => setPage(page - 1)}>Previous</button>
          <span className="text-sm text-mute">Page {page} of {response.meta.last_page}</span>
          <button className={buttonClass('outline', 'sm')} disabled={page >= response.meta.last_page} onClick={() => setPage(page + 1)}>Next</button>
        </nav>}
      </>}
    </>}
  </div>;
}
