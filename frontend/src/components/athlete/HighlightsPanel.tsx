'use client';

import { useEffect, useState, type FormEvent } from 'react';
import Link from 'next/link';
import { Clapperboard, Plus, Trash2 } from 'lucide-react';
import { addHighlight, CLIP_CATEGORIES, decideHighlight, deleteHighlight, getHighlights, highlightMatches, isTrustedEmbed, type Highlight, type HighlightInput, type HighlightMatch } from '@/lib/api-highlights';
import { AuthApiError } from '@/lib/auth';
import { positionLabel, SPORT_CONFIG } from '@/lib/sports';
import { clockLabel } from '@/lib/game-clock';
import type { SportKey } from '@/lib/types';
import { buttonClass } from '@/lib/ui';
import { formatDate } from '@/lib/utils';
import { Empty, Section } from '@/components/dashboard/parts';

type State = { highlights: Highlight[]; canAdd: boolean; canDecide: boolean };

/**
 * Video highlights on a portfolio. Hidden for anyone the API does not let see it, and hidden when there is nothing to
 * show and nothing the viewer can add.
 */
export function HighlightsPanel({ token, slug, firstName, sports }: { token: string; slug: string; firstName: string; sports: SportKey[] }) {
  const [state, setState] = useState<State | 'hidden' | 'failed' | null>(null);
  const [adding, setAdding] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    getHighlights(token, slug)
      .then(result => { if (active) setState(result); })
      .catch(cause => { if (active) setState(cause instanceof AuthApiError && (cause.status === 403 || cause.status === 404) ? 'hidden' : 'failed'); });
    return () => { active = false; };
  }, [token, slug]);

  if (state === 'hidden' || (typeof state === 'object' && state && state.highlights.length === 0 && !state.canAdd)) return null;

  async function run(action: () => Promise<(current: State) => State>) {
    setError('');
    try {
      const update = await action();
      setState(current => (typeof current === 'object' && current ? update(current) : current));
      return true;
    } catch (cause) {
      setError(cause instanceof AuthApiError ? cause.message : 'Could not save. Try again.');
      return false;
    }
  }

  const replace = (updated: Highlight) => (current: State) => ({ ...current, highlights: current.highlights.map(h => h.id === updated.id ? updated : h) });

  return (
    <div id="highlights" className="scroll-mt-24">
      <Section
        id="highlights-title"
        icon={Clapperboard}
        title="Highlights"
        description={`Match and training clips of ${firstName}. Clips added by coaches show only after the family approves.`}
        action={typeof state === 'object' && state?.canAdd && !adding
          ? <button type="button" onClick={() => setAdding(true)} className={buttonClass('primary', 'sm')}><Plus className="size-4" aria-hidden="true" />Add a clip</button>
          : undefined}
      >
        {state === null && <p role="status" className="text-sm text-mute">Loading highlights…</p>}
        {state === 'failed' && <p role="alert" className="text-sm text-danger">Could not load highlights.</p>}
        {error && <p role="alert" className="mb-3 text-sm text-danger">{error}</p>}
        {adding && (
          <AddClip
            token={token}
            slug={slug}
            sports={sports}
            onCancel={() => setAdding(false)}
            onSubmit={async input => {
              const saved = await run(async () => {
                const created = await addHighlight(token, slug, input);
                return current => ({ ...current, highlights: [created, ...current.highlights] });
              });
              if (saved) setAdding(false);
            }}
          />
        )}
        {typeof state === 'object' && state && state.highlights.length === 0 && !adding && <Empty>No clips yet. Paste a YouTube or Vimeo link.</Empty>}
        <ul className="grid gap-5 md:grid-cols-2">
          {typeof state === 'object' && state?.highlights.map(highlight => (
            <li key={highlight.id} className="rounded-xl border border-line p-3">
              <HighlightVideo highlight={highlight} />
              <div className="mt-2 flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className="font-semibold">{highlight.title}</p>
                  <p className="text-xs text-mute">
                    {SPORT_CONFIG[highlight.sport]?.label} · {formatDate(highlight.createdAt)}{highlight.addedBy && ` · added by ${highlight.addedBy}`}
                  </p>
                  <HighlightTags highlight={highlight} />
                  {highlight.description && <p className="mt-1 text-sm">{highlight.description}</p>}
                </div>
                {highlight.canDelete && (
                  <button type="button" aria-label={`Remove ${highlight.title}`} onClick={() => {
                    if (window.confirm('Remove this clip from the portfolio?')) void run(async () => { await deleteHighlight(token, highlight.id); return current => ({ ...current, highlights: current.highlights.filter(h => h.id !== highlight.id) }); });
                  }} className="flex size-11 shrink-0 items-center justify-center rounded-lg text-danger hover:bg-danger/10">
                    <Trash2 className="size-4" aria-hidden="true" />
                  </button>
                )}
              </div>
              {highlight.status !== 'PUBLISHED' && (
                <div className="mt-2 rounded-lg bg-sun-soft p-2 text-sm">
                  {highlight.status === 'AWAITING_FAMILY' ? 'Waiting for the family’s approval. Only the family and the person who added it can see it.' : 'The family did not approve this clip.'}
                  {highlight.status === 'AWAITING_FAMILY' && typeof state === 'object' && state?.canDecide && (
                    <div className="mt-2 flex gap-2">
                      <button type="button" onClick={() => void run(async () => replace(await decideHighlight(token, highlight.id, 'approve')))} className={buttonClass('primary', 'sm')}>Approve</button>
                      <button type="button" onClick={() => void run(async () => replace(await decideHighlight(token, highlight.id, 'reject')))} className={buttonClass('outline', 'sm')}>Reject</button>
                    </div>
                  )}
                </div>
              )}
            </li>
          ))}
        </ul>
      </Section>
    </div>
  );
}

