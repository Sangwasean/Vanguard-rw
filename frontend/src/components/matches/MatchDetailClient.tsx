'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { ArrowLeft, CalendarClock } from 'lucide-react';
import { AuthApiError } from '@/lib/auth';
import { getMatch, type MatchDetail } from '@/lib/api-matches';
import { clockLabel, liveSeconds, periodTag, useNow, withLocalClock } from '@/lib/game-clock';
import { useSession } from '@/lib/session';
import { buttonClass } from '@/lib/ui';
import { formatDate } from '@/lib/utils';
import { NoticeCard } from '@/components/layout/PageHeader';
import { BoxScore, PeriodScores, PlayByPlay } from './BoxScore';
import { MatchBanner } from './MatchBanner';
import { MatchHighlights } from './MatchHighlights';

const LIVE_REFRESH_MS = 8000;

/** The match centre: banner, score by period, box score and play-by-play, refreshing on its own while live. */
export function MatchDetailClient({ id }: { id: string }) {
  const { accessToken, ready } = useSession();
  const [match, setMatchState] = useState<MatchDetail | null>(null);
  const [error, setError] = useState<{ message: string; missing: boolean } | null>(null);
  const now = useNow();

  const setMatch = useCallback((loaded: MatchDetail) => {
    setMatchState(loaded.board ? { ...loaded, board: withLocalClock(loaded.board) } : loaded);
  }, []);

  useEffect(() => {
    if (!accessToken) return;
    let active = true;
    getMatch(accessToken, id)
      .then((loaded) => { if (active) { setMatch(loaded); setError(null); } })
      .catch((cause) => {
        if (!active) return;
        const missing = cause instanceof AuthApiError && (cause.status === 404 || cause.status === 403);
        setError({ missing, message: cause instanceof Error ? cause.message : 'This match could not be loaded.' });
      });
    return () => { active = false; };
  }, [accessToken, id, setMatch]);

  const isLive = match?.status === 'LIVE';
  const hasBoard = Boolean(match?.board);
  useEffect(() => {
    if (hasBoard && window.location.hash.startsWith('#play-')) {
      document.getElementById(window.location.hash.slice(1))?.scrollIntoView({ block: 'center' });
    }
  }, [hasBoard, id]);
  useEffect(() => {
    if (!accessToken || !isLive) return;
    const timer = window.setInterval(() => {
      if (document.hidden) return;
      getMatch(accessToken, id).then(setMatch).catch(() => { /* keep the last score; the next refresh retries */ });
    }, LIVE_REFRESH_MS);
    return () => window.clearInterval(timer);
  }, [accessToken, id, isLive, setMatch]);

  if (!ready) return <p className="text-mute" role="status">Loading…</p>;
  if (!accessToken) {
    return <NoticeCard title="Sign in to see this match" actions={<Link href="/login" className={buttonClass('primary', 'md')}>Sign in</Link>}>Scores and box scores are open to every member of the platform.</NoticeCard>;
  }
  if (error?.missing) {
    return <NoticeCard title="Match not found" actions={<Link href="/matches" className={buttonClass('primary', 'md')}>Browse matches</Link>}>This match does not exist, or it is not public.</NoticeCard>;
  }
  if (error && !match) return <p role="alert" className="panel p-6 text-danger">{error.message}</p>;
  if (!match) {
    return (
      <div className="space-y-4" role="status" aria-label="Loading match">
        <div className="h-72 animate-pulse rounded-3xl bg-line/60" />
        <div className="h-40 animate-pulse rounded-2xl bg-line/60" />
      </div>
    );
  }

  const { board } = match;
  const seconds = board ? liveSeconds(board, now) : null;
  const current = board?.periodScores[board.period - 1];
  const liveLine = isLive && board ? (
    <p className="mt-2 font-mono text-sm font-bold text-emerald-200">
      {periodTag(board.rules, board.period)}
      {seconds !== null ? ` · ${clockLabel(seconds)}${board.status === 'PAUSED' ? ' paused' : ''}` : current ? ` · ${current.home}–${current.away}` : ''}
    </p>
  ) : undefined;

  return (
    <div className="space-y-6">
      <Link href="/matches" className="inline-flex items-center gap-2 text-sm font-semibold text-mute hover:text-ink"><ArrowLeft className="size-4" aria-hidden="true" />All matches</Link>

      <section aria-labelledby="match-title" className="space-y-4">
        <MatchBanner match={match} size="hero" live={liveLine} />
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h1 id="match-title" className="text-2xl font-extrabold leading-tight sm:text-3xl">{match.title}</h1>
            <p className="mt-1 text-sm text-mute">
              {match.status === 'FINAL' && match.finalizedAt ? `Final · ${formatDate(match.finalizedAt, true)}` : `${match.status === 'UPCOMING' ? 'Kick-off' : 'Started'} · ${formatDate(match.startedAt ?? match.startsAt, true)}`}
            </p>
          </div>
          <Link href={`/events/${match.id}`} className={buttonClass('outline', 'sm')}>Event details</Link>
        </div>
        {match.description && <p className="max-w-3xl whitespace-pre-line text-[15px] text-ink/80">{match.description}</p>}
        <MatchHighlights match={match} />
      </section>

      {match.status === 'UPCOMING' && (
        <div className="panel flex items-start gap-3 p-5">
          <CalendarClock className="mt-0.5 size-5 shrink-0 text-pitch-dark" aria-hidden="true" />
          <p className="text-sm text-mute">The live score, box score and play-by-play appear here once the registrars start the match.</p>
        </div>
      )}

      {board && (
        <>
          <section aria-labelledby="period-heading" className="panel p-4 sm:p-5">
            <h2 id="period-heading" className="mb-3 font-bold">Score by {board.rules.periodLabel.toLowerCase()}</h2>
            <PeriodScores board={board} />
          </section>

          <section aria-labelledby="box-heading" className="space-y-3">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <h2 id="box-heading" className="text-lg font-bold">Box score</h2>
              <p className="text-xs text-mute">{board.rules.stats.map((stat) => `${stat.short} ${stat.label.toLowerCase()}`).join(' · ')}</p>
            </div>
            <BoxScore board={board} />
          </section>

          <section aria-labelledby="plays-heading" className="panel p-4 sm:p-5">
            <h2 id="plays-heading" className="mb-2 font-bold">Play-by-play</h2>
            <PlayByPlay board={board} clips={match.playClips} />
          </section>
        </>
      )}
    </div>
  );
}
