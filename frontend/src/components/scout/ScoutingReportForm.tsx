'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { ClipboardPen } from 'lucide-react';
import {
  getReport, RECOMMENDATIONS, REPORT_ATTRIBUTES, saveReport,
  type Recommendation, type ReportAttribute, type ReportInput,
} from '@/lib/api-recruitment';
import { SPORT_CONFIG, SPORT_KEYS } from '@/lib/sports';
import { canViewTalent, useSession } from '@/lib/session';
import type { SportKey } from '@/lib/types';
import { buttonClass } from '@/lib/ui';
import { PageHeader } from '@/components/layout/PageHeader';

const RATING_STEPS = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10];

/**
 * Write or edit a scouting report. New reports come from an athlete's portfolio or pipeline card
 * (?athlete=ID&name=...&sport=...&position=...); edits open with ?report=ID.
 */
export function ScoutingReportForm() {
  const params = useSearchParams();
  const router = useRouter();
  const { apiUser, accessToken, ready } = useSession();
  const reportId = params.get('report');
  const athleteId = params.get('athlete');
  const initialSport = params.get('sport') as SportKey | null;

  const [athleteName, setAthleteName] = useState(params.get('name') ?? '');
  const [sport, setSport] = useState<SportKey>(initialSport && SPORT_KEYS.includes(initialSport) ? initialSport : 'SOCCER');
  const [position, setPosition] = useState(params.get('position') ?? '');
  const [observedOn, setObservedOn] = useState(new Date().toISOString().slice(0, 10));
  const [ratings, setRatings] = useState<Partial<Record<ReportAttribute, number>>>({});
  const [strengths, setStrengths] = useState('');
  const [weaknesses, setWeaknesses] = useState('');
  const [summary, setSummary] = useState('');
  const [recommendation, setRecommendation] = useState<Recommendation>('MONITOR');
  const [loading, setLoading] = useState(!!reportId);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!reportId || !accessToken) return;
    let active = true;
    getReport(accessToken, reportId)
      .then(report => {
        if (!active) return;
        setAthleteName(`${report.athlete.firstName} ${report.athlete.lastName}`);
        setSport(report.sport);
        setPosition(report.position ?? '');
        setObservedOn(report.observedOn);
        setRatings(report.ratings);
        setStrengths(report.strengths);
        setWeaknesses(report.weaknesses);
        setSummary(report.summary);
        setRecommendation(report.recommendation);
      })
      .catch(cause => { if (active) setError(cause instanceof Error ? cause.message : 'Could not open this report.'); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [reportId, accessToken]);

  if (!ready) return <div className="container-page py-10 text-mute" role="status">Loading your account…</div>;
  if (!accessToken || !canViewTalent(apiUser)) {
    return (
      <div className="container-page py-10">
        <div className="panel mx-auto max-w-xl p-6">
          <h1 className="text-2xl font-extrabold">Scouting reports are for verified scouts, coaches and clubs</h1>
          <Link href="/scout" className={buttonClass('primary', 'md', 'mt-5')}>Go to discovery</Link>
        </div>
      </div>
    );
  }
  if (!reportId && !athleteId) {
    return (
      <div className="container-page py-10">
        <div className="panel mx-auto max-w-xl p-6">
          <h1 className="text-2xl font-extrabold">Choose an athlete first</h1>
          <p className="mt-2 text-sm text-mute">Open an athlete&apos;s portfolio or pipeline card and choose &ldquo;Write a report&rdquo;.</p>
          <Link href="/scout/pipeline" className={buttonClass('primary', 'md', 'mt-5')}>Open my pipeline</Link>
        </div>
      </div>
    );
  }

  const positions = SPORT_CONFIG[sport]?.positions ?? [];

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    if (!accessToken) return;
    if (Object.keys(ratings).length === 0) {
      setError('Rate at least one attribute.');
      return;
    }
    setSaving(true);
    setError('');
    const input: ReportInput = {
      ...(reportId ? {} : { athlete_profile_id: Number(athleteId) }),
      sport,
      position: position || null,
      observed_on: observedOn,
      ratings,
      strengths: strengths.trim(),
      weaknesses: weaknesses.trim(),
      summary: summary.trim(),
      recommendation,
    };
    try {
      await saveReport(accessToken, input, reportId ?? undefined);
      router.push('/scout/reports');
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not save the report. Try again.');
      setSaving(false);
    }
  }

  return (
    <div className="container-page max-w-3xl py-8">
      <PageHeader
        icon={ClipboardPen}
        title={reportId ? 'Edit scouting report' : 'New scouting report'}
        description={athleteName ? `About ${athleteName}. Only you can see your reports.` : 'Only you can see your reports.'}
      />

      {loading ? (
        <p className="text-mute" role="status">Loading the report…</p>
      ) : (
        <form onSubmit={submit} className="panel space-y-6 p-6">
          <div className="grid gap-4 sm:grid-cols-3">
            <label className="block text-sm font-bold">
              Sport
              <select value={sport} onChange={event => { setSport(event.target.value as SportKey); setPosition(''); }} className="mt-1 w-full rounded-lg border border-line px-3 py-2 font-normal">
                {SPORT_KEYS.map(key => <option key={key} value={key}>{SPORT_CONFIG[key].label}</option>)}
              </select>
            </label>
            <label className="block text-sm font-bold">
              Position
              <select value={position} onChange={event => setPosition(event.target.value)} disabled={positions.length === 0} className="mt-1 w-full rounded-lg border border-line px-3 py-2 font-normal">
                <option value="">Not specific</option>
                {positions.map(p => <option key={p.code} value={p.code}>{p.label}</option>)}
              </select>
            </label>
            <label className="block text-sm font-bold">
              Date watched
              <input type="date" required max={new Date().toISOString().slice(0, 10)} value={observedOn} onChange={event => setObservedOn(event.target.value)} className="mt-1 w-full rounded-lg border border-line px-3 py-2 font-normal" />
            </label>
          </div>

          <fieldset>
            <legend className="text-sm font-bold">Ratings, 1 to 10</legend>
            <p className="text-xs text-mute">Rate only what you saw. Your ratings are your opinion and are kept apart from verified match statistics.</p>
            <div className="mt-3 space-y-2">
              {REPORT_ATTRIBUTES.map(attribute => (
                <div key={attribute.key} className="grid grid-cols-[150px_1fr_auto] items-center gap-3">
                  <label htmlFor={`rating-${attribute.key}`} className="text-sm">{attribute.label}</label>
                  <select
                    id={`rating-${attribute.key}`}
                    value={ratings[attribute.key] ?? ''}
                    onChange={event => {
                      const value = event.target.value;
                      setRatings(current => {
                        const next = { ...current };
                        if (value) next[attribute.key] = Number(value); else delete next[attribute.key];
                        return next;
                      });
                    }}
                    className="rounded-lg border border-line px-3 py-1.5 text-sm"
                  >
                    <option value="">Not rated</option>
                    {RATING_STEPS.map(step => <option key={step} value={step}>{step}</option>)}
                  </select>
                  <span className="w-24 text-right text-xs text-mute" aria-hidden="true">
                    {ratings[attribute.key] ? '●'.repeat(Math.round((ratings[attribute.key] ?? 0) / 2)) : ''}
                  </span>
                </div>
              ))}
            </div>
          </fieldset>

          <label className="block text-sm font-bold">
            Strengths
            <textarea value={strengths} onChange={event => setStrengths(event.target.value)} rows={3} maxLength={2000} className="mt-1 w-full rounded-lg border border-line px-3 py-2 text-sm font-normal" />
          </label>
          <label className="block text-sm font-bold">
            Areas to improve
            <textarea value={weaknesses} onChange={event => setWeaknesses(event.target.value)} rows={3} maxLength={2000} className="mt-1 w-full rounded-lg border border-line px-3 py-2 text-sm font-normal" />
          </label>
          <label className="block text-sm font-bold">
            Summary
            <textarea required minLength={10} value={summary} onChange={event => setSummary(event.target.value)} rows={4} maxLength={3000} className="mt-1 w-full rounded-lg border border-line px-3 py-2 text-sm font-normal" />
          </label>

          <fieldset>
            <legend className="text-sm font-bold">Recommendation</legend>
            <div className="mt-2 flex flex-wrap gap-2">
              {RECOMMENDATIONS.map(option => (
                <label key={option.value} className="flex cursor-pointer items-center gap-2 rounded-xl border border-line px-3 py-2 text-sm has-[:checked]:border-pitch has-[:checked]:bg-pitch-soft">
                  <input type="radio" name="recommendation" value={option.value} checked={recommendation === option.value} onChange={() => setRecommendation(option.value)} />
                  {option.label}
                </label>
              ))}
            </div>
          </fieldset>

          {error && <p role="alert" className="text-sm font-medium text-danger">{error}</p>}
          <div className="flex gap-3">
            <button type="submit" disabled={saving} className={buttonClass('primary', 'md')}>{saving ? 'Saving…' : 'Save report'}</button>
            <Link href="/scout/reports" className={buttonClass('outline', 'md')}>Cancel</Link>
          </div>
        </form>
      )}
    </div>
  );
}
