'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { AlarmClock, ClipboardList, KanbanSquare, Search, X } from 'lucide-react';
import {
  getCase, listCases, removeCase, stageLabel, STAGES, updateCase,
  type CaseChanges, type RecruitmentCase, type RecruitmentStage,
} from '@/lib/api-recruitment';
import { SPORT_CONFIG } from '@/lib/sports';
import { canViewTalent, useSession } from '@/lib/session';
import { buttonClass } from '@/lib/ui';
import { cn } from '@/lib/utils';
import { PageHeader } from '@/components/layout/PageHeader';

const dateFormat = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
const formatDate = (iso: string) => dateFormat.format(new Date(iso));

/** "Central mid · 16 · Huye" */
function athleteLine(item: RecruitmentCase): string {
  const { athlete } = item;
  const position = athlete.sport && athlete.position
    ? SPORT_CONFIG[athlete.sport]?.positions.find(p => p.code === athlete.position)?.label ?? athlete.position
    : athlete.sport ? SPORT_CONFIG[athlete.sport]?.label : null;
  return [position, String(athlete.age), athlete.district].filter(Boolean).join(' · ');
}

/**
 * A scout's private recruitment board: one column per stage, a card per athlete, and a side panel with notes,
 * follow-up reminders and the stage history.
 */
