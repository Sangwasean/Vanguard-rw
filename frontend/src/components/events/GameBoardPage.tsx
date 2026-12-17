'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { ArrowLeft, CheckCircle2, ExternalLink, Flag, Minus, Pause, Play, Plus, RotateCcw, Timer, Undo2, Users, X } from 'lucide-react';
import { AuthApiError } from '@/lib/auth';
import {
  getGameBoard, recordGameAction, setGamePeriodLength, undoGameAction, updateGameClock,
  type GameBoard, type GameBoardPlay, type GameBoardPlayer, type GameBoardStatus,
} from '@/lib/api-events';
import { changeLineup } from '@/lib/api-events';
import { clockLabel, liveSeconds, periodTag, useNow, withLocalClock } from '@/lib/game-clock';
import { useSession } from '@/lib/session';
import { SPORT_CONFIG } from '@/lib/sports';
import { buttonClass } from '@/lib/ui';
import { cn } from '@/lib/utils';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';

const POLL_MS = 4000;
/** How long the "Recorded … Undo" bar stays after a play. */
const LAST_PLAY_MS = 6000;
/** Plays shown before "Show all". */
const RECENT_PLAYS = 6;
/** The longest half or quarter a match can be set to (the API allows the same). */
const MAX_PERIOD_MINUTES = 60;

type Side = 'home' | 'away';
const SIDES: Side[] = ['home', 'away'];

/** Home is green and away is blue everywhere on the board, so a glance tells the teams apart. */
const TONE = {
  home: { text: 'text-pitch', dot: 'bg-pitch', soft: 'bg-pitch-soft', ring: 'border-pitch ring-pitch/25', badge: 'bg-pitch-soft text-pitch-dark' },
  away: { text: 'text-lake', dot: 'bg-lake', soft: 'bg-lake/10', ring: 'border-lake ring-lake/25', badge: 'bg-lake/10 text-lake' },
} as const;

/** The side that has won the volleyball set in play: the set's target reached with a two-point lead. */
function setWinner(target: number | null, score: { home: number; away: number }): Side | null {
  if (target === null) return null;
  const leader = score.home >= score.away ? 'home' : 'away';
  const trailer = leader === 'home' ? 'away' : 'home';
  return score[leader] >= target && score[leader] - score[trailer] >= 2 ? leader : null;
}

function otherSide(side: Side): Side {
  return side === 'home' ? 'away' : 'home';
}

/** The team of the player who made the play. A play's `side` is the team that scored, which is the other team for a fault. */
function playerSideOf(play: GameBoardPlay): Side {
  const scored = play.side ?? 'home';
  return play.pointTo === 'opponent' ? otherSide(scored) : scored;
}

/** "0 kills", "1 kill", "12 points": the statistic in words, so nobody has to decode an abbreviation. */
function statCount(value: number, label: string): string {
  const words = label.toLowerCase();
  return `${value} ${value === 1 ? words.replace(/s$/, '') : words}`;
}

/** A short vibration confirms a tap on phones that support it. */
function buzz() {
  try { navigator.vibrate?.(12); } catch { /* not supported */ }
}

/**
 * The registrars' live score sheet for every game-board sport. The API sends the sport's rules (periods, clock,
 * plays and statistics), so soccer, basketball, volleyball, handball and netball all share this one screen. It is
 * built for phones and tablets first: the score stays pinned at the top, a play is two taps (player, then what they
 * did), and the last play can be undone straight away.
 */
