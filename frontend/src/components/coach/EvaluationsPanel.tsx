'use client';

import { useEffect, useState, type FormEvent } from 'react';
import { ClipboardCheck, Plus, Trash2 } from 'lucide-react';
import { EVALUATION_ATTRIBUTES, type EvaluationAttribute } from '@/lib/api-evaluations';
import { addEvaluation, deleteEvaluation, getEvaluations, MIN_RATED, type EvaluationInput, type PlayerEvaluation } from '@/lib/api-evaluations';
import { AuthApiError } from '@/lib/auth';
import { positionLabel, SPORT_CONFIG } from '@/lib/sports';
import type { SportKey } from '@/lib/types';
import { buttonClass } from '@/lib/ui';
import { formatDate } from '@/lib/utils';
import { Empty, Section } from '@/components/dashboard/parts';
import { RadarChart } from '@/components/ui/RadarChart';

const attributeLabel = (key: string) => EVALUATION_ATTRIBUTES.find(a => a.key === key)?.label ?? key;

/**
 * Coach evaluations on an athlete's portfolio. The family and club see all of them; scouts see the ones coaches
 * shared. Hidden entirely for anyone the API does not let read them.
 */
export function EvaluationsPanel({ token, slug, firstName, sports, onChanged }: { token: string; slug: string; firstName: string; sports: { sport: SportKey; position?: string }[]; onChanged?: () => void }) {
  const [state, setState] = useState<{ evaluations: PlayerEvaluation[]; canWrite: boolean } | 'hidden' | 'failed' | null>(null);
  const [writing, setWriting] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    getEvaluations(token, slug)
      .then(result => { if (active) setState(result); })
      .catch(cause => {
        if (active) setState(cause instanceof AuthApiError && (cause.status === 403 || cause.status === 404) ? 'hidden' : 'failed');
      });
    return () => { active = false; };
  }, [token, slug]);

  if (state === 'hidden') return null;

  async function remove(evaluation: PlayerEvaluation) {
    if (typeof state !== 'object' || state === null || !window.confirm('Delete this evaluation? This cannot be undone.')) return;
    try {
      await deleteEvaluation(token, evaluation.id);
      setState({ ...state, evaluations: state.evaluations.filter(item => item.id !== evaluation.id) });
      onChanged?.();
    } catch {
      setError('Could not delete the evaluation.');
    }
  }

  const evaluations = typeof state === 'object' && state ? state.evaluations : [];
  const latest = evaluations[0];
  const previous = latest ? evaluations.find(item => item.id !== latest.id && item.sport === latest.sport) : undefined;
  const axes = latest ? latest.ratings.map(rating => ({ key: rating.key, label: attributeLabel(rating.key), max: 10 })) : [];
  const scoreOf = (evaluation: PlayerEvaluation, key: string) => evaluation.ratings.find(rating => rating.key === key)?.score ?? null;

  return (
    <div id="evaluations" className="scroll-mt-24">
      <Section
        id="evaluations-title"
        icon={ClipboardCheck}
        title="Coach evaluations"
        description={`Scores from ${firstName}'s coaches, each with the evidence behind it.`}
        action={typeof state === 'object' && state?.canWrite && !writing
          ? <button type="button" onClick={() => setWriting(true)} className={buttonClass('primary', 'sm')}><Plus className="size-4" aria-hidden="true" />New evaluation</button>
          : undefined}
      >
        {state === null && <p role="status" className="text-sm text-mute">Loading evaluations…</p>}
        {state === 'failed' && <p role="alert" className="text-sm text-danger">Could not load evaluations. Refresh to try again.</p>}
        {error && <p role="alert" className="mb-3 text-sm text-danger">{error}</p>}

        {writing && typeof state === 'object' && state && (
          <EvaluationForm
            token={token}
            slug={slug}
            sports={sports}
            onCancel={() => setWriting(false)}
            onSaved={evaluation => { setState({ ...state, evaluations: [evaluation, ...state.evaluations] }); setWriting(false); onChanged?.(); }}
          />
        )}

        {typeof state === 'object' && state && evaluations.length === 0 && !writing && (
          <Empty>{state.canWrite ? `No evaluations yet. Rate ${firstName} on what you have seen in training and matches.` : 'No evaluations yet.'}</Empty>
        )}

        {latest && (
          <>
            <RadarChart
              axes={axes}
              series={[
                { id: latest.id, name: `${formatDate(latest.evaluatedOn)} · ${latest.overall}/10`, values: axes.map(axis => scoreOf(latest, axis.key)) },
                ...(previous ? [{ id: previous.id, name: `${formatDate(previous.evaluatedOn)} · ${previous.overall}/10`, values: axes.map(axis => scoreOf(previous, axis.key)) }] : []),
              ]}
            />
            <ul className="mt-6 space-y-4">
              {evaluations.map(evaluation => <EvaluationCard key={evaluation.id} evaluation={evaluation} onDelete={() => void remove(evaluation)} />)}
            </ul>
          </>
        )}
      </Section>
    </div>
  );
}

