'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { ArrowRight, X } from 'lucide-react';
import { getMatch, type MatchDetail, type MatchSummary } from '@/lib/api-matches';
import { buttonClass } from '@/lib/ui';
import { BoxScore, PeriodScores } from './BoxScore';
import { MatchBanner } from './MatchBanner';
import { MatchHighlights } from './MatchHighlights';

/**
 * A quick look at a result without leaving the page: the banner straight away, then the score by period and the box
 * score once they load.
 */
export function MatchPreviewDialog({ match, token, onClose }: { match: MatchSummary; token: string; onClose: () => void }) {
  const [detail, setDetail] = useState<MatchDetail | null>(null);
  const [error, setError] = useState('');
  const dialogRef = useRef<HTMLDivElement>(null);
  const closeRef = useRef(onClose);

  useEffect(() => { closeRef.current = onClose; }, [onClose]);

  useEffect(() => {
    let active = true;
    getMatch(token, match.id)
      .then((loaded) => { if (active) setDetail(loaded); })
      .catch((cause) => { if (active) setError(cause instanceof Error ? cause.message : 'The box score could not be loaded.'); });
    return () => { active = false; };
  }, [token, match.id]);

  useEffect(() => {
    const opener = document.activeElement as HTMLElement | null;
    dialogRef.current?.focus();
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        closeRef.current();
        return;
      }
      // Keep Tab inside the dialog while it is open, wrapping from the last control back to the first.
      const dialog = dialogRef.current;
      if (event.key !== 'Tab' || !dialog) return;
      const focusable = [...dialog.querySelectorAll<HTMLElement>('a[href], button:not([disabled]), [tabindex]:not([tabindex="-1"])')];
      if (focusable.length === 0) return;
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      const inside = dialog.contains(document.activeElement);
      if (event.shiftKey && (document.activeElement === first || document.activeElement === dialog || !inside)) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && (document.activeElement === last || !inside)) {
        event.preventDefault();
        first.focus();
      }
    };
    window.addEventListener('keydown', onKey);
    const overflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      window.removeEventListener('keydown', onKey);
      document.body.style.overflow = overflow;
      opener?.focus();
    };
  }, []);

  const shown = detail ?? match;

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center sm:items-center sm:p-4">
      <button type="button" aria-label="Close preview" tabIndex={-1} className="absolute inset-0 bg-ink/60 backdrop-blur-[2px]" onClick={onClose} />
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-label={`${match.home.name} against ${match.away.name}`}
        tabIndex={-1}
        className="relative flex max-h-[92dvh] w-full max-w-3xl flex-col overflow-hidden rounded-t-3xl bg-chalk shadow-2xl outline-none sm:rounded-3xl"
      >
        <div className="relative shrink-0">
          <MatchBanner match={shown} />
          <button type="button" onClick={onClose} className="absolute right-3 top-3 flex size-10 items-center justify-center rounded-full bg-black/30 text-white hover:bg-black/50" aria-label="Close">
            <X className="size-5" aria-hidden="true" />
          </button>
        </div>

        <div className="space-y-5 overflow-y-auto p-4 sm:p-6">
          <MatchHighlights match={shown} />
          {error && <p role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-danger">{error}</p>}
          {!detail && !error && (
            <div className="space-y-3" role="status" aria-label="Loading the box score">
              <div className="h-20 animate-pulse rounded-xl bg-line/60" />
              <div className="h-48 animate-pulse rounded-xl bg-line/60" />
            </div>
          )}
          {detail?.board && (
            <>
              <section>
                <h3 className="mb-2 text-sm font-bold">Score by {detail.board.rules.periodLabel.toLowerCase()}</h3>
                <PeriodScores board={detail.board} />
              </section>
              <section>
                <h3 className="mb-2 text-sm font-bold">Box score</h3>
                <BoxScore board={detail.board} />
              </section>
            </>
          )}
          {detail && !detail.board && <p className="text-sm text-mute">No statistics were recorded for this match.</p>}
        </div>

        <div className="flex shrink-0 justify-end gap-2 border-t border-line bg-white p-3 sm:px-6">
          <button type="button" onClick={onClose} className={buttonClass('outline', 'md')}>Close</button>
          <Link href={`/matches/${match.id}`} className={buttonClass('primary', 'md')}>Full match centre<ArrowRight className="size-4" aria-hidden="true" /></Link>
        </div>
      </div>
    </div>
  );
}
