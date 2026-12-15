'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { getMyGames, type AthleteGame } from '@/lib/api-events';
import { useSession } from '@/lib/session';
import { NoticeCard } from '@/components/layout/PageHeader';
import { buttonClass } from '@/lib/ui';

const basketballStatItems: { key: string; label: string }[] = [
  { key: 'points', label: 'PTS' },
  { key: 'rebounds', label: 'REB' },
  { key: 'assists', label: 'AST' },
  { key: 'steals', label: 'STL' },
  { key: 'blocks', label: 'BLK' },
  { key: 'turnovers', label: 'TO' },
  { key: 'fouls', label: 'FLS' },
];
const soccerStatItems: { key: string; label: string }[] = [
  { key: 'goals', label: 'G' },
  { key: 'assists', label: 'AST' },
  { key: 'clean_sheets', label: 'CS' },
  { key: 'yellow_cards', label: 'YC' },
  { key: 'red_cards', label: 'RC' },
];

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
              <p className="text-xs font-bold uppercase tracking-wider text-pitch">{game.sport.replaceAll('_', ' ')}</p>
              <h2 className="mt-1 text-lg font-extrabold">{game.team} <span className="font-medium text-mute">vs</span> {game.opponent}</h2>
              <p className="mt-1 text-sm text-mute">{game.playedAt ? new Intl.DateTimeFormat('en-RW', { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(game.playedAt)) : 'Date unavailable'}{game.venue ? ` · ${game.venue}` : ''}</p>
            </div>
            <div className="flex items-center gap-3">
              <span className={`rounded-full px-3 py-1 text-xs font-bold ${game.result === 'WIN' ? 'bg-pitch-soft text-pitch-dark' : game.result === 'LOSS' ? 'bg-red-50 text-danger' : 'bg-sun-soft text-ink'}`}>{game.result}</span>
              <p className="text-2xl font-black tabular-nums">{game.teamScore}–{game.opponentScore}</p>
            </div>
          </div>
          <div className="p-5">
            <p className="mb-3 text-sm font-semibold">#{game.athlete.jerseyNumber} {game.athlete.name}</p>
            <dl className={`grid grid-cols-3 gap-2 ${game.sport === 'SOCCER' ? 'sm:grid-cols-5' : 'sm:grid-cols-7'}`}>
              {(game.sport === 'SOCCER' ? soccerStatItems : basketballStatItems).map(({ key, label }) => <div key={key} className="rounded-xl bg-canvas p-3 text-center"><dt className="text-[10px] font-bold tracking-wide text-mute">{label}</dt><dd className="mt-1 text-lg font-extrabold tabular-nums">{game.stats[key] ?? 0}</dd></div>)}
            </dl>
          </div>
        </article>
      ))}
    </div>
  );
}