function EvaluationCard({ evaluation, onDelete }: { evaluation: PlayerEvaluation; onDelete: () => void }) {
  return (
    <li className="rounded-xl border border-line p-4">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <p className="font-semibold">
            {SPORT_CONFIG[evaluation.sport]?.label ?? evaluation.sport}
            {evaluation.position && ` · ${positionLabel(evaluation.sport, evaluation.position)}`}
            {evaluation.period && ` · ${evaluation.period}`}
          </p>
          <p className="text-sm text-mute">
            {formatDate(evaluation.evaluatedOn)} · {evaluation.author?.name ?? 'Coach'}, {evaluation.organization.name}
            {evaluation.sharedWithScouts && ' · Shared with scouts'}
          </p>
        </div>
        <div className="flex items-center gap-3">
          <span className="rounded-lg bg-pitch-soft px-2.5 py-1 text-lg font-extrabold text-pitch-dark">{evaluation.overall}<span className="text-xs font-semibold">/10</span></span>
          {evaluation.mine && (
            <button type="button" onClick={onDelete} aria-label="Delete this evaluation" className="flex size-11 items-center justify-center rounded-lg text-danger hover:bg-danger/10">
              <Trash2 className="size-4" aria-hidden="true" />
            </button>
          )}
        </div>
      </div>
      <p className="mt-3 text-sm">{evaluation.summary}</p>
      <dl className="mt-3 grid gap-2 sm:grid-cols-2">
        {evaluation.ratings.map(rating => (
          <div key={rating.key} className="rounded-lg bg-chalk p-2.5 text-sm">
            <dt className="flex justify-between font-medium"><span>{attributeLabel(rating.key)}</span><span className="tabular-nums">{rating.score}/10</span></dt>
            <dd className="mt-0.5 text-mute">{rating.evidence}</dd>
          </div>
        ))}
      </dl>
      {(evaluation.strengths || evaluation.areasToImprove) && (
        <div className="mt-3 grid gap-3 text-sm sm:grid-cols-2">
          {evaluation.strengths && <div><p className="font-semibold">Strengths</p><p className="text-mute">{evaluation.strengths}</p></div>}
          {evaluation.areasToImprove && <div><p className="font-semibold">To improve</p><p className="text-mute">{evaluation.areasToImprove}</p></div>}
        </div>
      )}
    </li>
  );
}

