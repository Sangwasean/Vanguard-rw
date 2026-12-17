'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { getMyGames, type AthleteGame } from '@/lib/api-events';
import { useSession } from '@/lib/session';
import { NoticeCard } from '@/components/layout/PageHeader';
import { SPORT_CONFIG } from '@/lib/sports';
import { buttonClass } from '@/lib/ui';

export function MyGames() {
  const { accessToken, ready, user } = useSession();
  const [games, setGames] = useState<AthleteGame[] | null>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!ready || !accessToken || user?.role !== 'ATHLETE') return;
    let active = true;
    getMyGames(accessToken)
      .then((rows) => { if (active) setGames(rows); })
      .catch((cause) => { if (active) setError(cause instanceof Error ? cause.message : 'Could not load your games.'); });
    return () => { active = false; };
  }, [ready, accessToken, user?.role]);

  if (!ready) return <p className="mt-6 text-mute" role="status">Loading…</p>;
  if (!accessToken || user?.role !== 'ATHLETE') {
    return <NoticeCard title="Sign in as an athlete to see your games"><Link href="/login" className={buttonClass('primary', 'md')}>Sign in</Link></NoticeCard>;
  }
  if (error) return <p className="panel mt-6 p-5 text-sm text-danger" role="alert">{error}</p>;
  if (games === null) return <p className="mt-6 text-mute" role="status">Loading your games…</p>;
  if (games.length === 0) return <p className="panel mt-6 p-6 text-sm text-mute">Your completed games and box scores will appear here.</p>;

  return (
    <div className="mt-6 space-y-4">
      {games.map((game) => (
        <article key={`${game.eventId}-${game.athlete.id}`} className="panel overflow-hidden">
          <div className="flex flex-wrap items-start justify-between gap-3 border-b border-line p-5">
            <div>
              <p className="text-xs font-bold uppercase tracking-wider text-pitch">{SPORT_CONFIG[game.sport].label}</p>
              <h2 className="mt-1 text-lg font-extrabold">{game.team} <span className="font-medium text-mute">vs</span> {game.opponent}</h2>
              <p className="mt-1 text-sm text-mute">{game.playedAt ? new Intl.DateTimeFormat('en-RW', { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(game.playedAt)) : 'Date unavailable'}{game.venue ? ` · ${game.venue}` : ''}</p>
            </div>
            <div className="flex items-center gap-3">
              <span className={`rounded-full px-3 py-1 text-xs font-bold ${game.result === 'WIN' ? 'bg-pitch-soft text-pitch-dark' : game.result === 'LOSS' ? 'bg-red-50 text-danger' : 'bg-sun-soft text-ink'}`}>{game.result}</span>
              <p className="text-2xl font-black tabular-nums">{game.teamScore}–{game.opponentScore}{game.scoring === 'SETS' && <span className="ml-1 text-xs font-semibold text-mute">sets</span>}</p>
            </div>
          </div>
          <div className="p-5">
            <p className="mb-3 text-sm font-semibold">#{game.athlete.jerseyNumber} {game.athlete.name}</p>
            {!game.played ? <p className="mb-3 text-mute">Unused substitute</p> : <details className="mb-4 rounded-xl bg-pitch-soft p-3 text-sm">
              <summary className="cursor-pointer font-bold">Match rating · {game.stats.rating}/10</summary>
              <p className="my-2">Starts at 5. Each statistic contributes up to 3 points in either direction. The total is limited to 0–10.</p>
              {Object.entries(game.ratingParts).map(([key,points]) => <p key={key}>{key.replaceAll('_',' ')} · {points > 0 ? '+' : ''}{points}</p>)}
            </details>}
            <dl className="grid grid-cols-[repeat(auto-fill,minmax(5.5rem,1fr))] gap-2">
              {game.statColumns.map(({ key, label, short }) => <div key={key} className="rounded-xl bg-canvas p-3 text-center"><dt className="text-[10px] font-bold tracking-wide text-mute"><abbr title={label} className="no-underline">{short}</abbr></dt><dd className="mt-1 text-lg font-extrabold tabular-nums">{game.stats[key] ?? '–'}</dd></div>)}
            </dl>
            {game.hasMatchCentre && <Link href={`/matches/${game.eventId}`} className="mt-4 inline-flex text-sm font-semibold text-pitch-dark hover:underline">Full box score</Link>}
          </div>
        </article>
      ))}
    </div>
  );
}