export function HighlightVideo({ highlight }: { highlight: Highlight }) {
  if (!isTrustedEmbed(highlight.embedUrl)) return null;
  return <div className="aspect-video overflow-hidden rounded-lg bg-ink">
    <iframe src={highlight.embedUrl} title={highlight.title} className="size-full" loading="lazy"
      referrerPolicy="strict-origin-when-cross-origin" sandbox="allow-scripts allow-same-origin allow-presentation allow-popups"
      allow="encrypted-media; picture-in-picture; fullscreen" allowFullScreen />
  </div>;
}

export function HighlightTags({ highlight }: { highlight: Highlight }) {
  return <div className="mt-1 flex flex-wrap gap-x-3 gap-y-1 text-xs text-mute">
    {highlight.category && <span>{CLIP_CATEGORIES[highlight.category]}</span>}
    {highlight.position && <span>{positionLabel(highlight.sport, highlight.position)}</span>}
    {highlight.startSeconds !== null && <span>Starts at {clockLabel(highlight.startSeconds)}</span>}
    {highlight.competition && <Link className="underline" href={`/competitions/${highlight.competition.slug}`}>{highlight.competition.name}</Link>}
    {highlight.event && <Link className="underline" href={`/matches/${highlight.event.id}${highlight.play ? '#play-' + highlight.play.id : ''}`}>
      {highlight.play ? `Recorded play · ${highlight.play.type.replaceAll('_', ' ').toLowerCase()}` : highlight.event.title}
    </Link>}
  </div>;
}

