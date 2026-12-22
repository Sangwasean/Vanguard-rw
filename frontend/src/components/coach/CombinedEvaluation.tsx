'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { ClipboardCheck } from 'lucide-react';
import { Section } from '@/components/dashboard/parts';
import { RadarChart } from '@/components/ui/RadarChart';
import { EVALUATION_ATTRIBUTES } from '@/lib/api-evaluations';
import { API_BASE_URL, AuthApiError, request } from '@/lib/auth';
import { positionLabel, SPORT_CONFIG } from '@/lib/sports';
import type { SportKey } from '@/lib/types';

interface Observation {
  date: string;
  overall: number | null;
  strengths: string | null;
  improvements: string | null;
}

interface EvaluationProfile {
  position: string | null;
  matchAverage: number | null;
  matchCount: number;
  matches: { id: string; title: string; date: string | null; rating: number | null; stats: Record<string, number | null>; ratingParts: Record<string, number> }[];
  benchmark: { average: number; athletes: number } | null;
  coach: (Observation & { author: string | null; ratings: Record<string, { score: number; evidence: string }> }) | null;
  scout: (Observation & { ratings: Record<string, number>; summary: string | null }) | null;
}

const rating = (value: number | null) => value === null ? '—' : value.toFixed(1);
const statLabel = (key: string) => key.replaceAll('_', ' ');

