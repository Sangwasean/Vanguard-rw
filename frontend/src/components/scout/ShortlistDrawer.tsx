'use client';

import { useEffect, useRef } from 'react';
import Link from 'next/link';
import { Columns3, X } from 'lucide-react';
import { buttonClass } from '@/lib/ui';
import type { Athlete } from '@/lib/types';
import { fullName } from '@/lib/utils';
import { Avatar } from '@/components/ui/Avatar';
import { NamedShortlists } from './NamedShortlists';

export function ShortlistDrawer({
  open, onClose, athletes, notes, onNote, onRemove, busy, error, token,
}: {
  busy: boolean;
  error: string;
  token?: string | null;
  open: boolean;
  onClose: () => void;
  athletes: Athlete[];
  notes: Record<string, string>;
  onNote: (athlete: Athlete, text: string) => void;
  onRemove: (athlete: Athlete) => void;
}) {
  const closeRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) return;
    closeRef.current?.focus();
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex justify-end">
      <button type="button" aria-label="Close shortlist" className="absolute inset-0 bg-ink/50" onClick={onClose} tabIndex={-1} />
      <aside role="dialog" aria-modal="true" aria-labelledby="shortlist-title" className="relative flex h-full w-full max-w-md flex-col bg-white shadow-xl">
        <header className="flex items-center justify-between border-b border-line px-4 py-3">
          <h2 id="shortlist-title" className="text-lg font-bold">Your shortlist ({athletes.length})</h2>
          <button ref={closeRef} type="button" onClick={onClose} aria-label="Close" className="flex h-11 w-11 items-center justify-center rounded-lg hover:bg-pitch-soft">
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </header>
        <div className="flex-1 space-y-4 overflow-y-auto p-4">
          {token && <NamedShortlists token={token} athletes={athletes} />}
          {error && <p role="alert" className="text-danger">{error}</p>}
          {busy && !error && <p role="status">Syncing shortlist…</p>}
          {!busy && !error && athletes.length === 0 && (
            <p className="text-sm text-mute">Nothing here yet. Use the bookmark on an athlete card to save them for later.</p>
          )}
          {athletes.length >= 2 && (
            <Link href="/scout/compare" className={buttonClass('outline', 'md', 'w-full')}>
              <Columns3 className="h-4 w-4" aria-hidden="true" />
              Compare shortlisted players
            </Link>
          )}
          {athletes.map((a) => (
            <div key={a.id} className="rounded-xl border border-line p-3">
              <div className="flex items-center gap-3">
                <Avatar name={fullName(a)} size="sm" />
                <Link href={`/athletes/${a.slug}`} className="flex-1 font-semibold hover:underline">{fullName(a)}</Link>
                <button type="button" disabled={busy} onClick={() => onRemove(a)} className="min-h-[44px] px-2 text-sm font-medium text-danger hover:underline">Remove</button>
              </div>
              <label htmlFor={`note-${a.id}`} className="mb-1 mt-2 block text-xs font-medium text-mute">Private note (only you can see this)</label>
              <form onSubmit={event => {
                event.preventDefault();
                onNote(a, String(new FormData(event.currentTarget).get('note') ?? ''));
              }}>
              <textarea
                id={`note-${a.id}`}
                rows={2}
                className="field py-2"
                placeholder="Strengths, concerns, follow-up"
                name="note" maxLength={3000} defaultValue={notes[a.id] ?? ''}
              />
              <button disabled={busy} className="mt-2 text-sm font-semibold text-pitch-dark">Save note</button>
              </form>
            </div>
          ))}
        </div>
      </aside>
    </div>
  );
}
