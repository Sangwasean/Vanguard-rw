import Link from 'next/link';
import type { GameBoard } from '@/lib/api-events';
import { clockLabel, periodTag } from '@/lib/game-clock';
import { cn } from '@/lib/utils';

/** Score by half, quarter or set. */
export function PeriodScores({ board }: { board: GameBoard }) {
  const periods = Math.max(board.periodScores.length, board.period);
  const isLive = board.status !== 'FINAL';
  if (periods === 0) return null;

  return (
    <div className="overflow-x-auto rounded-xl border border-line">
      <table className="w-full text-center text-sm tabular-nums">
        <caption className="sr-only">Score by {board.rules.periodLabel.toLowerCase()}</caption>
        <thead className="bg-canvas text-[11px] uppercase tracking-wider text-mute">
          <tr>
            <th scope="col" className="px-3 py-2 text-left font-semibold">Team</th>
            {Array.from({ length: periods }, (_, index) => (
              <th key={index} scope="col" className={cn('px-2 py-2 font-semibold', isLive && index + 1 === board.period && 'text-pitch-dark')}>{periodTag(board.rules, index + 1)}</th>
            ))}
            <th scope="col" className="px-3 py-2 font-bold text-ink">{board.rules.scoring === 'SETS' ? 'Sets' : 'Total'}</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-line">
          {(['home', 'away'] as const).map((side) => (
            <tr key={side}>
              <th scope="row" className="max-w-[12rem] truncate px-3 py-2 text-left font-semibold">{board[side].name}</th>
              {Array.from({ length: periods }, (_, index) => <td key={index} className="px-2 py-2 text-mute">{board.periodScores[index]?.[side] ?? 0}</td>)}
              <td className="px-3 py-2 text-base font-extrabold">{side === 'home' ? board.homeScore : board.awayScore}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/** Every lineup player's statistics, one table per team. Names link to published portfolios. */
export function BoxScore({ board, linkProfiles = true }: { board: GameBoard; linkProfiles?: boolean }) {
  return (
    <div className="grid gap-4 lg:grid-cols-2">
      {(['home', 'away'] as const).map((side) => {
        const players = board.lineups.filter((player) => player.side === side);
        return (
          <section key={side} className="min-w-0 rounded-xl border border-line bg-white">
            <h3 className="truncate border-b border-line px-3 py-2.5 text-sm font-bold" title={board[side].name}>{board[side].name}</h3>
            {players.length === 0 ? <p className="p-4 text-sm text-mute">No lineup was recorded for this team.</p> : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="text-[10px] uppercase tracking-wider text-mute">
                    <tr>
                      <th scope="col" className="px-3 py-2">No.</th>
                      <th scope="col" className="px-2 py-2">Player</th>
                      {board.rules.stats.map((stat) => <th key={stat.key} scope="col" className="px-2 py-2 text-center"><abbr title={stat.label} className="no-underline">{stat.short}</abbr></th>)}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-line">
                    {players.map((player) => (
                      <tr key={player.athleteId}>
                        <td className="px-3 py-2 font-mono text-xs font-bold text-pitch-dark">{player.jerseyNumber}</td>
                        <td className="whitespace-nowrap px-2 py-2 font-medium">
                          {linkProfiles && player.profileSlug ? <Link href={`/athletes/${player.profileSlug}`} className="hover:text-pitch-dark hover:underline">{player.name}</Link> : player.name}
                        </td>
                        {board.rules.stats.map((stat, index) => {
                          const value = player.stats[stat.key] ?? '–';
                          return <td key={stat.key} className={cn('px-2 py-2 text-center tabular-nums', value === 0 ? 'text-mute/70' : index === 0 ? 'font-extrabold' : 'font-semibold')}>{value}</td>;
                        })}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        );
      })}
    </div>
  );
}

/** The plays as they happened, newest first. */
export function PlayByPlay({ board, clips }: { board: GameBoard; clips?: Record<string, { id: string; title: string; embedUrl: string }[]> }) {
  if (board.actions.length === 0) return <p className="text-sm text-mute">No plays were recorded.</p>;

  return (
    <ol className="divide-y divide-line">
      {board.actions.map((play) => (
        <li id={`play-${play.id}`} key={play.id} className="flex scroll-mt-24 items-start gap-3 py-2.5 text-sm target:rounded-lg target:bg-sun-soft">
          <span className="w-16 shrink-0 font-mono text-xs text-mute">{periodTag(board.rules, play.period)}{play.secondsRemaining !== null && ` ${clockLabel(play.secondsRemaining)}`}</span>
          <div className="min-w-0 flex-1">
            <span className="font-semibold">{play.label}</span>
            {play.athleteName && <> · {play.jerseyNumber !== null && `#${play.jerseyNumber} `}{play.athleteName}</>}
            <span className="block truncate text-xs text-mute">{play.organizationName}</span>
            {clips?.[play.id]?.map(clip => (
              <a key={clip.id} href={clip.embedUrl} target="_blank" rel="noreferrer" className="mt-1 block font-semibold text-pitch-dark underline">
                Watch clip · {clip.title}
              </a>
            ))}
          </div>
          {play.points > 0 && play.side && <span className="shrink-0 rounded-full bg-pitch-soft px-2 py-0.5 text-xs font-bold text-pitch-dark">+{play.points} {board[play.side].name}</span>}
        </li>
      ))}
    </ol>
  );
}
