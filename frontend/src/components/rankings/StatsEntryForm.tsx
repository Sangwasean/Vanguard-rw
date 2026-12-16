'use client';

import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { CheckCircle2, ClipboardList, Trash2 } from 'lucide-react';
import { AuthApiError } from '@/lib/auth';
import { GAME_BOARD_SPORTS } from '@/lib/api-events';
import {
  deleteStatLine,
  formatRating,
  getAthleteStats,
  getStatMetrics,
  saveAthleteStats,
  type StatLine,
  type StatMetricsReference,
} from '@/lib/api-rankings';
import { SPORT_CONFIG } from '@/lib/sports';
import type { SportKey } from '@/lib/types';
import { buttonClass } from '@/lib/ui';
import { cn } from '@/lib/utils';
import { SelectField } from '@/components/ui/SelectField';
import { RankBadge } from './RankBadge';

/**
 * Lets a registrar record or update one season of statistics per sport for an athlete they manage.
 * For tennis and swimming these statistics are what rankings use, so the form validates against the sport's limits. Team
 * sports rank from the game boards of finished matches instead; their lines here only show on the profile.
 */
export function StatsEntryForm({ token, athleteSlug, sports }: { token: string; athleteSlug: string; sports: SportKey[] }) {
  const [reference, setReference] = useState<StatMetricsReference | null>(null);
  const [lines, setLines] = useState<StatLine[] | null>(null);
  const [loadError, setLoadError] = useState('');
  const [sport, setSport] = useState<SportKey | ''>(sports[0] ?? '');
  const [season, setSeason] = useState('');
  const [values, setValues] = useState<Record<string, string>>({});
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [failure, setFailure] = useState('');
  const [saved, setSaved] = useState<StatLine | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let active = true;
    Promise.all([getStatMetrics(), getAthleteStats(token, athleteSlug)])
      .then(([metrics, existing]) => {
        if (!active) return;
        setReference(metrics);
        setSeason(metrics.currentSeason);
        setLines(existing);
      })
      .catch((cause) => {
        if (active) setLoadError(cause instanceof Error ? cause.message : 'Could not load statistics.');
      });
    return () => { active = false; };
  }, [token, athleteSlug]);

  const definition = sport && reference ? reference.sports[sport] : null;
  const existing = useMemo(() => lines?.find((line) => line.source !== 'GAME' && line.sport === sport && line.season === season) ?? null, [lines, sport, season]);

  // Picking another sport or season (or the saved line changing) reloads the form with that line's values.
  const [shownLine, setShownLine] = useState({ existing, sport, season });
  if (shownLine.existing !== existing || shownLine.sport !== sport || shownLine.season !== season) {
    setShownLine({ existing, sport, season });
    setErrors({});
    setSaved(null);
    setValues(existing ? Object.fromEntries(Object.entries(existing.metrics).map(([key, value]) => [key, String(value)])) : {});
  }

  if (loadError) return <p role="alert" className="rounded-xl bg-red-50 p-3 text-sm text-danger">{loadError}</p>;
  if (!reference || !lines) return <p className="text-sm text-mute" role="status">Loading statistics…</p>;
  if (sports.length === 0) return <p className="text-sm text-mute">Add a sport to this athlete before recording statistics.</p>;

  const seasons = Array.from({ length: 4 }, (_, index) => String(Number(reference.currentSeason) - index));

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (!sport || !definition || busy) return;

    const problems: Record<string, string> = {};
    const metrics: Record<string, number | null> = {};
    for (const metric of definition.metrics) {
      const raw = (values[metric.key] ?? '').trim();
      if (raw === '') {
        if (!metric.optional) problems[metric.key] = `Enter ${metric.label.toLowerCase()}.`;
        metrics[metric.key] = null;
        continue;
      }
      const number = Number(raw);
      if (!Number.isFinite(number) || (metric.integer && !Number.isInteger(number))) {
        problems[metric.key] = metric.integer ? 'Enter a whole number.' : 'Enter a number.';
      } else if (number < metric.min || number > metric.max) {
        problems[metric.key] = `Enter a value between ${metric.min} and ${metric.max}.`;
      }
      metrics[metric.key] = number;
    }
    setErrors(problems);
    if (Object.keys(problems).length) return;

    setBusy(true);
    setFailure('');
    try {
      const line = await saveAthleteStats(token, athleteSlug, { sport, season, metrics });
      setLines((current) => [...(current ?? []).filter((item) => item.id !== line.id), line]);
      setSaved(line);
    } catch (cause) {
      if (cause instanceof AuthApiError && cause.errors) {
        setErrors(Object.fromEntries(Object.entries(cause.errors).map(([key, messages]) => [key.replace(/^metrics\./, ''), messages?.[0] ?? 'Check this value.'])));
      }
      setFailure(cause instanceof Error ? cause.message : 'Could not save the statistics.');
    } finally {
      setBusy(false);
    }
  }

  async function remove(line: StatLine) {
    if (busy) return;
    setBusy(true);
    try {
      await deleteStatLine(token, athleteSlug, line.id);
      setLines((current) => (current ?? []).filter((item) => item.id !== line.id));
    } catch (cause) {
      setFailure(cause instanceof Error ? cause.message : 'Could not delete the statistics.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-5">
      <form onSubmit={(event) => void submit(event)} noValidate className="space-y-4">
        <div className="grid gap-3 sm:grid-cols-2">
          <SelectField
            id={`stats-sport-${athleteSlug}`}
            label="Sport"
            value={sport}
            onValueChange={(value) => setSport(value as SportKey)}
            options={sports.map((key) => ({ value: key, label: SPORT_CONFIG[key].label }))}
          />
          <SelectField
            id={`stats-season-${athleteSlug}`}
            label="Season"
            value={season}
            onValueChange={setSeason}
            options={seasons.map((year) => ({ value: year, label: year }))}
          />
        </div>

        {definition && (
          <>
            <p className="rounded-xl bg-chalk p-3 text-xs text-mute">{definition.explanation}</p>
            {GAME_BOARD_SPORTS.includes(sport as SportKey) && (
              <p role="note" className="rounded-xl border border-sun/40 bg-sun/10 p-3 text-xs text-ink">
                {SPORT_CONFIG[sport as SportKey].label} rankings come from the game boards of finished matches. Statistics saved here show on the athlete&apos;s profile but do not change their ranking.
              </p>
            )}
            <div className="grid gap-3 sm:grid-cols-2">
              {definition.metrics.map((metric) => {
                const fieldId = `stats-${athleteSlug}-${metric.key}`;
                return (
                  <div key={metric.key}>
                    <label htmlFor={fieldId} className="label">
                      {metric.label}{metric.unit ? ` (${metric.unit})` : ''}{metric.optional ? <span className="font-normal text-mute"> (optional)</span> : null}
                    </label>
                    <input placeholder="0"
                      id={fieldId}
                      type="number"
                      inputMode={metric.integer ? 'numeric' : 'decimal'}
                      step={metric.integer ? 1 : 0.01}
                      min={metric.min}
                      max={metric.max}
                      value={values[metric.key] ?? ''}
                      onChange={(event) => setValues((current) => ({ ...current, [metric.key]: event.target.value }))}
                      aria-invalid={errors[metric.key] ? true : undefined}
                      aria-describedby={errors[metric.key] ? `${fieldId}-error` : undefined}
                      className={cn('field', errors[metric.key] && 'border-danger')}
                    />
                    {errors[metric.key] && <p id={`${fieldId}-error`} className="mt-1 text-xs text-danger">{errors[metric.key]}</p>}
                  </div>
                );
              })}
            </div>
          </>
        )}

        {failure && <p role="alert" className="rounded-xl bg-red-50 p-3 text-sm text-danger">{failure}</p>}
        {saved && (
          <p role="status" className="flex items-start gap-2 rounded-xl bg-pitch-soft p-3 text-sm text-pitch-dark">
            <CheckCircle2 className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
            {saved.qualified && saved.rating !== null
              ? `Saved. ${saved.ratingLabel}: ${formatRating(saved.rating, definition ?? undefined)}${saved.rank ? `, ranked #${saved.rank.rank} of ${saved.rank.total} in ${saved.rank.ageGroup}.` : '.'}`
              : `Saved. At least ${saved.minSample} ${(definition?.metrics.find((m) => m.key === definition.sampleKey)?.label ?? 'appearances').toLowerCase()} are needed to be ranked.`}
          </p>
        )}

        <button type="submit" disabled={busy || !definition} className={buttonClass('primary', 'md')}>
          <ClipboardList className="size-4" aria-hidden="true" />
          {busy ? 'Saving…' : existing ? 'Update statistics' : 'Record statistics'}
        </button>
      </form>

      {lines.length > 0 && (
        <div>
          <h3 className="mb-2 text-sm font-semibold">Recorded seasons</h3>
          <ul className="divide-y divide-line/70 rounded-xl border border-line/70">
            {[...lines].sort((a, b) => b.season.localeCompare(a.season) || a.sport.localeCompare(b.sport)).map((line) => (
              <li key={line.id} className="flex flex-wrap items-center gap-3 px-3 py-2.5 text-sm">
                <span className="font-semibold">{SPORT_CONFIG[line.sport].label} · {line.season}{line.source === 'GAME' ? ' · match boards' : ''}</span>
                {line.rank ? <RankBadge rank={line.rank} /> : <span className="text-xs text-mute">{line.qualified ? 'Not ranked yet' : 'Below the minimum to be ranked'}</span>}
                {line.source !== 'GAME' && <button
                  type="button"
                  onClick={() => void remove(line)}
                  disabled={busy}
                  aria-label={`Delete ${SPORT_CONFIG[line.sport].label} ${line.season} statistics`}
                  className="ml-auto flex size-9 items-center justify-center rounded-lg text-mute hover:bg-red-50 hover:text-danger"
                >
                  <Trash2 className="size-4" aria-hidden="true" />
                </button>}
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
