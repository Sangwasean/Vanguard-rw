'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { ArrowLeft, ExternalLink, Flag, Pause, Play, RotateCcw, Undo2 } from 'lucide-react';
import { AuthApiError } from '@/lib/auth';
import { getGameBoard, recordGameAction, undoGameAction, updateGameClock, type GameBoard, type GameBoardPlayer, type GameBoardStatus } from '@/lib/api-events';
import { clockLabel, liveSeconds, periodTag, useNow, withLocalClock } from '@/lib/game-clock';
import { useSession } from '@/lib/session';
import { SPORT_CONFIG } from '@/lib/sports';
import { buttonClass } from '@/lib/ui';
import { cn } from '@/lib/utils';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';

const POLL_MS = 4000;

/** The side that has won the volleyball set in play: the set's target reached with a two-point lead. */
function setWinner(target: number | null, score: { home: number; away: number }): 'home' | 'away' | null {
  if (target === null) return null;
  const leader = score.home >= score.away ? 'home' : 'away';
  const trailer = leader === 'home' ? 'away' : 'home';
  return score[leader] >= target && score[leader] - score[trailer] >= 2 ? leader : null;
}

/**
 * The registrars' live score sheet for every game-board sport. The API sends the sport's rules (periods, clock,
 * plays and statistics), so soccer, basketball, volleyball, handball and netball all share this one screen.
 */
