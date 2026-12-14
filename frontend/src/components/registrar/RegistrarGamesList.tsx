'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { Eye } from 'lucide-react';
import { getRegistrarGames, type RegistrarGame } from '@/lib/api-events';
import { formatDate } from '@/lib/utils';
import { buttonClass } from '@/lib/ui';
import { Empty } from '@/components/dashboard/parts';

export function RegistrarGamesList({ token }: { token: string }) {
  const [games, setGames] = useState<RegistrarGame[] | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let active = true;
    getRegistrarGames(token)
      .then((items) => { if (active) setGames(items); })
      .catch(() => { if (active) setFailed(true); });
    return () => { active = false; };
  }, [token]);

  if (failed) return <Empty>Could not load your recorded games. Refresh the page to try again.</Empty>;
  if (games === null) return <p className="text-sm text-mute" role="status">Loading recorded games…</p>;
  if (games.length === 0) return <Empty>Completed games that you created or were assigned to will appear here.</Empty>;

  return (
    <ul className="-mx-2 divide-y divide-line/70">
      {games.map((game) => (
        <li key={game.id} className="flex flex-col gap-3 rounded-xl px-2 py-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="min-w-0">
            <p className="text-xs font-bold uppercase tracking-wide text-pitch">{game.sport.replaceAll('_', ' ')} · {game.playedAt ? formatDate(game.playedAt, true) : 'Date unavailable'}</p>
            <h3 className="mt-1 truncate font-bold">{game.title}</h3>
            <p className="mt-1 text-sm text-mute">{game.home.name} <strong className="mx-1 text-ink">{game.home.score} – {game.away.score}</strong> {game.away.name}{game.venue ? ` · ${game.venue}` : ''}</p>
          </div>
          <Link href={`/events/${game.id}/game-board`} className={buttonClass('outline', 'sm', 'shrink-0')}><Eye className="size-4" aria-hidden="true" />Preview game</Link>
        </li>
      ))}
    </ul>
  );
}