function AddClip({ token, slug, sports, onCancel, onSubmit }: { token: string; slug: string; sports: SportKey[]; onCancel: () => void; onSubmit: (input: HighlightInput) => Promise<void> }) {
  const [busy, setBusy] = useState(false);
  const [sport, setSport] = useState(sports[0]);
  const [category, setCategory] = useState<keyof typeof CLIP_CATEGORIES>('MATCH');
  const [eventId, setEventId] = useState('');
  const [options, setOptions] = useState<HighlightMatch[]>();
  const [matchError, setMatchError] = useState(false);
  const selectedMatch = options?.find(match => match.id === eventId && match.sport === sport);

  useEffect(() => {
    let active = true;
    highlightMatches(token, slug)
      .then(matches => { if (active) setOptions(matches); })
      .catch(() => { if (active) setMatchError(true); });
    return () => { active = false; };
  }, [token, slug]);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const start = String(form.get('start') ?? '');
    setBusy(true);
    await onSubmit({
      url: String(form.get('url')).trim(),
      title: String(form.get('title')).trim(),
      description: String(form.get('description') ?? '').trim() || undefined,
      sport,
      category,
      position: String(form.get('position') ?? '') || undefined,
      event_id: eventId || undefined,
      action_id: String(form.get('action') ?? '') || undefined,
      start_seconds: start === '' ? undefined : Number(start),
    });
    setBusy(false);
  }

  return (
    <form onSubmit={submit} className="mb-5 grid gap-3 rounded-xl border border-pitch/30 bg-pitch-soft/30 p-4 sm:grid-cols-2" aria-label="Add a clip">
      <div className="sm:col-span-2">
        <label htmlFor="clip-url" className="label">YouTube or Vimeo link</label>
        <input id="clip-url" name="url" type="url" className="field" required maxLength={300} placeholder="https://youtu.be/…" pattern="https://.*" />
      </div>
      <div>
        <label htmlFor="clip-title" className="label">Title</label>
        <input id="clip-title" name="title" className="field" minLength={3} maxLength={120} required placeholder="Solo goal vs APR U17" />
      </div>
      <div>
        <label htmlFor="clip-sport" className="label">Sport</label>
        <select id="clip-sport" name="sport" className="field" value={sport} onChange={event => { setSport(event.target.value as SportKey); setEventId(''); }}>{sports.map(s => <option key={s} value={s}>{SPORT_CONFIG[s]?.label ?? s}</option>)}</select>
      </div>
      <div>
        <label htmlFor="clip-category" className="label">Category</label>
        <select id="clip-category" className="field" value={category} onChange={event => setCategory(event.target.value as keyof typeof CLIP_CATEGORIES)}>
          {Object.entries(CLIP_CATEGORIES).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
        </select>
      </div>
      <div>
        <label htmlFor="clip-position" className="label">Position</label>
        <select key={sport} id="clip-position" name="position" className="field">
          <option value="">No position tag</option>
          {SPORT_CONFIG[sport]?.positions.map(item => <option key={item.code} value={item.code}>{item.label}</option>)}
        </select>
      </div>
      <div>
        <label htmlFor="clip-start" className="label">Video start (seconds)</label>
        <input id="clip-start" name="start" type="number" min={0} max={86400} className="field" placeholder="Use the link’s timestamp" />
      </div>
      <div>
        <label htmlFor="clip-match" className="label">Match</label>
        <select id="clip-match" className="field" value={eventId} onChange={event => setEventId(event.target.value)} required={category === 'VERIFIED'}>
          <option value="">{matchError ? 'Could not load matches' : options ? 'Select a finalized match' : 'Loading matches…'}</option>
          {options?.filter(match => match.sport === sport).map(match => <option key={match.id} value={match.id}>{match.title} · {match.date}</option>)}
        </select>
      </div>
      {selectedMatch && <div>
        <label htmlFor="clip-action" className="label">Recorded play</label>
        <select key={eventId} id="clip-action" name="action" className="field" required={category === 'VERIFIED'}>
          <option value="">Choose a play</option>
          {selectedMatch.actions.map(play => <option key={play.id} value={play.id}>
            {play.type.replaceAll('_', ' ')} · Period {play.period}{play.secondsRemaining === null ? '' : ' · ' + clockLabel(play.secondsRemaining)}
          </option>)}
        </select>
      </div>}
      <div className="sm:col-span-2">
        <label htmlFor="clip-description" className="label">Description <span className="font-normal text-mute">(optional)</span></label>
        <input id="clip-description" name="description" className="field" maxLength={500} />
      </div>
      <div className="flex gap-2 sm:col-span-2">
        <button disabled={busy} className={buttonClass('primary', 'md')}>{busy ? 'Adding…' : 'Add clip'}</button>
        <button type="button" onClick={onCancel} className={buttonClass('ghost', 'md')}>Cancel</button>
      </div>
    </form>
  );
}