export function RecruitmentPipeline() {
  const { apiUser, accessToken, ready } = useSession();
  const allowed = canViewTalent(apiUser);
  const params = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();
  const openId = params.get('case');
  const monitoring = params.get('monitoring') === '1';

  const [cases, setCases] = useState<RecruitmentCase[] | null>(null);
  const [error, setError] = useState('');
  const [busyId, setBusyId] = useState<string | null>(null);

  useEffect(() => {
    if (!accessToken || !allowed) return;
    let active = true;
    listCases(accessToken)
      .then(data => { if (active) { setCases(data); setError(''); } })
      .catch(cause => { if (active) setError(cause instanceof Error ? cause.message : 'Could not load your pipeline.'); });
    return () => { active = false; };
  }, [accessToken, allowed]);

  const open = (id: string | null) => {
    const next = new URLSearchParams(params.toString());
    if (id) next.set('case', id); else next.delete('case');
    router.replace(`${pathname}${next.size ? `?${next}` : ''}`, { scroll: false });
  };

  /** Applies a change and puts the saved case back on the board. */
  async function change(id: string, changes: CaseChanges): Promise<RecruitmentCase | null> {
    if (!accessToken) return null;
    setBusyId(id);
    setError('');
    try {
      const saved = await updateCase(accessToken, id, changes);
      setCases(current => current?.map(item => (item.id === id ? saved : item)) ?? null);
      return saved;
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not save. Try again.');
      return null;
    } finally {
      setBusyId(null);
    }
  }

  async function remove(id: string) {
    if (!accessToken) return;
    setBusyId(id);
    try {
      await removeCase(accessToken, id);
      setCases(current => current?.filter(item => item.id !== id) ?? null);
      open(null);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not remove. Try again.');
    } finally {
      setBusyId(null);
    }
  }

  if (!ready) return <div className="container-page py-10 text-mute" role="status">Loading your account…</div>;

  if (!accessToken || !allowed) {
    return (
      <div className="container-page py-10">
        <div className="panel mx-auto max-w-xl p-6">
          <h1 className="text-2xl font-extrabold">The recruitment pipeline is for verified scouts, coaches and clubs</h1>
          <p className="mt-2 text-sm text-mute">Sign in with an approved scout, coach or club account to track athletes you are recruiting.</p>
          <Link href="/scout" className={buttonClass('primary', 'md', 'mt-5')}>Go to discovery</Link>
        </div>
      </div>
    );
  }

  const due = cases?.filter(item => item.followUpDue).length ?? 0;
  const selected = cases?.find(item => item.id === openId) ?? null;
  const visibleStages = monitoring ? STAGES.filter(stage => stage.value === 'OBSERVING') : STAGES;
  const visibleCases = monitoring ? cases?.filter(item => item.stage === 'OBSERVING') : cases;

  return (
    <div className="container-page py-8">
      <PageHeader
        icon={KanbanSquare}
        title={monitoring ? 'Players being monitored' : 'Recruitment pipeline'}
        description="Track athletes from first sighting to a decision. Assigned scouts can see the cases shared with them."
        actions={
          <div className="flex flex-wrap gap-2">
            <Link href={monitoring ? '/scout/pipeline' : '/scout/pipeline?monitoring=1'} className={buttonClass('outline', 'md')}>{monitoring ? 'All stages' : 'Under observation'}</Link>
            <Link href="/scout" className={buttonClass('outline', 'md')}><Search className="h-4 w-4" aria-hidden="true" />Discover athletes</Link>
            <Link href="/scout/reports" className={buttonClass('outline', 'md')}><ClipboardList className="h-4 w-4" aria-hidden="true" />Scouting reports</Link>
          </div>
        }
      />

      {error && <p role="alert" className="mb-4 rounded-xl bg-danger/10 p-3 text-sm font-medium text-danger">{error}</p>}
      {due > 0 && (
        <p className="mb-4 flex items-center gap-2 rounded-xl bg-sun-soft p-3 text-sm font-medium text-ink">
          <AlarmClock className="h-4 w-4" aria-hidden="true" />
          {due === 1 ? '1 follow-up is due.' : `${due} follow-ups are due.`}
        </p>
      )}

      {cases === null && !error ? (
        <p className="text-mute" role="status">Loading your pipeline…</p>
      ) : visibleCases && visibleCases.length === 0 ? (
        <div className="panel p-8 text-center">
          <p className="font-semibold">{monitoring ? 'No players are under observation.' : 'Your pipeline is empty.'}</p>
          <p className="mt-1 text-sm text-mute">Open an athlete&apos;s portfolio and choose &ldquo;Add to pipeline&rdquo; to start tracking them.</p>
          <Link href="/scout" className={buttonClass('primary', 'md', 'mt-4')}>Discover athletes</Link>
        </div>
      ) : (
        <div className="-mx-4 overflow-x-auto px-4 pb-4">
          <div className={monitoring ? 'grid max-w-xl gap-3' : 'grid min-w-[1100px] grid-cols-7 gap-3'}>
            {visibleStages.map(stage => {
              const column = cases?.filter(item => item.stage === stage.value) ?? [];
              return (
                <section key={stage.value} aria-labelledby={`stage-${stage.value}`} className="rounded-2xl bg-pitch-soft/60 p-2">
                  <h2 id={`stage-${stage.value}`} className="flex items-center justify-between px-1 py-2 text-xs font-bold uppercase tracking-wide text-mute">
                    {stage.label}
                    <span className="rounded-full bg-white px-2 py-0.5 text-ink">{column.length}</span>
                  </h2>
                  <ul className="space-y-2">
                    {column.map(item => (
                      <li key={item.id} className="panel p-3">
                        <button type="button" onClick={() => open(item.id)} className="block w-full text-left">
                          <span className="block font-semibold">{item.athlete.firstName} {item.athlete.lastName}</span>
                          <span className="block text-xs text-mute">{athleteLine(item)}</span>
                          {item.followUpOn && (
                            <span className={cn('mt-2 inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-medium', item.followUpDue ? 'bg-sun-soft text-ink' : 'bg-pitch-soft text-ink')}>
                              <AlarmClock className="h-3 w-3" aria-hidden="true" />
                              {formatDate(item.followUpOn)}
                            </span>
                          )}
                        </button>
                        <label className="mt-2 block text-xs text-mute">
                          <span className="sr-only">Stage for {item.athlete.firstName}</span>
                          <select
                            value={item.stage}
                            disabled={busyId === item.id}
                            onChange={event => void change(item.id, { stage: event.target.value as RecruitmentStage })}
                            className="w-full rounded-lg border border-line bg-white px-2 py-1 text-xs"
                          >
                            {STAGES.map(option => <option key={option.value} value={option.value}>{option.label}</option>)}
                          </select>
                        </label>
                      </li>
                    ))}
                  </ul>
                </section>
              );
            })}
          </div>
        </div>
      )}

      {openId && accessToken && (
        <CasePanel
          key={openId}
          token={accessToken}
          id={openId}
          summary={selected}
          busy={busyId === openId}
          onClose={() => open(null)}
          onChange={changes => change(openId, changes)}
          onRemove={() => void remove(openId)}
        />
      )}
    </div>
  );
}