export function GameBoardPage({ eventId }: { eventId: string }) {
  const { accessToken, ready } = useSession();
  const [board, setBoardState] = useState<GameBoard | null>(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [editingVersion, setEditingVersion] = useState(0);
  const [team, setTeam] = useState<Side>('home');
  const [selectedAthlete, setSelectedAthlete] = useState('');
  const [lastPlay, setLastPlay] = useState<GameBoardPlay | null>(null);
  const [showAllPlays, setShowAllPlays] = useState(false);
  // Minutes typed into the period length box, until they are saved.
  const [lengthDraft, setLengthDraft] = useState<string | null>(null);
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

  useEffect(() => {
    if (!lastPlay) return;
    const hide = window.setTimeout(() => setLastPlay(null), LAST_PLAY_MS);
    return () => window.clearTimeout(hide);
  }, [lastPlay]);

  const run = useCallback(async (task: () => Promise<GameBoard>, failure: string): Promise<GameBoard | null> => {
    if (!accessToken || busy) return null;
    setBusy(true);
    changes.current += 1;
    try {
      const fresh = await task();
      setBoard(fresh);
      setError('');
      return fresh;
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : failure);
      // Someone else changed the board first: show them what it looks like now.
      if (cause instanceof AuthApiError && cause.status === 409) void load(true);
      return null;
    } finally {
      changes.current += 1;
      setBusy(false);
    }
  }, [accessToken, busy, load, setBoard]);

  if (!ready || !board) {
    return (
      <main className="container-page py-6">
        {error || (ready && !accessToken) ? (
          <div className="card mx-auto max-w-lg p-6 text-center">
            <p role={error ? 'alert' : 'status'} className={error ? 'font-semibold text-danger' : 'text-mute'}>
              {error || 'Sign in to open this game board.'}
            </p>
            {error && accessToken && <button type="button" className={buttonClass('outline', 'md', 'mt-4')} onClick={() => void load()}>Try again</button>}
            {!accessToken && <Link href="/login" className={buttonClass('primary', 'md', 'mt-4')}>Sign in</Link>}
          </div>
        ) : (
          <div className="space-y-4" role="status" aria-label="Loading the game board">
            <div className="h-40 animate-pulse rounded-2xl bg-line/60" />
            <div className="h-72 animate-pulse rounded-2xl bg-line/60" />
          </div>
        )}
      </main>
    );
  }

  const { rules } = board;
  const editingStarters = board.lineupEditable && editingVersion === board.lineupVersion;
  function requireStarters() {
    if (editingStarters) {
      setError('Save the starting lineups before starting the clock or recording a play.');
      document.getElementById('lineups')?.scrollIntoView({block: 'center'});
    }
    return editingStarters;
  }
  const isFinal = board.status === 'FINAL';
  const isSets = rules.scoring === 'SETS';
  const seconds = liveSeconds(board, now);
  const selected = board.lineups.find((player) => player.active && player.athleteId === selectedAthlete) ?? null;
  const playerActions = rules.actions.filter((action) => !action.team);
  const teamActions = rules.actions.filter((action) => action.team);
  const teamPlayers = board.lineups.filter((player) => player.side === team && player.active);
  const headline = rules.stats[0];
  const current = board.periodScores[board.period - 1] ?? { home: 0, away: 0 };
  const isLastPeriod = board.period >= rules.periods;
  const wonBy = isSets ? setWinner(rules.setTarget, current) : null;
  const setIsEmpty = current.home === 0 && current.away === 0;
  // Sets each team would have if the match ended now; the set in play counts once it is won.
  const projected = { home: board.homeScore + (wonBy === 'home' ? 1 : 0), away: board.awayScore + (wonBy === 'away' ? 1 : 0) };
  const setDecidesMatch = wonBy !== null && rules.setsToWin !== null && projected[wonBy] >= rules.setsToWin;
  const canEndSetsMatch = (wonBy !== null || setIsEmpty) && projected.home !== projected.away;
  const setRuleHint = rules.setTarget !== null ? `A set ends when a team reaches ${rules.setTarget} points with a two-point lead.` : '';
  const statusLabel = isFinal ? 'Final' : board.status === 'RUNNING' ? 'Live' : 'Paused';
  const periodName = rules.periodLabel.toLowerCase();
  const canUndo = (play: GameBoardPlay) => !isFinal && !(isSets && play.period < board.period);
  // The undo bar only offers a play that is still on the board and can still be undone.
  const recent = lastPlay && board.actions.some((play) => play.id === lastPlay.id) && canUndo(lastPlay) ? lastPlay : null;
  const plays = showAllPlays ? board.actions : board.actions.slice(0, RECENT_PLAYS);

  const setClock = (next: { period: number; secondsRemaining: number | null; status: GameBoardStatus }) =>
    requireStarters() ? null : run(() => updateGameClock(accessToken!, eventId, {
      ...next, expectedPeriod: board.period, expectedStatus: board.status === 'RUNNING' ? 'RUNNING' : 'PAUSED',
    }), 'Could not update the match.');

  async function record(action: string, organizationSlug: string, athleteId?: string) {
    if (requireStarters()) return;
    const fresh = await run(() => recordGameAction(accessToken!, eventId, { action, organizationSlug, athleteId }), 'Could not record this play.');
    if (!fresh) return;
    buzz();
    setLastPlay(fresh.actions[0] ?? null);
    setSelectedAthlete('');
  }

  const savedMinutes = rules.periodSeconds !== null ? Math.round(rules.periodSeconds / 60) : null;
  const standardMinutes = rules.standardPeriodSeconds ? Math.round(rules.standardPeriodSeconds / 60) : null;
  const draftMinutes = lengthDraft === null ? savedMinutes : Number.parseInt(lengthDraft, 10);
  const draftValid = draftMinutes !== null && Number.isInteger(draftMinutes) && draftMinutes >= 1 && draftMinutes <= MAX_PERIOD_MINUTES;
  const lengthChanged = lengthDraft !== null && draftMinutes !== savedMinutes;

  function stepLength(change: number) {
    const base = draftValid && draftMinutes !== null ? draftMinutes : savedMinutes ?? 1;
    setLengthDraft(String(Math.min(MAX_PERIOD_MINUTES, Math.max(1, base + change))));
  }

  async function saveLength() {
    if (!draftValid || draftMinutes === null) return;
    const fresh = await run(() => setGamePeriodLength(accessToken!, eventId, draftMinutes), `Could not change the ${periodName} length.`);
    if (fresh) setLengthDraft(null);
  }

  async function undo(actionId: string) {
    const fresh = await run(() => undoGameAction(accessToken!, eventId, actionId), 'Could not undo this play.');
    if (fresh && lastPlay?.id === actionId) setLastPlay(null);
  }

  function selectTeam(side: Side) {
    setTeam(side);
    setSelectedAthlete('');
  }

  // Each button says what it does to the score: a point for the player's team, a point for the other team (a fault), or a stat only.
  const actionButtons = (player: GameBoardPlayer) => (
    <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
      {playerActions.map((action) => {
        const kind = action.points === 0 ? 'stat' : action.pointTo === 'opponent' ? 'fault' : 'score';
        const effect = kind === 'stat' ? 'No score change'
          : kind === 'fault' ? `+${action.points} to ${board[otherSide(player.side)].name}`
            : `+${action.points} ${action.points === 1 ? 'point' : 'points'}`;
        return (
          <button key={action.key} type="button" disabled={busy} onClick={() => void record(action.key, player.organizationSlug, player.athleteId)}
            aria-label={`${action.label}: ${effect}`}
            className={cn('flex min-h-[60px] min-w-0 flex-col items-center justify-center gap-0.5 rounded-xl px-2 py-2 text-center transition-colors disabled:opacity-50',
              kind === 'score' && 'bg-pitch text-white shadow-sm hover:bg-pitch-dark active:bg-pitch-dark',
              kind === 'fault' && 'border border-danger/40 bg-red-50 text-danger hover:bg-red-100 active:bg-red-100',
              kind === 'stat' && 'border border-line bg-white text-ink hover:bg-canvas active:bg-pitch-soft')}>
            <span className="text-sm font-bold leading-tight">{action.label}</span>
            <span className={cn('w-full truncate text-[11px] font-semibold leading-tight', kind === 'score' ? 'text-white/80' : kind === 'fault' ? 'text-danger/80' : 'text-mute')}>{effect}</span>
          </button>
        );
      })}
    </div>
  );

  const selectedHeader = (player: GameBoardPlayer, onClose: () => void) => (
    <div className="mb-3 flex items-center gap-3">
      <span className={cn('flex size-11 shrink-0 items-center justify-center rounded-xl font-display text-lg font-black tabular-nums', TONE[player.side].soft, TONE[player.side].text)}>{player.jerseyNumber}</span>
      <div className="min-w-0 flex-1">
        <p className="truncate font-bold">{player.name}</p>
        <p className="truncate text-xs text-mute">{player.organizationName}</p>
      </div>
      <button type="button" onClick={onClose} className="flex size-11 shrink-0 items-center justify-center rounded-xl text-mute hover:bg-canvas" aria-label="Close without recording">
        <X className="size-5" aria-hidden="true" />
      </button>
    </div>
  );

  return (
    <main className="container-page space-y-4 pb-32 pt-4 sm:pt-6 lg:pb-10">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Link href={`/events/${eventId}`} className="inline-flex min-h-[44px] items-center gap-2 text-sm font-semibold text-mute hover:text-ink">
          <ArrowLeft className="size-4" aria-hidden="true" />Match details
        </Link>
        <Link href={`/matches/${eventId}`} className={buttonClass('outline', 'sm')}>
          Public match page<ExternalLink className="size-3.5" aria-hidden="true" />
        </Link>
      </div>

      <h1 className="sr-only">Game board: {board.home.name} against {board.away.name}</h1>

      {/* Pinned under the app header on phones and tablets, so the score is always in view while recording. */}
      <section aria-label="Scoreboard" className="sticky top-16 z-10 -mx-4 border-y border-line/70 bg-white/95 px-4 py-3 backdrop-blur supports-[backdrop-filter]:bg-white/85 md:mx-0 md:rounded-2xl md:border md:px-6 md:py-5 md:shadow-card lg:static">
        <div className="flex items-center justify-between gap-2">
          <p className="eyebrow truncate text-mute">
            {SPORT_CONFIG[board.sport].label} · {rules.periodLabel} {board.period}<span className="hidden sm:inline"> of {rules.periods}</span>
            {isSets && rules.setTarget && !isFinal && <span className="hidden sm:inline"> · first to {rules.setTarget}</span>}
          </p>
          <StatusPill label={statusLabel} />
        </div>
        <div className="mt-2 grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-2 sm:gap-6">
          <TeamScore side="home" name={board.home.name} score={board.homeScore} sets={isSets} />
          <div className="text-center">
            {isFinal && !isSets ? (
              <>
                <p className="font-display text-xl font-black uppercase sm:text-3xl">Full time</p>
                <p className="text-[10px] font-bold uppercase tracking-widest text-mute">Final score</p>
              </>
            ) : seconds !== null ? (
              <>
                <p className={cn('font-mono text-3xl font-black tabular-nums sm:text-5xl', board.status === 'RUNNING' ? 'text-ink' : 'text-mute')} aria-live="off">{clockLabel(seconds)}</p>
                <p className="text-[10px] font-bold uppercase tracking-widest text-mute">{board.status === 'RUNNING' ? 'Clock running' : 'Clock paused'}</p>
              </>
            ) : (
              <>
                <p className="font-mono text-2xl font-black tabular-nums sm:text-4xl">{current.home}<span className="px-1 text-line">–</span>{current.away}</p>
                <p className="text-[10px] font-bold uppercase tracking-widest text-mute">{isFinal ? 'Last set' : `Set ${board.period} points`}</p>
              </>
            )}
          </div>
          <TeamScore side="away" name={board.away.name} score={board.awayScore} sets={isSets} />
        </div>
      </section>

      <section aria-label="Match controls" className="card space-y-4 p-4 sm:p-5">
        <PeriodStrip board={board} />

        {board.periodLengthEditable && savedMinutes !== null && (
          <form onSubmit={(e) => { e.preventDefault(); void saveLength(); }} className="flex flex-col items-center gap-3 rounded-xl bg-canvas p-3 sm:flex-row sm:justify-center">
            <label htmlFor="period-length" className="flex items-center gap-2 text-sm font-semibold">
              <Timer className="size-4 text-pitch" aria-hidden="true" />{rules.periodLabel} length
            </label>
            <div className="flex items-center gap-2">
              <div className="flex items-center rounded-xl border border-line bg-white shadow-sm">
                <button type="button" onClick={() => stepLength(-1)} disabled={busy || (draftValid && draftMinutes === 1)} className="flex size-11 items-center justify-center rounded-l-xl text-ink hover:bg-canvas disabled:opacity-40" aria-label="One minute shorter">
                  <Minus className="size-4" aria-hidden="true" />
                </button>
                <input id="period-length" type="number" inputMode="numeric" min={1} max={MAX_PERIOD_MINUTES} value={lengthDraft ?? String(savedMinutes)} onChange={(e) => setLengthDraft(e.target.value)}
                  aria-invalid={!draftValid} aria-describedby="period-length-hint"
                  className="h-11 w-14 border-x border-line text-center text-lg font-bold tabular-nums outline-none [appearance:textfield] focus:bg-pitch-soft/50 [&::-webkit-inner-spin-button]:appearance-none" />
                <button type="button" onClick={() => stepLength(1)} disabled={busy || (draftValid && draftMinutes === MAX_PERIOD_MINUTES)} className="flex size-11 items-center justify-center rounded-r-xl text-ink hover:bg-canvas disabled:opacity-40" aria-label="One minute longer">
                  <Plus className="size-4" aria-hidden="true" />
                </button>
              </div>
              <span className="text-sm text-mute">min</span>
              {lengthChanged && (
                <button type="submit" disabled={busy || !draftValid} className={buttonClass('primary', 'sm')}>Save</button>
              )}
            </div>
            <p id="period-length-hint" className="text-center text-xs text-mute sm:text-left">
              {!draftValid
                ? `Enter 1 to ${MAX_PERIOD_MINUTES} minutes.`
                : `Every ${periodName} lasts this long. It can be changed until the first ${periodName} starts${standardMinutes ? `; the standard is ${standardMinutes} min` : ''}.`}
            </p>
          </form>
        )}

        {!isFinal && (
          <div className="grid grid-cols-2 gap-2 sm:flex sm:flex-wrap sm:justify-center">
            {isSets && <button className={buttonClass('primary', 'md')} disabled={busy} onClick={() => void setClock({ period: board.period, secondsRemaining: null, status: board.status === 'RUNNING' ? 'PAUSED' : 'RUNNING' })}>
              {board.status === 'RUNNING' ? 'Pause playing time' : 'Start playing time'}
            </button>}
            {seconds !== null && board.status === 'RUNNING' && (
              <button type="button" disabled={busy} onClick={() => void setClock({ period: board.period, secondsRemaining: seconds, status: 'PAUSED' })} className={buttonClass('sun', 'lg', 'col-span-2 sm:min-w-44')}>
                <Pause className="size-5" aria-hidden="true" />Pause clock
              </button>
            )}
            {seconds !== null && board.status === 'PAUSED' && (
              <>
                <button type="button" disabled={busy || seconds === 0} onClick={() => void setClock({ period: board.period, secondsRemaining: seconds, status: 'RUNNING' })} className={buttonClass('primary', 'lg', 'col-span-2 sm:min-w-44')}>
                  <Play className="size-5" aria-hidden="true" />{seconds === rules.periodSeconds ? `Start ${periodName} ${board.period}` : 'Resume clock'}
                </button>
                {seconds !== rules.periodSeconds && (
                  <button type="button" disabled={busy} onClick={() => void setClock({ period: board.period, secondsRemaining: rules.periodSeconds, status: 'PAUSED' })} className={buttonClass('outline', 'md')}>
                    <RotateCcw className="size-4" aria-hidden="true" />Reset clock
                  </button>
                )}
                {!isLastPeriod && (
                  <button type="button" disabled={busy} onClick={() => void setClock({ period: board.period + 1, secondsRemaining: rules.periodSeconds, status: 'PAUSED' })} className={buttonClass('outline', 'md')}>
                    End {periodName} {board.period}
                  </button>
                )}
              </>
            )}
            {isSets && !isLastPeriod && !setDecidesMatch && (
              <button type="button" disabled={busy || wonBy === null} title={wonBy === null ? setRuleHint : undefined} onClick={() => void setClock({ period: board.period + 1, secondsRemaining: null, status: 'PAUSED' })}
                className={buttonClass(wonBy ? 'primary' : 'outline', 'lg', cn('col-span-2 sm:col-span-1', wonBy && 'ring-4 ring-pitch/20'))}>
                End set {board.period}
              </button>
            )}
            {(isSets || (isLastPeriod && board.status === 'PAUSED')) && (
              <button type="button" disabled={busy || (isSets && !canEndSetsMatch)} title={isSets && !canEndSetsMatch ? 'Finish the set in play first; a match cannot end level on sets.' : undefined} onClick={() => setConfirmingEnd(true)}
                className={buttonClass(setDecidesMatch || !isSets ? 'primary' : 'outline', isSets ? 'lg' : 'md', 'col-span-2 sm:col-span-1')}>
                <Flag className="size-4" aria-hidden="true" />End match
              </button>
            )}
          </div>
        )}
        {!isFinal && (
          <p className="text-center text-xs text-mute" aria-live="polite">
            {isSets
              ? wonBy
                ? setDecidesMatch
                  ? `${board[wonBy].name} have won the match. End it to save the result.`
                  : `${board[wonBy].name} have won set ${board.period}. End the set to start set ${board.period + 1}.`
                : setRuleHint
              : board.status === 'RUNNING'
                ? isLastPeriod ? 'Pause the clock to end the match.' : `Pause the clock to end the ${periodName}.`
                : seconds === rules.periodSeconds ? `Start the clock when the ${periodName} kicks off. Plays can be recorded at any time.` : null}
          </p>
        )}
        {isFinal && (
          <p className="flex items-center justify-center gap-2 text-center text-sm font-semibold text-pitch-dark">
            <CheckCircle2 className="size-4 shrink-0" aria-hidden="true" />
            Final score saved. Player statistics now count towards this season&apos;s rankings.
          </p>
        )}
      </section>

      <LineupPanel setup={editingStarters} edit={() => setEditingVersion(board.lineupVersion)} key={board.lineupVersion + String(board.lineupEditable)} board={board} busy={busy}
        save={change => void run(() => changeLineup(accessToken!, eventId, board.lineupVersion, change), 'Could not update lineup.')} />
      {error && <p role="alert" className="rounded-xl border border-danger/30 bg-red-50 p-3 text-sm font-medium text-danger">{error}</p>}

      <div className="grid grid-cols-[minmax(0,1fr)] gap-4 xl:grid-cols-[minmax(0,1fr)_360px] xl:items-start">
        {!isFinal ? (
          <section aria-labelledby="record-title" className="card p-4 sm:p-5">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <h2 id="record-title" className="text-lg font-extrabold">Record a play</h2>
              <p className="text-xs text-mute">Choose the team, tap the player, then what they did.</p>
            </div>

            <div role="group" aria-label="Team" className="mt-3 grid grid-cols-2 gap-1 rounded-xl bg-canvas p-1">
              {SIDES.map((side) => (
                <button key={side} type="button" aria-pressed={team === side} onClick={() => selectTeam(side)}
                  className={cn('flex min-h-[48px] min-w-0 items-center justify-center gap-2 rounded-lg px-2 text-sm font-bold transition-colors',
                    team === side ? cn('bg-white shadow-sm', TONE[side].text) : 'text-mute hover:text-ink')}>
                  <span className={cn('size-2 shrink-0 rounded-full', TONE[side].dot)} aria-hidden="true" />
                  <span className="truncate">{board[side].name}</span>
                </button>
              ))}
            </div>

            {teamPlayers.length === 0 ? (
              <div className="mt-4 flex items-start gap-3 rounded-xl border border-dashed border-line p-4 text-sm text-mute">
                <Users className="mt-0.5 size-5 shrink-0" aria-hidden="true" />
                <p>No players are in {board[team].name}&apos;s lineup, so plays cannot be credited to anyone on this team.{teamActions.length > 0 && ' Team points can still be recorded below.'}</p>
              </div>
            ) : (
              <div className="mt-4 grid grid-cols-3 gap-2 sm:grid-cols-4 xl:grid-cols-5">
                {teamPlayers.map((player) => {
                  const active = player.athleteId === selectedAthlete;
                  return (
                    <button key={player.athleteId} type="button" aria-pressed={active} onClick={() => setSelectedAthlete(active ? '' : player.athleteId)}
                      className={cn('flex min-h-[84px] min-w-0 flex-col items-center justify-center rounded-xl border bg-white px-1.5 py-2 text-center transition-colors',
                        active ? cn('ring-4', TONE[player.side].ring, TONE[player.side].soft) : 'border-line hover:border-ink/20 active:bg-canvas')}>
                      <span className={cn('font-display text-2xl font-black leading-none tabular-nums', TONE[player.side].text)}>{player.jerseyNumber}</span>
                      <span className="mt-1 line-clamp-2 w-full break-words text-xs font-semibold leading-tight">{player.name}</span>
                      {headline && <span className="mt-0.5 text-[11px] tabular-nums text-mute">{statCount(player.stats[headline.key] ?? 0, headline.label)}</span>}
                    </button>
                  );
                })}
              </div>
            )}

            {/* Tablets and computers: the plays sit under the players. Phones get the bottom sheet instead. */}
            <div className="mt-4 hidden border-t border-line/70 pt-4 lg:block">
              {selected ? (
                <>
                  {selectedHeader(selected, () => setSelectedAthlete(''))}
                  {actionButtons(selected)}
                </>
              ) : (
                <p className="rounded-xl bg-canvas p-4 text-center text-sm text-mute">{teamPlayers.length ? 'Tap a player above to record a play.' : 'Pick the other team, or record a team point below.'}</p>
              )}
            </div>

            {teamActions.length > 0 && (
              <div className="mt-4 border-t border-line/70 pt-4">
                <p className="eyebrow mb-2 text-mute">Team play, no player credited</p>
                <div className="grid gap-2 sm:grid-cols-2">
                  {teamActions.map((action) => (
                    <button key={action.key} type="button" disabled={busy} onClick={() => void record(action.key, board[team].slug)}
                      className='flex min-h-[48px] w-full items-center justify-between gap-2 rounded-xl border border-line bg-white px-4 text-sm font-semibold text-ink shadow-sm hover:bg-canvas active:bg-pitch-soft disabled:opacity-50'>
                      <span className="truncate">{action.label.replace(/\s*\(.*\)$/, '')}</span>
                      {action.points > 0 && <span className={cn('rounded-md px-1.5 text-xs font-black tabular-nums', TONE[team].badge)}>+{action.points}</span>}
                    </button>
                  ))}
                </div>
              </div>
            )}
            {board.sport === 'SOCCER' && <p className="mt-3 text-xs text-mute">Clean sheets are credited at full time to goalkeepers and defenders whose team conceded no goals.</p>}
          </section>
        ) : (
          <section className="card p-5 text-center">
            <h2 className="text-lg font-extrabold">Match finished</h2>
            <p className="mx-auto mt-1 max-w-md text-sm text-mute">The result is on the public match page and in everyone&apos;s feed. The board can no longer be changed.</p>
            <Link href={`/matches/${eventId}`} className={buttonClass('primary', 'md', 'mt-4')}>Open the match centre<ExternalLink className="size-4" aria-hidden="true" /></Link>
          </section>
        )}

        <aside aria-labelledby="plays-title" className="card p-4 sm:p-5 xl:sticky xl:top-20">
          <div className="flex items-baseline justify-between gap-2">
            <h2 id="plays-title" className="text-lg font-extrabold">Play-by-play</h2>
            <span className="text-xs text-mute">{board.actions.length} {board.actions.length === 1 ? 'play' : 'plays'}</span>
          </div>
          <p className="mt-1 text-xs text-mute">
            {isFinal ? 'Every play recorded in this match.' : `Updates live on every open board. Undo a play recorded by mistake${isSets ? ' while its set is still in play' : ''}.`}
          </p>
          <ol className="mt-3 space-y-2 xl:max-h-[min(60vh,560px)] xl:overflow-y-auto xl:pr-1">
            {plays.map((play) => (
              <li key={play.id} className="flex items-start gap-3 rounded-xl border border-line/60 bg-chalk p-3">
                <span className="w-12 shrink-0 font-mono text-xs text-mute">
                  {periodTag(rules, play.period)}{play.secondsRemaining !== null && <><br />{clockLabel(play.secondsRemaining)}</>}
                </span>
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-semibold">
                    {play.athleteName && <>{play.jerseyNumber !== null && <span className={play.side ? TONE[playerSideOf(play)].text : undefined}>#{play.jerseyNumber} </span>}{play.athleteName} · </>}
                    {play.label}
                    {play.pointTo === 'opponent' && play.side && <span className="font-normal text-mute"> · point to {board[play.side].name}</span>}
                  </p>
                  <p className="truncate text-xs text-mute">{play.organizationName}{play.registrarName && ` · by ${play.registrarName}`}</p>
                </div>
                <div className="flex shrink-0 flex-col items-end gap-1">
                  {play.points > 0 && play.side && <span className={cn('rounded-md px-1.5 py-0.5 text-xs font-black tabular-nums', TONE[play.side].badge)}>+{play.points}</span>}
                  {canUndo(play) && (
                    <button type="button" disabled={busy} onClick={() => void undo(play.id)} className="inline-flex min-h-[36px] items-center gap-1 rounded-lg px-2 text-xs font-semibold text-danger hover:bg-red-50 disabled:opacity-40"
                      aria-label={`Undo ${play.label}${play.athleteName ? ` by ${play.athleteName}` : ''}`}>
                      <Undo2 className="size-3.5" aria-hidden="true" />Undo
                    </button>
                  )}
                </div>
              </li>
            ))}
            {board.actions.length === 0 && <li className="rounded-xl border border-dashed border-line p-4 text-sm text-mute">No plays recorded yet.</li>}
          </ol>
          {board.actions.length > RECENT_PLAYS && (
            <button type="button" onClick={() => setShowAllPlays((value) => !value)} className={buttonClass('ghost', 'sm', 'mt-2 w-full')}>
              {showAllPlays ? 'Show recent plays only' : `Show all ${board.actions.length} plays`}
            </button>
          )}
        </aside>
      </div>

      <section aria-labelledby="box-title" className="card p-4 sm:p-5">
        <h2 id="box-title" className="text-lg font-extrabold">Box score</h2>
        <p className="mt-1 text-xs text-mute">{isFinal ? 'Final statistics for every player in the lineups.' : 'Every player\'s statistics so far. Scroll sideways on small screens.'}</p>
        <div className="mt-4 grid grid-cols-[minmax(0,1fr)] gap-4 xl:grid-cols-2">
          {SIDES.map((side) => <TeamSheet key={side} board={board} side={side} />)}
        </div>
      </section>

      <p className="text-center text-xs text-mute">Every play is saved as you record it and syncs to other open boards.</p>

      {/* Phones: the selected player's plays slide up from the bottom, within thumb reach. */}
      {selected && !isFinal && (
        <>
          <button type="button" aria-label="Close without recording" tabIndex={-1} className="fixed inset-0 z-30 bg-ink/25 lg:hidden" onClick={() => setSelectedAthlete('')} />
          <div role="dialog" aria-modal="false" aria-label={`Record a play for ${selected.name}`}
            className="fixed inset-x-0 bottom-0 z-40 max-h-[80dvh] overflow-y-auto rounded-t-3xl border-t border-line bg-white p-4 pb-[max(1rem,env(safe-area-inset-bottom))] shadow-lift md:inset-x-auto md:bottom-4 md:left-1/2 md:w-[min(40rem,calc(100%-2rem))] md:-translate-x-1/2 md:rounded-3xl md:border md:p-5 lg:hidden">
            <div className="mx-auto mb-3 h-1.5 w-10 rounded-full bg-line" aria-hidden="true" />
            {selectedHeader(selected, () => setSelectedAthlete(''))}
            {actionButtons(selected)}
          </div>
        </>
      )}

      {/* The last play, with a one-tap undo, floating at the bottom of the screen for a few seconds. */}
      {recent && !(selected && !isFinal) && (
        <div role="status" className="fixed inset-x-3 bottom-[max(0.75rem,env(safe-area-inset-bottom))] z-30 mx-auto flex max-w-xl items-center gap-3 rounded-2xl bg-ink px-4 py-3 text-white shadow-lift">
          <CheckCircle2 className="size-5 shrink-0 text-emerald-300" aria-hidden="true" />
          <p className="min-w-0 flex-1 truncate text-sm">
            <span className="font-semibold">{recent.label}</span>
            {recent.athleteName && <> · {recent.jerseyNumber !== null && `#${recent.jerseyNumber} `}{recent.athleteName}</>}
            {!recent.athleteName && recent.organizationName && <> · {recent.organizationName}</>}
            {recent.pointTo === 'opponent' && recent.side && <> · point to {board[recent.side].name}</>}
          </p>
          <button type="button" disabled={busy} onClick={() => void undo(recent.id)} className="inline-flex min-h-[40px] shrink-0 items-center gap-1 rounded-xl bg-white/10 px-3 text-sm font-bold hover:bg-white/20 disabled:opacity-50">
            <Undo2 className="size-4" aria-hidden="true" />Undo
          </button>
        </div>
      )}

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

function LineupPanel({board, busy, save, setup, edit}: {
  setup: boolean;
  edit: () => void;
  board: GameBoard;
  busy: boolean;
  save: (change: { starters: string[] } | { out: string; in: string }) => void;
}) {
  const [picked, setPicked] = useState(() => SIDES.flatMap(side => {
    const starters = board.lineups.filter(p => p.side === side && p.starter);
    return starters.length > board.starterLimit ? [] : starters.map(p => p.athleteId);
  }));
  const counts = { home: 0, away: 0 };
  for (const player of board.lineups) {
    if (picked.includes(player.athleteId)) counts[player.side]++;
  }
  const valid = SIDES.every(side => counts[side] >= 1 && counts[side] <= board.starterLimit);
  const name = (id: string) => board.lineups.find(p => p.athleteId === id)?.name;
  return (
    <section id="lineups" className="card space-y-3 p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="font-bold">{setup ? 'Choose starting lineups' : 'Lineups & substitutions'}</h2>
        {board.lineupEditable && !setup && <button className="text-sm font-semibold text-pitch" onClick={edit}>Edit starters</button>}
      </div>
      {setup && <p className="text-sm text-mute">Select 1 to {board.starterLimit} starters per team. Unchecked players start on the bench. Save before starting the clock or recording a play.</p>}
      <div className="grid gap-4 md:grid-cols-2">
        {SIDES.map(side => {
          const team = board.lineups.filter(p => p.side === side);
          const active = team.filter(p => p.active);
          const bench = team.filter(p => !p.active);
          return <div key={side} className="min-w-0 rounded-xl bg-canvas p-3">
            <h3 className="mb-2 font-semibold">{board[side].name}</h3>
            {setup && <p className="mb-2 text-sm font-medium text-pitch" aria-live="polite">
              {counts[side]} / {board.starterLimit} starters selected
              {counts[side] === board.starterLimit && ' · Uncheck a starter to swap players.'}
              {!team.length && ' · No players in this match lineup.'}
            </p>}
            {setup ? team.map(p => <label key={p.athleteId} className="flex items-center gap-2 py-2 text-sm">
              <input type="checkbox" checked={picked.includes(p.athleteId)} disabled={busy || (counts[side] >= board.starterLimit && !picked.includes(p.athleteId))}
                onChange={() => setPicked(ids => ids.includes(p.athleteId) ? ids.filter(id => id !== p.athleteId) : [...ids, p.athleteId])} />
              #{p.jerseyNumber} {p.name}
            </label>) : <>
              <p className="text-sm"><b>Started</b> · {team.filter(p => p.starter).map(p => p.name).join(', ')}</p>
              <p className="mt-1 text-sm"><b>{board.status === 'FINAL' ? 'Unused' : 'Bench'}</b> · {bench.filter(p => board.status !== 'FINAL' || !p.played).map(p => p.name).join(', ') || 'None'}</p>
              {board.status !== 'FINAL' && bench.length > 0 && <form className="mt-3 space-y-2" onSubmit={e => {
                e.preventDefault();
                const data = new FormData(e.currentTarget);
                save({out: String(data.get('out')), in: String(data.get('in'))});
              }}>
                {(['out','in'] as const).map(direction => <select key={direction} required name={direction} className="field" aria-label={'Player ' + direction} defaultValue="">
                  <option value="">Player {direction}</option>
                  {(direction === 'out' ? active : bench).map(p => <option key={p.athleteId} value={p.athleteId}>#{p.jerseyNumber} {p.name}</option>)}
                </select>)}
                <button disabled={busy} className={buttonClass('primary','sm')}>Substitute</button>
              </form>}
            </>}
          </div>;
        })}
      </div>
      {setup && <button disabled={busy || !valid} className={buttonClass('primary','md')} onClick={() => save({starters:picked})}>Save starters</button>}
      {!setup && board.lineupEditable && <p role="status" className="text-sm font-semibold text-pitch">Starting lineups saved. You can start the clock.</p>}
      {board.substitutions.map((sub,i) => <p className="text-sm" key={i}>{periodTag(board.rules,sub.period)} · {clockLabel(sub.seconds)} played · {name(sub.out)} off → {name(sub.in)} on</p>)}
    </section>
  );
}

function StatusPill({ label }: { label: 'Final' | 'Live' | 'Paused' }) {
  return (
    <span className={cn('inline-flex shrink-0 items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-bold uppercase tracking-wide',
      label === 'Final' ? 'bg-ink text-white' : label === 'Live' ? 'bg-red-50 text-red-700' : 'bg-sun-soft text-ink')}>
      {label === 'Live' && <span className="size-1.5 animate-pulse rounded-full bg-red-500" aria-hidden="true" />}{label}
    </span>
  );
}

function TeamScore({ side, name, score, sets }: { side: Side; name: string; score: number; sets: boolean }) {
  return (
    <div className={cn('min-w-0', side === 'away' && 'text-right')}>
      <p className={cn('flex items-center gap-1.5 text-xs font-bold sm:text-base', side === 'away' && 'justify-end')}>
        {side === 'home' && <span className={cn('size-2 shrink-0 rounded-full', TONE[side].dot)} aria-hidden="true" />}
        <span className="line-clamp-2 leading-tight" title={name}>{name}</span>
        {side === 'away' && <span className={cn('size-2 shrink-0 rounded-full', TONE[side].dot)} aria-hidden="true" />}
      </p>
      <p className="mt-0.5 font-display text-4xl font-black leading-none tabular-nums sm:text-6xl">{score}</p>
      {sets && <p className="mt-0.5 text-[10px] font-bold uppercase tracking-widest text-mute">Sets</p>}
    </div>
  );
}

/** Score per half, quarter or set, with the period in play highlighted. */
function PeriodStrip({ board }: { board: GameBoard }) {
  const columns = Array.from({ length: Math.max(board.periodScores.length, board.period) }, (_, index) => index);
  const inPlay = (index: number) => index + 1 === board.period && board.status !== 'FINAL';
  return (
    <div className="overflow-x-auto">
      <table className="mx-auto w-full max-w-xl text-center text-sm tabular-nums">
        <caption className="sr-only">Score by {board.rules.periodLabel.toLowerCase()}</caption>
        <thead className="text-[11px] uppercase tracking-wider text-mute">
          <tr>
            <th scope="col" className="px-2 py-1 text-left font-semibold">Team</th>
            {columns.map((index) => <th key={index} scope="col" className={cn('px-2 py-1 font-semibold', inPlay(index) && 'text-pitch')}>{periodTag(board.rules, index + 1)}</th>)}
          </tr>
        </thead>
        <tbody>
          {SIDES.map((side) => (
            <tr key={side} className="border-t border-line/60">
              <th scope="row" className="max-w-[10rem] truncate px-2 py-1.5 text-left font-semibold">
                <span className={cn('mr-1.5 inline-block size-2 rounded-full align-middle', TONE[side].dot)} aria-hidden="true" />{board[side].name}
              </th>
              {columns.map((index) => <td key={index} className={cn('px-2 py-1.5 font-bold', inPlay(index) && 'bg-pitch-soft/60')}>{board.periodScores[index]?.[side] ?? 0}</td>)}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function TeamSheet({ board, side }: { board: GameBoard; side: Side }) {
  const players = board.lineups.filter((player) => player.side === side);

  return (
    <section className="min-w-0 rounded-xl border border-line/70">
      <h3 className={cn('flex items-center gap-2 border-b border-line/70 px-3 py-2 text-sm font-bold', TONE[side].text)}>
        <span className={cn('size-2 shrink-0 rounded-full', TONE[side].dot)} aria-hidden="true" /><span className="truncate">{board[side].name}</span>
      </h3>
      {players.length === 0 ? <p className="px-3 py-6 text-center text-sm text-mute">No players in this lineup.</p> : (
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="text-[10px] uppercase tracking-wider text-mute">
              <tr>
                <th scope="col" className="px-3 py-2">No.</th>
                <th scope="col" className="sticky left-0 bg-white px-2 py-2">Player</th>
                {board.rules.stats.map((stat) => <th key={stat.key} scope="col" className="px-2 py-2 text-center"><abbr title={stat.label} className="no-underline">{stat.short}</abbr></th>)}
              </tr>
            </thead>
            <tbody className="divide-y divide-line/60">
              {players.map((player) => (
                <tr key={player.athleteId}>
                  <td className={cn('px-3 py-2.5 font-mono font-bold', TONE[side].text)}>{player.jerseyNumber}</td>
                  <td className="sticky left-0 whitespace-nowrap bg-white px-2 py-2.5 font-semibold">{player.name}</td>
                  {board.rules.stats.map((stat, index) => <td key={stat.key} className={cn('px-2 py-2.5 text-center tabular-nums', index === 0 && 'font-bold')}>{player.stats[stat.key] ?? '–'}</td>)}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