export function CombinedEvaluation({ token, slug, sports, revision }: { token: string; slug: string; sports: SportKey[]; revision: number }) {
  const [selected, setSelected] = useState<SportKey>();
  const sport = selected ?? sports[0];
  const key = [token, slug, sport, revision].join(':');
  const [loaded, setLoaded] = useState<{ key: string; result: EvaluationProfile | 'hidden' | 'failed' }>();
  const result = loaded?.key === key ? loaded.result : null;

  useEffect(() => {
    if (!sport) return;
    let active = true;
    request<{ data: EvaluationProfile }>(API_BASE_URL + '/api/v1/athletes/' + encodeURIComponent(slug) + '/evaluation-profile?sport=' + sport, undefined, token)
      .then(({ data }) => { if (active) setLoaded({ key, result: data }); })
      .catch(error => {
        if (active) setLoaded({ key, result: error instanceof AuthApiError && [403, 404].includes(error.status) ? 'hidden' : 'failed' });
      });
    return () => { active = false; };
  }, [key, slug, sport, token]);

  if (!sport || result === 'hidden') return null;
  const profile = typeof result === 'object' ? result : null;
  const axes = EVALUATION_ATTRIBUTES.filter(({ key }) => profile?.coach?.ratings[key] || profile?.scout?.ratings[key])
    .map(({ key, label }) => ({ key, label, max: 10 }));
  const series = [];
  if (profile?.coach) {
    const coach = profile.coach;
    series.push({ id: 'coach', name: 'Coach assessment', values: axes.map(({ key }) => coach.ratings[key]?.score ?? null) });
  }
  if (profile?.scout) {
    const scout = profile.scout;
    series.push({ id: 'scout', name: 'Your private scout report', values: axes.map(({ key }) => scout.ratings[key] ?? null) });
  }

  return (
    <Section id="evaluation-profile" icon={ClipboardCheck} title="Player evaluation"
      action={sports.length > 1 ? <select aria-label="Evaluation sport" className="field" value={sport} onChange={event => setSelected(event.target.value as SportKey)}>
        {sports.map(item => <option key={item} value={item}>{SPORT_CONFIG[item]?.label ?? item}</option>)}
      </select> : undefined}>
      {!result && <p role="status" className="text-sm text-mute">Loading player evaluation…</p>}
      {result === 'failed' && <p role="alert" className="text-sm text-danger">Could not load the evaluation profile.</p>}
      {profile && (
        <div className="space-y-5">
          {profile.position && <p className="text-sm font-semibold">{positionLabel(sport, profile.position)}</p>}
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="rounded-xl border border-line p-3">
              <h3 className="text-sm font-bold">Verified match rating</h3>
              <p className="text-lg font-bold">{rating(profile.matchAverage)} / 10</p>
              <p className="text-xs text-mute">Average from {profile.matchCount} public, finalized game boards over six months. Each game starts at 5 and sport-specific actions adjust the rating.</p>
            </div>
            <div className="rounded-xl border border-line p-3">
              <h3 className="text-sm font-bold">Peer benchmark</h3>
              <p className="text-lg font-bold">{profile.benchmark ? rating(profile.benchmark.average) + ' / 10' : 'Insufficient data'}</p>
              <p className="text-xs text-mute">Average of each peer’s match average over six months. Peers play the same sport and position and are within one year of age. {profile.benchmark ? profile.benchmark.athletes + ' athletes.' : 'At least five peers must have rated matches.'}</p>
            </div>
          </div>

          {axes.length >= 3 && <RadarChart axes={axes} series={series} />}
          <div className="grid gap-3 sm:grid-cols-2">
            {profile.coach && <div className="rounded-xl border border-line p-3 text-sm">
              <h3 className="font-bold">Coach assessment · {rating(profile.coach.overall)} / 10</h3>
              <p className="text-xs text-mute">{profile.coach.author ?? 'Coach'} · {profile.coach.date} · Mean of rated attributes</p>
              {profile.coach.strengths && <p className="mt-2"><strong>Strengths</strong> {profile.coach.strengths}</p>}
              {profile.coach.improvements && <p><strong>Areas to improve</strong> {profile.coach.improvements}</p>}
              <ul className="mt-2 space-y-1">
                {axes.filter(({ key }) => profile.coach?.ratings[key]).map(({ key, label }) => <li key={key}>
                  <strong>{label} · {profile.coach?.ratings[key].score}/10</strong> {profile.coach?.ratings[key].evidence}
                </li>)}
              </ul>
            </div>}
            {profile.scout && <div className="rounded-xl border border-line p-3 text-sm">
              <h3 className="font-bold">Your private scout report · {rating(profile.scout.overall)} / 10</h3>
              <p className="text-xs text-mute">{profile.scout.date} · Mean of rated attributes</p>
              {profile.scout.strengths && <p className="mt-2"><strong>Strengths</strong> {profile.scout.strengths}</p>}
              {profile.scout.improvements && <p><strong>Areas to improve</strong> {profile.scout.improvements}</p>}
              {profile.scout.summary && <p className="mt-2">{profile.scout.summary}</p>}
              <ul className="mt-2 space-y-1">
                {axes.filter(({ key }) => profile.scout?.ratings[key] !== undefined).map(({ key, label }) => <li key={key}>
                  <strong>{label}</strong> · {profile.scout?.ratings[key]}/10
                </li>)}
              </ul>
            </div>}
          </div>
          {profile.matches.length > 0 && <div>
            <h3 className="text-sm font-bold">Recent verified matches</h3>
            <div className="mt-2 flex h-24 items-end gap-2 border-b border-line" aria-hidden="true">
              {[...profile.matches].reverse().map(match => <div className="flex h-full flex-1 items-end" key={match.id}>
                <div className="w-full rounded-t bg-pitch" style={{ height: `${(match.rating ?? 0) * 10}%` }} />
              </div>)}
            </div>
            <p className="mt-1 text-xs text-mute">Match ratings out of 10, oldest to newest.</p>
            <ul className="divide-y divide-line text-sm">
              {profile.matches.map(match => <li key={match.id} className="py-2">
                <div className="flex justify-between gap-3">
                  <Link className="font-semibold hover:underline" href={'/matches/' + match.id}>{match.title} <span className="font-normal text-mute">{match.date}</span></Link>
                  <span className="shrink-0 font-semibold tabular-nums">{rating(match.rating)} / 10</span>
                </div>
                {match.rating !== null && <details className="text-xs text-mute">
                  <summary className="cursor-pointer py-1 font-semibold">Rating breakdown</summary>
                  <p>Base 5. Each adjustment is capped at ±3. The final rating is bounded to 0–10 and rounded to one decimal.</p>
                  <ul className="mt-1 flex flex-wrap gap-x-4 gap-y-1">
                    {Object.entries(match.ratingParts).map(([key, change]) => <li key={key}>{match.stats[key]} {statLabel(key)} · {change > 0 ? '+' : ''}{change.toFixed(2)}</li>)}
                  </ul>
                </details>}
              </li>)}
            </ul>
          </div>}
        </div>
      )}
    </Section>
  );
}