function EvaluationForm({ token, slug, sports, onCancel, onSaved }: {
  token: string;
  slug: string;
  sports: { sport: SportKey; position?: string }[];
  onCancel: () => void;
  onSaved: (evaluation: PlayerEvaluation) => void;
}) {
  const [sport, setSport] = useState<SportKey>(sports[0]?.sport ?? 'SOCCER');
  const [scores, setScores] = useState<Partial<Record<EvaluationAttribute, { score: number; evidence: string }>>>({});
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const today = new Date().toISOString().slice(0, 10);

  function setScore(key: EvaluationAttribute, score: number | null) {
    setScores(current => {
      const next = { ...current };
      if (score === null) delete next[key];
      else next[key] = { score, evidence: current[key]?.evidence ?? '' };
      return next;
    });
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const rated = Object.entries(scores);
    if (rated.length < MIN_RATED) return setError(`Rate at least ${MIN_RATED} attributes.`);
    if (rated.some(([, value]) => (value?.evidence.trim().length ?? 0) < 5)) return setError('Give the evidence for every score: what you saw and when.');

    const input: EvaluationInput = {
      sport,
      position: sports.find(s => s.sport === sport)?.position ?? null,
      evaluated_on: String(form.get('evaluated_on')),
      period: String(form.get('period') ?? '').trim() || null,
      ratings: Object.fromEntries(rated.map(([key, value]) => [key, { score: value!.score, evidence: value!.evidence.trim() }])),
      strengths: String(form.get('strengths') ?? '').trim() || null,
      areas_to_improve: String(form.get('areas_to_improve') ?? '').trim() || null,
      summary: String(form.get('summary') ?? '').trim(),
      shared_with_scouts: form.get('shared_with_scouts') === 'on',
    };
    setBusy(true);
    setError('');
    try {
      onSaved(await addEvaluation(token, slug, input));
    } catch (cause) {
      setError(cause instanceof AuthApiError ? cause.message : 'Could not save the evaluation. Try again.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit} className="mb-6 space-y-4 rounded-xl border border-pitch/30 bg-pitch-soft/30 p-4" aria-label="New evaluation">
      <div className="grid gap-3 sm:grid-cols-3">
        <div>
          <label htmlFor="evaluation-sport" className="label">Sport</label>
          <select id="evaluation-sport" className="field" value={sport} onChange={event => setSport(event.target.value as SportKey)}>
            {(sports.length ? sports.map(s => s.sport) : (['SOCCER'] as SportKey[])).map(key => <option key={key} value={key}>{SPORT_CONFIG[key].label}</option>)}
          </select>
        </div>
        <div>
          <label htmlFor="evaluation-date" className="label">Date</label>
          <input id="evaluation-date" name="evaluated_on" type="date" className="field" defaultValue={today} max={today} required />
        </div>
        <div>
          <label htmlFor="evaluation-period" className="label">Period <span className="font-normal text-mute">(optional)</span></label>
          <input id="evaluation-period" name="period" className="field" maxLength={60} placeholder="Term 1 2027" />
        </div>
      </div>

      <fieldset>
        <legend className="label">Scores (rate at least {MIN_RATED}, with the evidence for each)</legend>
        <div className="space-y-2">
          {EVALUATION_ATTRIBUTES.map(attribute => {
            const value = scores[attribute.key];
            return (
              <div key={attribute.key} className="rounded-lg bg-white p-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <label htmlFor={`score-${attribute.key}`} className="text-sm font-medium">{attribute.label}</label>
                  <select id={`score-${attribute.key}`} className="field w-36" value={value?.score ?? ''} onChange={event => setScore(attribute.key, event.target.value ? Number(event.target.value) : null)}>
                    <option value="">Not rated</option>
                    {Array.from({ length: 10 }, (_, i) => i + 1).map(n => <option key={n} value={n}>{n} / 10</option>)}
                  </select>
                </div>
                {value && (
                  <>
                    <label htmlFor={`evidence-${attribute.key}`} className="sr-only">Evidence for {attribute.label}</label>
                    <input
                      id={`evidence-${attribute.key}`}
                      className="field mt-2"
                      maxLength={300}
                      required
                      placeholder="What you saw and when, e.g. “Won 6 of 8 tackles vs APR U17”"
                      value={value.evidence}
                      onChange={event => setScores(current => ({ ...current, [attribute.key]: { score: value.score, evidence: event.target.value } }))}
                    />
                  </>
                )}
              </div>
            );
          })}
        </div>
      </fieldset>

      <div>
        <label htmlFor="evaluation-summary" className="label">Summary</label>
        <textarea id="evaluation-summary" name="summary" rows={3} className="field py-2" minLength={10} maxLength={3000} required />
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        <div>
          <label htmlFor="evaluation-strengths" className="label">Strengths <span className="font-normal text-mute">(optional)</span></label>
          <textarea id="evaluation-strengths" name="strengths" rows={2} className="field py-2" maxLength={2000} />
        </div>
        <div>
          <label htmlFor="evaluation-improve" className="label">To improve <span className="font-normal text-mute">(optional)</span></label>
          <textarea id="evaluation-improve" name="areas_to_improve" rows={2} className="field py-2" maxLength={2000} />
        </div>
      </div>
      <label className="flex items-start gap-2 text-sm">
        <input type="checkbox" name="shared_with_scouts" className="mt-0.5 size-4 accent-pitch" />
        <span>Share with approved scouts and clubs. The family always sees every evaluation.</span>
      </label>

      {error && <p role="alert" className="text-sm font-medium text-danger">{error}</p>}
      <div className="flex gap-2">
        <button disabled={busy} className={buttonClass('primary', 'md')}>{busy ? 'Saving…' : 'Save evaluation'}</button>
        <button type="button" onClick={onCancel} className={buttonClass('ghost', 'md')}>Cancel</button>
      </div>
    </form>
  );
}
