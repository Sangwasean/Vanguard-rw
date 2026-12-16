'use client';

import { useEffect, useState, type FormEvent } from 'react';
import Link from 'next/link';
import { NotebookPen, Trash2 } from 'lucide-react';
import { addCoachNote, deleteCoachNote, getCoachNotes, type CoachNote } from '@/lib/api-coaches';
import { AuthApiError } from '@/lib/auth';
import { buttonClass } from '@/lib/ui';
import { formatDate } from '@/lib/utils';
import { Empty, Section } from '@/components/dashboard/parts';
import { Avatar } from '@/components/ui/Avatar';

const MAX_LENGTH = 1000;

/**
 * Coach notes on an athlete. Their coaches write them; the family, coaches and registrars read them. Hidden entirely
 * for anyone the API does not let read the notes.
 */
export function CoachNotesPanel({ token, slug, firstName }: { token: string; slug: string; firstName: string }) {
  const [state, setState] = useState<{ notes: CoachNote[]; canWrite: boolean } | 'hidden' | 'failed' | null>(null);
  const [draft, setDraft] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    getCoachNotes(token, slug)
      .then((result) => { if (active) setState(result); })
      .catch((cause) => {
        if (!active) return;
        setState(cause instanceof AuthApiError && (cause.status === 403 || cause.status === 404) ? 'hidden' : 'failed');
      });
    return () => { active = false; };
  }, [token, slug]);

  if (state === 'hidden') return null;

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (busy || draft.trim().length < 3 || typeof state !== 'object' || state === null) return;
    setBusy(true);
    setError('');
    try {
      const note = await addCoachNote(token, slug, draft.trim());
      setState({ ...state, notes: [note, ...state.notes] });
      setDraft('');
    } catch (cause) {
      setError(cause instanceof AuthApiError ? cause.message : 'Could not save the note. Try again.');
    } finally {
      setBusy(false);
    }
  }

  async function remove(note: CoachNote) {
    if (typeof state !== 'object' || state === null || !window.confirm('Delete this note from the athlete’s profile?')) return;
    try {
      await deleteCoachNote(token, note.id);
      setState({ ...state, notes: state.notes.filter((item) => item.id !== note.id) });
    } catch {
      setError('Could not delete the note.');
    }
  }

  return (
    <Section
      id="coach-notes"
      icon={NotebookPen}
      title="Coach notes"
      description={`Training focus and feedback from ${firstName}’s coaches. The profile owner can read every note.`}
    >
      {state === 'failed' ? (
        <Empty>Could not load coach notes.</Empty>
      ) : state === null ? (
        <p className="text-sm text-mute" role="status">Loading notes…</p>
      ) : (
        <>
          {state.canWrite && (
            <form onSubmit={(event) => void submit(event)} className="mb-5">
              <label htmlFor="coach-note" className="text-sm font-semibold">Add a note</label>
              <textarea
                id="coach-note"
                className="field mt-1.5 min-h-24"
                maxLength={MAX_LENGTH}
                placeholder={`For example: what ${firstName} is working on this month, or feedback from the last match`}
                value={draft}
                onChange={(event) => setDraft(event.target.value)}
              />
              <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
                <p className="text-xs text-mute">{draft.length}/{MAX_LENGTH} · Keep it about sport. The profile owner will be notified.</p>
                <button type="submit" disabled={busy || draft.trim().length < 3} className={buttonClass('primary', 'sm')}>
                  {busy ? 'Saving…' : 'Save note'}
                </button>
              </div>
              {error && <p role="alert" className="mt-2 text-sm text-danger">{error}</p>}
            </form>
          )}
          {state.notes.length === 0 ? (
            <Empty>No coach notes yet.</Empty>
          ) : (
            <ol className="space-y-3">
              {state.notes.map((note) => (
                <li key={note.id} className="rounded-xl bg-chalk p-3.5">
                  <div className="flex items-start justify-between gap-3">
                    <p className="flex min-w-0 flex-wrap items-center gap-x-2 text-sm">
                      {note.author && <Avatar name={note.author.name} src={note.author.avatarUrl} size="xs" />}
                      {note.author ? (
                        <Link href={`/coaches/${note.author.id}`} className="font-semibold hover:underline">{note.author.name}</Link>
                      ) : (
                        <span className="font-semibold">Former coach</span>
                      )}
                      <span className="text-mute"> · {note.organization.name} · {formatDate(note.createdAt)}</span>
                    </p>
                    {note.mine && (
                      <button type="button" onClick={() => void remove(note)} className={buttonClass('ghost', 'sm', '-my-1 shrink-0')}>
                        <Trash2 className="size-4" aria-hidden="true" />
                        <span className="sr-only">Delete note</span>
                      </button>
                    )}
                  </div>
                  <p className="mt-1.5 whitespace-pre-line text-[15px]">{note.body}</p>
                </li>
              ))}
            </ol>
          )}
        </>
      )}
    </Section>
  );
}