function CasePanel({ token, id, summary, busy, onClose, onChange, onRemove }: {
  token: string;
  id: string;
  summary: RecruitmentCase | null;
  busy: boolean;
  onClose: () => void;
  onChange: (changes: CaseChanges) => Promise<RecruitmentCase | null>;
  onRemove: () => void;
}) {
  const [detail, setDetail] = useState<RecruitmentCase | null>(null);
  const [loadError, setLoadError] = useState('');
  const [notes, setNotes] = useState(summary?.notes ?? '');
  const [followUpOn, setFollowUpOn] = useState(summary?.followUpOn ?? '');
  const [followUpNote, setFollowUpNote] = useState(summary?.followUpNote ?? '');
  const [stageNote, setStageNote] = useState('');
  const [saved, setSaved] = useState(false);
  const [confirmRemove, setConfirmRemove] = useState(false);

  useEffect(() => {
    let active = true;
    getCase(token, id)
      .then(data => {
        if (!active) return;
        setDetail(data);
        setNotes(data.notes);
        setFollowUpOn(data.followUpOn ?? '');
        setFollowUpNote(data.followUpNote);
      })
      .catch(cause => { if (active) setLoadError(cause instanceof Error ? cause.message : 'Could not open this athlete.'); });
    return () => { active = false; };
  }, [token, id]);

  const item = detail ?? summary;
  const today = new Date().toISOString().slice(0, 10);

  async function save(changes: CaseChanges) {
    setSaved(false);
    const result = await onChange(changes);
    if (result) {
      setDetail(result);
      setSaved(true);
      setStageNote('');
    }
  }

  return (
    <div className="fixed inset-0 z-40 flex justify-end bg-ink/30" role="dialog" aria-modal="true" aria-labelledby="case-title" onClick={onClose}>
      <div className="h-full w-full max-w-md overflow-y-auto bg-white p-5 shadow-xl" onClick={event => event.stopPropagation()}>
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 id="case-title" className="text-xl font-extrabold">{item ? `${item.athlete.firstName} ${item.athlete.lastName}` : 'Athlete'}</h2>
            {item && <p className="text-sm text-mute">{athleteLine(item)}</p>}
          </div>
          <button type="button" onClick={onClose} aria-label="Close" className="rounded-lg p-2 hover:bg-pitch-soft"><X className="h-5 w-5" aria-hidden="true" /></button>
        </div>

        {loadError && <p role="alert" className="mt-4 text-sm text-danger">{loadError}</p>}

        {item && (
          <>
            <div className="mt-4 flex flex-wrap gap-2">
              <Link href={`/athletes/${item.athlete.slug}`} className={buttonClass('outline', 'sm')}>Open portfolio</Link>
              <Link href={`/scout/reports/new?athlete=${item.athlete.id}`} className={buttonClass('outline', 'sm')}>Write a report</Link>
            </div>

            <fieldset className="mt-6 space-y-2" disabled={busy}>
              <legend className="text-sm font-bold">Stage</legend>
              <select
                value={item.stage}
                onChange={event => void save({ stage: event.target.value as RecruitmentStage, ...(stageNote.trim() ? { stage_note: stageNote.trim() } : {}) })}
                className="w-full rounded-lg border border-line px-3 py-2"
                aria-label="Stage"
              >
                {STAGES.map(option => <option key={option.value} value={option.value}>{option.label}</option>)}
              </select>
              <input
                value={stageNote}
                onChange={event => setStageNote(event.target.value)}
                maxLength={500}
                placeholder="Reason for the next stage change (optional)"
                className="w-full rounded-lg border border-line px-3 py-2 text-sm"
                aria-label="Reason for the next stage change"
              />
              <p className="text-xs text-mute">In this stage since {formatDate(item.stageChangedAt)}.</p>
            </fieldset>

            <section className="mt-6 space-y-2">
              <h3 className="text-sm font-bold">Responsible scout</h3>
              <p className="text-sm text-mute">{item.assignee ?? 'Case owner'}</p>
              {item.canAssign && <>
                <form className="flex items-end gap-2" onSubmit={event => {
                  event.preventDefault();
                  const form = event.currentTarget;
                  const email = String(new FormData(form).get('email')).trim();
                  if (email) void save({ assignee_email: email });
                }}>
                  <label className="label flex-1">Scout’s account email<input type="email" name="email" className="field" required maxLength={254} /></label>
                  <button disabled={busy} className={buttonClass('outline', 'sm')}>Assign</button>
                </form>
                <p className="text-xs text-mute">The assigned scout can read the case and update its stage, notes and follow-up.</p>
                {item.assignee && <button type="button" disabled={busy} className="text-sm text-danger" onClick={() => void save({ assignee_email: null })}>Remove assignment</button>}
              </>}
            </section>

            <form
              className="mt-6 space-y-3"
              onSubmit={event => {
                event.preventDefault();
                void save({ notes: notes.trim() || null, follow_up_on: followUpOn || null, follow_up_note: followUpNote.trim() || null });
              }}
            >
              <label className="block text-sm font-bold">
                Private notes
                <textarea value={notes} onChange={event => setNotes(event.target.value)} rows={5} maxLength={5000} className="mt-1 w-full rounded-lg border border-line px-3 py-2 text-sm font-normal" />
              </label>
              <div className="grid grid-cols-[150px_1fr] gap-2">
                <label className="block text-sm font-bold">
                  Follow up on
                  <input type="date" min={today} value={followUpOn} onChange={event => setFollowUpOn(event.target.value)} className="mt-1 w-full rounded-lg border border-line px-2 py-2 text-sm font-normal" />
                </label>
                <label className="block text-sm font-bold">
                  Reminder
                  <input value={followUpNote} onChange={event => setFollowUpNote(event.target.value)} maxLength={200} placeholder="e.g. Watch the next home match" className="mt-1 w-full rounded-lg border border-line px-3 py-2 text-sm font-normal" />
                </label>
              </div>
              <p className="text-xs text-mute">The responsible scout gets the reminder on the follow-up date.</p>
              <div className="flex items-center gap-3">
                <button type="submit" disabled={busy} className={buttonClass('primary', 'md')}>{busy ? 'Saving…' : 'Save'}</button>
                {saved && <span role="status" className="text-sm text-mute">Saved.</span>}
              </div>
            </form>

            {detail?.history && detail.history.length > 0 && (
              <section className="mt-8" aria-labelledby="history-title">
                <h3 id="history-title" className="text-sm font-bold">History</h3>
                <ol className="mt-2 space-y-3 border-l border-line pl-4">
                  {detail.history.map((change, index) => (
                    <li key={index} className="text-sm">
                      <span className="font-semibold">{change.from ? `${stageLabel(change.from)} → ${change.toLabel}` : `Added as ${change.toLabel.toLowerCase()}`}</span>
                      <span className="block text-xs text-mute">{formatDate(change.at)}</span>
                      {change.note && <span className="block text-mute">{change.note}</span>}
                    </li>
                  ))}
                </ol>
              </section>
            )}

            {item.canAssign && <div className="mt-8 border-t border-line pt-4">
              {confirmRemove ? (
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-sm">Remove {item.athlete.firstName} and their history from your pipeline?</span>
                  <button type="button" onClick={onRemove} disabled={busy} className={buttonClass('danger', 'sm')}>Remove</button>
                  <button type="button" onClick={() => setConfirmRemove(false)} className={buttonClass('outline', 'sm')}>Keep</button>
                </div>
              ) : (
                <button type="button" onClick={() => setConfirmRemove(true)} className="text-sm font-medium text-danger hover:underline">Remove from pipeline</button>
              )}
            </div>}
          </>
        )}
      </div>
    </div>
  );
}