export function GameBoardPage({ eventId }: { eventId: string }) {
  const { accessToken, ready } = useSession();
  const [board, setBoardState] = useState<GameBoard | null>(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [selectedAthlete, setSelectedAthlete] = useState('');
  const [confirmingEnd, setConfirmingEnd] = useState(false);
  // Set when the board can no longer be read (removed, or access taken away), which stops the background refresh.
  const [lostAccess, setLostAccess] = useState(false);
  // Counts plays and clock changes sent from this screen. A background refresh that started before one of them
  // finished carries an older board, so it is dropped instead of briefly undoing what was just recorded.
  const changes = useRef(0);
  const now = useNow();

  const setBoard = useCallback((fresh: GameBoard) => setBoardState(withLocalClock(fresh)), []);

  const load = useCallback(async (quiet = false) => {
    if (!accessToken) return;
    const startedAt = changes.current;
    try {
      const fresh = await getGameBoard(accessToken, eventId);
      // Odd while a change from this screen is still in flight.
      if (quiet && (startedAt !== changes.current || changes.current % 2 === 1)) return;
      setBoard(fresh);
      if (!quiet) setError('');
    } catch (cause) {
      const status = cause instanceof AuthApiError ? cause.status : 0;
      if (status === 403 || status === 404 || status === 401) {
        setLostAccess(true);
        setError(cause instanceof AuthApiError ? cause.message : 'This game board is no longer available.');
      } else if (!quiet) {
        setError(cause instanceof AuthApiError ? cause.message : 'Could not load this game board.');
      }
    }
  }, [accessToken, eventId, setBoard]);

  useEffect(() => {
    if (!ready || !accessToken) return;
    let active = true;
    getGameBoard(accessToken, eventId)
      .then((fresh) => { if (active) setBoard(fresh); })
      .catch((cause) => { if (active) setError(cause instanceof AuthApiError ? cause.message : 'Could not load this game board.'); });
    return () => { active = false; };
  }, [ready, accessToken, eventId, setBoard]);

  // Other registrars may be recording on their own phones: keep this board in step while it is on screen.
  useEffect(() => {
    if (board?.status === 'FINAL' || lostAccess) return;
    const poll = window.setInterval(() => { if (!document.hidden) void load(true); }, POLL_MS);
    return () => window.clearInterval(poll);
  }, [load, board?.status, lostAccess]);

  const run = useCallback(async (task: () => Promise<GameBoard>, failure: string) => {
    if (!accessToken || busy) return;
    setBusy(true);
    changes.current += 1;
    try {
      setBoard(await task());
      setError('');
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : failure);
      // Someone else changed the board first: show them what it looks like now.
      if (cause instanceof AuthApiError && cause.status === 409) void load(true);
    } finally {
      changes.current += 1;
      setBusy(false);
    }
  }, [accessToken, busy, load, setBoard]);

  if (!ready || !board) {
    return (
      <main className="container-page py-10">
        <p role={error ? 'alert' : 'status'} className={error ? 'text-danger' : 'text-mute'}>
          {error || (ready && !accessToken ? 'Sign in to open this game board.' : 'Loading game board…')}
        </p>
        {error && accessToken && <button type="button" className={buttonClass('outline', 'sm', 'mt-3')} onClick={() => void load()}>Try again</button>}
      </main>
    );
  }

  const { rules } = board;
  const isFinal = board.status === 'FINAL';
  const isSets = rules.scoring === 'SETS';
  const seconds = liveSeconds(board, now);
  const selected = board.lineups.find((player) => player.athleteId === selectedAthlete) ?? null;
  const playerActions = rules.actions.filter((action) => !action.team);
  const teamActions = rules.actions.filter((action) => action.team);
  const teamButtons = teamActions.flatMap((action) => (['home', 'away'] as const).map((side) => ({ action, side })));
  const current = board.periodScores[board.period - 1] ?? { home: 0, away: 0 };
  const isLastPeriod = board.period >= rules.periods;
  const wonBy = isSets ? setWinner(rules.setTarget, current) : null;
  const setIsEmpty = current.home === 0 && current.away === 0;
  // Sets each team would have if the match ended now; the set in play counts once it is won.
  const projected = { home: board.homeScore + (wonBy === 'home' ? 1 : 0), away: board.awayScore + (wonBy === 'away' ? 1 : 0) };
  const setDecidesMatch = wonBy !== null && rules.setsToWin !== null && projected[wonBy] >= rules.setsToWin;
  const canEndSetsMatch = (wonBy !== null || setIsEmpty) && projected.home !== projected.away;
  const setRuleHint = rules.setTarget !== null ? `A set ends when a team reaches ${rules.setTarget} points with a two-point lead.` : '';
  const statusLabel = isFinal ? 'Final' : isSets || board.status === 'RUNNING' ? 'Live' : 'Paused';

  const setClock = (next: { period: number; secondsRemaining: number | null; status: GameBoardStatus }) =>
    run(() => updateGameClock(accessToken!, eventId, {
      ...next, expectedPeriod: board.period, expectedStatus: board.status === 'RUNNING' ? 'RUNNING' : 'PAUSED',
    }), 'Could not update the match.');
  const record = (action: string, organizationSlug: string, athleteId?: string) =>
    run(() => recordGameAction(accessToken!, eventId, { action, organizationSlug, athleteId }), 'Could not record this play.');
  const undo = (actionId: string) => run(() => undoGameAction(accessToken!, eventId, actionId), 'Could not undo this play.');

  return (
    <main className="min-h-dvh bg-[#0b1512] px-3 py-4 text-white sm:px-6 sm:py-6">
      <div className="mx-auto max-w-7xl space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <Link href={`/events/${eventId}`} className="inline-flex items-center gap-2 text-sm text-white/70 hover:text-white"><ArrowLeft className="size-4" aria-hidden="true" />Match details</Link>
          <div className="flex items-center gap-3">
            <Link href={`/matches/${eventId}`} className="inline-flex items-center gap-1.5 text-sm text-white/70 hover:text-white">Public match page<ExternalLink className="size-3.5" aria-hidden="true" /></Link>
            <span className={cn('inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-bold uppercase tracking-wide',
              isFinal ? 'bg-white/15 text-white/70' : statusLabel === 'Live' ? 'bg-red-500/20 text-red-200' : 'bg-amber-400/15 text-amber-200')}>
              {statusLabel === 'Live' && <span className="size-1.5 animate-pulse rounded-full bg-red-400" aria-hidden="true" />}{statusLabel}
            </span>
          </div>
        </div>

        <header className="rounded-3xl border border-white/10 bg-[#13211c] p-4 shadow-2xl sm:p-7">
          <p className="text-center text-xs font-bold uppercase tracking-[0.24em] text-emerald-300">
            {SPORT_CONFIG[board.sport].label} · {rules.periodLabel} {board.period} of {rules.periods}
            {isSets && rules.setTarget && !isFinal && <> · first to {rules.setTarget}</>}
          </p>
          <div className="mt-4 grid grid-cols-[1fr_auto_1fr] items-center gap-2 sm:gap-8">
            <TeamScore name={board.home.name} score={board.homeScore} caption={isSets ? 'Sets' : undefined} />
            <div className="text-center">
              {isFinal && !isSets ? (
                <>
                  <div className="font-display text-3xl font-black uppercase sm:text-5xl">Full time</div>
                  <div className="mt-2 text-[10px] font-bold uppercase tracking-widest text-white/45">Final score</div>
                </>
              ) : seconds !== null ? (
                <>
                  <div className="font-mono text-4xl font-black tabular-nums sm:text-6xl" aria-live="off">{clockLabel(seconds)}</div>
                  <div className="mt-2 text-[10px] font-bold uppercase tracking-widest text-white/45">Match clock</div>
                </>
              ) : (
                <>
                  <div className="font-mono text-3xl font-black tabular-nums sm:text-5xl">{current.home}<span className="px-2 text-white/30">–</span>{current.away}</div>
                  <div className="mt-2 text-[10px] font-bold uppercase tracking-widest text-white/45">{isFinal ? 'Last set' : `${rules.periodLabel} ${board.period} points`}</div>
                </>
              )}
            </div>
            <TeamScore name={board.away.name} score={board.awayScore} caption={isSets ? 'Sets' : undefined} align="right" />
          </div>

          <PeriodStrip board={board} />

          {!isFinal && (
            <div className="mt-5 flex flex-wrap justify-center gap-2">
              {seconds !== null && board.status === 'RUNNING' && (
                <button type="button" disabled={busy} onClick={() => void setClock({ period: board.period, secondsRemaining: seconds, status: 'PAUSED' })} className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-amber-400 px-5 font-bold text-black disabled:opacity-50"><Pause className="size-4" aria-hidden="true" />Pause clock</button>
              )}
              {seconds !== null && board.status === 'PAUSED' && (
                <>
                  <button type="button" disabled={busy || seconds === 0} onClick={() => void setClock({ period: board.period, secondsRemaining: seconds, status: 'RUNNING' })} className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-emerald-400 px-5 font-bold text-black disabled:opacity-50"><Play className="size-4" aria-hidden="true" />{seconds === rules.periodSeconds ? `Start ${rules.periodLabel.toLowerCase()} ${board.period}` : 'Resume clock'}</button>
                  {seconds !== rules.periodSeconds && (
                    <button type="button" disabled={busy} onClick={() => void setClock({ period: board.period, secondsRemaining: rules.periodSeconds, status: 'PAUSED' })} className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-white/15 px-4 text-sm font-semibold disabled:opacity-50"><RotateCcw className="size-4" aria-hidden="true" />Reset clock</button>
                  )}
                  {!isLastPeriod && (
                    <button type="button" disabled={busy} onClick={() => void setClock({ period: board.period + 1, secondsRemaining: rules.periodSeconds, status: 'PAUSED' })} className="min-h-[44px] rounded-xl border border-white/15 px-4 text-sm font-semibold disabled:opacity-50">End {rules.periodLabel.toLowerCase()} {board.period}</button>
                  )}
                </>
              )}
              {isSets && !isLastPeriod && !setDecidesMatch && (
                <button type="button" disabled={busy || wonBy === null} title={wonBy === null ? setRuleHint : undefined} onClick={() => void setClock({ period: board.period + 1, secondsRemaining: null, status: 'RUNNING' })}
                  className={cn('min-h-[44px] rounded-xl bg-emerald-400 px-5 text-sm font-bold text-black disabled:opacity-40', wonBy && 'ring-4 ring-emerald-400/30')}>
                  End set {board.period}
                </button>
              )}
              {(isSets || (isLastPeriod && board.status === 'PAUSED')) && (
                <button type="button" disabled={busy || (isSets && !canEndSetsMatch)} title={isSets && !canEndSetsMatch ? 'Finish the set in play first; a match cannot end level on sets.' : undefined} onClick={() => setConfirmingEnd(true)}
                  className={cn('inline-flex min-h-[44px] items-center gap-2 rounded-xl px-5 text-sm font-bold disabled:opacity-40', setDecidesMatch || !isSets ? 'bg-white text-black' : 'border border-white/15')}>
                  <Flag className="size-4" aria-hidden="true" />End match
                </button>
              )}
            </div>
          )}
          {!isFinal && isSets && (
            <p className="mt-3 text-center text-xs text-white/55" aria-live="polite">
              {wonBy
                ? setDecidesMatch
                  ? `${board[wonBy].name} have won the match. End it to save the result.`
                  : `${board[wonBy].name} have won set ${board.period}. End the set to start set ${board.period + 1}.`
                : setRuleHint}
            </p>
          )}
          {!isFinal && seconds !== null && board.status === 'RUNNING' && isLastPeriod && (
            <p className="mt-3 text-center text-xs text-white/45">Pause the clock to end the match.</p>
          )}
          {isFinal && <p className="mt-5 text-center text-sm text-white/60">Final score saved. Player statistics now count towards this season&apos;s rankings.</p>}
        </header>

        {error && <p role="alert" className="rounded-xl border border-red-400/30 bg-red-950/50 p-3 text-sm text-red-200">{error}</p>}

        <div className="grid gap-5 xl:grid-cols-[1fr_380px]">
          <section className="min-w-0 rounded-2xl border border-white/10 bg-[#13211c] p-4 sm:p-5">
            <h1 className="mb-1 text-xl font-extrabold">Player match sheet</h1>
            <p className="mb-4 text-sm text-white/50">{isFinal ? 'Final statistics for every player in the lineups.' : 'Tap a player, then record what they did.'}</p>
            <div className="grid gap-4 lg:grid-cols-2">
              {(['home', 'away'] as const).map((side) => (
                <TeamSheet key={side} board={board} side={side} selectedAthlete={selectedAthlete} onSelect={isFinal ? undefined : setSelectedAthlete} />
              ))}
            </div>

            {!isFinal && (
              <div className="mt-5 border-t border-white/10 pt-5">
                <div className="mb-3 flex flex-wrap items-baseline justify-between gap-2">
                  <h2 className="font-bold">Record a play</h2>
                  <p className="text-sm text-white/60" aria-live="polite">{selected ? <>#{selected.jerseyNumber} {selected.name} · <span className="text-white/40">{selected.organizationName}</span></> : 'Select a player above'}</p>
                </div>
                <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                  {playerActions.map((action) => (
                    <button key={action.key} type="button" disabled={!selected || busy} onClick={() => selected && void record(action.key, selected.organizationSlug, selected.athleteId)}
                      className={cn('min-h-[48px] rounded-xl border border-white/10 px-3 text-sm font-bold transition-colors disabled:cursor-not-allowed disabled:opacity-40',
                        action.points > 0 ? 'bg-emerald-400 text-black hover:bg-emerald-300' : 'bg-white/5 text-white hover:bg-white/10')}>
                      {action.label}
                    </button>
                  ))}
                </div>
                {teamActions.length > 0 && (
                  <div className="mt-4">
                    <p className="mb-2 text-xs font-semibold uppercase tracking-wider text-white/45">Points nobody is credited with</p>
                    <div className="grid gap-2 sm:grid-cols-2">
                      {teamButtons.map(({ action, side }) => (
                        <button key={`${action.key}-${side}`} type="button" disabled={busy} onClick={() => void record(action.key, board[side].slug)}
                          className="min-h-[48px] truncate rounded-xl border border-white/10 bg-white/5 px-3 text-sm font-bold hover:bg-white/10 disabled:opacity-40">
                          {action.label.replace(/\s*\(.*\)$/, '')} · {board[side].name}
                        </button>
                      ))}
                    </div>
                  </div>
                )}
                {board.sport === 'SOCCER' && <p className="mt-3 text-xs text-white/40">Clean sheets are credited at full time to goalkeepers and defenders whose team conceded no goals.</p>}
              </div>
            )}
          </section>

          <aside className="rounded-2xl border border-white/10 bg-[#13211c] p-4 sm:p-5">
            <h2 className="font-extrabold">Play-by-play</h2>
            <p className="mt-1 text-xs text-white/45">{isFinal ? 'Every play recorded in this match.' : `Updates live on every open board. Undo a play recorded by mistake${isSets ? ' while its set is still in play' : ''}.`}</p>
            <ol className="mt-4 max-h-[640px] space-y-2 overflow-auto pr-1">
              {board.actions.map((play) => (
                <li key={play.id} className="rounded-xl bg-black/20 p-3">
                  <div className="flex items-center justify-between gap-2 text-xs text-white/45">
                    <span className="font-mono">{periodTag(rules, play.period)}{play.secondsRemaining !== null && ` · ${clockLabel(play.secondsRemaining)}`}</span>
                    {play.points > 0 && <span className="rounded-full bg-emerald-400/15 px-2 py-0.5 font-bold text-emerald-200">+{play.points} {play.side ? board[play.side].name : ''}</span>}
                  </div>
                  <p className="mt-1 text-sm font-semibold">{play.athleteName ? <>{play.jerseyNumber !== null && <span className="text-emerald-300">#{play.jerseyNumber} </span>}{play.athleteName} · </> : null}{play.label}</p>
                  <div className="mt-1 flex items-center justify-between gap-2">
                    <p className="min-w-0 truncate text-xs text-white/45">{play.organizationName}{play.registrarName && ` · by ${play.registrarName}`}</p>
                    {!isFinal && !(isSets && play.period < board.period) && (
                      <button type="button" disabled={busy} onClick={() => void undo(play.id)} className="inline-flex shrink-0 items-center gap-1 rounded-lg px-2 py-1 text-xs font-semibold text-red-200 hover:bg-red-500/10 disabled:opacity-40" aria-label={`Undo ${play.label}${play.athleteName ? ` by ${play.athleteName}` : ''}`}>
                        <Undo2 className="size-3.5" aria-hidden="true" />Undo
                      </button>
                    )}
                  </div>
                </li>
              ))}
              {board.actions.length === 0 && <li className="rounded-xl border border-dashed border-white/15 p-4 text-sm text-white/45">No plays recorded yet.</li>}
            </ol>
          </aside>
        </div>
        <p className="text-center text-xs text-white/35">Every play is saved as you record it and syncs to other open boards.</p>
      </div>

      <ConfirmDialog
        open={confirmingEnd}
        title="End this match?"
        confirmWord="END"
        confirmLabel="End match"
        onClose={() => setConfirmingEnd(false)}
        onConfirm={() => void setClock({ period: board.period, secondsRemaining: seconds ?? null, status: 'FINAL' })}
      >
        The final score is {board.home.name} {isSets ? projected.home : board.homeScore}–{isSets ? projected.away : board.awayScore} {board.away.name}{isSets && ' in sets'}.
        Player statistics are added to this season&apos;s rankings, the result is posted to everyone&apos;s feed, and the board can no longer be changed.
      </ConfirmDialog>
    </main>
  );
}

function TeamScore({ name, score, caption, align = 'left' }: { name: string; score: number; caption?: string; align?: 'left' | 'right' }) {
  return (
    <div className={cn('min-w-0', align === 'right' && 'text-right')}>
      <p className="truncate text-sm font-bold text-white/70 sm:text-lg" title={name}>{name}</p>
      <p className="mt-1 text-5xl font-black tabular-nums sm:text-7xl">{score}</p>
      {caption && <p className="text-[10px] font-bold uppercase tracking-widest text-white/40">{caption}</p>}
    </div>
  );
}

/** Score per half, quarter or set, with the period in play highlighted. */
function PeriodStrip({ board }: { board: GameBoard }) {
  const columns = Array.from({ length: Math.max(board.periodScores.length, board.period) }, (_, index) => index);
  return (
    <div className="mx-auto mt-5 max-w-xl overflow-x-auto">
      <table className="w-full text-center text-xs tabular-nums sm:text-sm">
        <caption className="sr-only">Score by {board.rules.periodLabel.toLowerCase()}</caption>
        <thead className="text-[10px] uppercase tracking-wider text-white/40">
          <tr><th scope="col" className="px-2 py-1 text-left font-semibold">Team</th>{columns.map((index) => <th key={index} scope="col" className={cn('px-2 py-1 font-semibold', index + 1 === board.period && board.status !== 'FINAL' && 'text-emerald-300')}>{periodTag(board.rules, index + 1)}</th>)}</tr>
        </thead>
        <tbody>
          {(['home', 'away'] as const).map((side) => (
            <tr key={side} className="border-t border-white/5">
              <th scope="row" className="max-w-[9rem] truncate px-2 py-1.5 text-left font-semibold text-white/70">{board[side].name}</th>
              {columns.map((index) => <td key={index} className="px-2 py-1.5 font-bold">{board.periodScores[index]?.[side] ?? 0}</td>)}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function TeamSheet({ board, side, selectedAthlete, onSelect }: { board: GameBoard; side: 'home' | 'away'; selectedAthlete: string; onSelect?: (athleteId: string) => void }) {
  const team = board[side];
  const players = board.lineups.filter((player) => player.side === side);

  return (
    <section className="min-w-0 rounded-xl border border-white/10 bg-black/10 p-3">
      <h2 className="mb-2 truncate text-sm font-bold text-emerald-300 sm:text-base" title={team.name}>{team.name}</h2>
      {players.length === 0 ? <p className="py-6 text-center text-sm text-white/50">No players in this lineup.</p> : (
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs sm:text-sm">
            <thead className="border-b border-white/10 text-[9px] uppercase tracking-wider text-white/45 sm:text-[10px]">
              <tr>
                <th scope="col" className="px-2 py-2">No.</th>
                <th scope="col" className="px-2 py-2">Player</th>
                {board.rules.stats.map((stat) => <th key={stat.key} scope="col" className="px-2 py-2 text-center"><abbr title={stat.label} className="no-underline">{stat.short}</abbr></th>)}
              </tr>
            </thead>
            <tbody className="divide-y divide-white/5">
              {players.map((player) => <PlayerRow key={player.athleteId} board={board} player={player} selected={selectedAthlete === player.athleteId} onSelect={onSelect} />)}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}

function PlayerRow({ board, player, selected, onSelect }: { board: GameBoard; player: GameBoardPlayer; selected: boolean; onSelect?: (athleteId: string) => void }) {
  const cells = (
    <>
      <td className="px-2 py-3 font-mono font-bold text-emerald-300">{player.jerseyNumber}</td>
      <td className="whitespace-nowrap px-2 py-3 font-semibold">{onSelect ? <button type="button" onClick={() => onSelect(player.athleteId)} className="text-left after:absolute after:inset-0" aria-pressed={selected}>{player.name}</button> : player.name}</td>
      {board.rules.stats.map((stat, index) => <td key={stat.key} className={cn('px-2 py-3 text-center tabular-nums', index === 0 && 'font-bold')}>{player.stats[stat.key] ?? 0}</td>)}
    </>
  );
  return <tr className={cn('relative transition-colors', onSelect && 'cursor-pointer', selected ? 'bg-emerald-300/15' : onSelect && 'hover:bg-white/5')}>{cells}</tr>;
}
