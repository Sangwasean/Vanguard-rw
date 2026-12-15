'use client';

import { useCallback, useEffect, useMemo, useState, useSyncExternalStore } from 'react';
import Link from 'next/link';
import { ArrowLeft, Pause, Play, RotateCcw } from 'lucide-react';
import { AuthApiError } from '@/lib/auth';
import { getBasketballGameBoard, recordBasketballAction, undoGameAction, updateBasketballClock, type BasketballGameBoard, type BasketballStat } from '@/lib/api-events';
import { useSession } from '@/lib/session';
import { buttonClass } from '@/lib/ui';

const PERIOD_SECONDS = 600;
let currentTime = 0;
let clockTimer: number | undefined;
const clockListeners = new Set<() => void>();
function subscribeToClock(listener: () => void) {
  clockListeners.add(listener);
  if (clockTimer === undefined) {
    clockTimer = window.setInterval(() => {
      currentTime = Date.now();
      clockListeners.forEach((notify) => notify());
    }, 250);
  }
  return () => {
    clockListeners.delete(listener);
    if (clockListeners.size === 0 && clockTimer !== undefined) {
      window.clearInterval(clockTimer);
      clockTimer = undefined;
    }
  };
}
const getClockSnapshot = () => currentTime;
const getServerClockSnapshot = () => 0;
const emptyStats = { points: 0, rebounds: 0, assists: 0, steals: 0, blocks: 0, turnovers: 0, fouls: 0 };
const quickStats: { action: BasketballStat; label: string }[] = [
  { action: 'POINT_1', label: 'Free throw +1' }, { action: 'POINT_2', label: '2 points' }, { action: 'POINT_3', label: '3 points' },
  { action: 'REBOUND', label: 'Rebound' }, { action: 'ASSIST', label: 'Assist' }, { action: 'STEAL', label: 'Steal' },
  { action: 'BLOCK', label: 'Block' }, { action: 'TURNOVER', label: 'Turnover' }, { action: 'FOUL', label: 'Foul' },
];

function clockLabel(seconds: number): string {
  const safe = Math.max(0, seconds);
  return `${Math.floor(safe / 60).toString().padStart(2, '0')}:${(safe % 60).toString().padStart(2, '0')}`;
}

export function BasketballGameBoardPage({ eventId }: { eventId: string }) {
  const { accessToken, ready } = useSession();
  const [board, setBoard] = useState<BasketballGameBoard | null>(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [selectedTeam, setSelectedTeam] = useState('');
  const [selectedAthlete, setSelectedAthlete] = useState('');
  const now = useSyncExternalStore(subscribeToClock, getClockSnapshot, getServerClockSnapshot);

  const load = useCallback(async (quiet = false) => {
    if (!accessToken) return;
    try {
      const fresh = await getBasketballGameBoard(accessToken, eventId);
      setBoard(fresh);
      setError('');
      setSelectedTeam((current) => current || fresh.home.slug);
    } catch (cause) {
      if (!quiet) setError(cause instanceof AuthApiError ? cause.message : 'Could not load this game board.');
    }
  }, [accessToken, eventId]);

  useEffect(() => {
    if (!ready || !accessToken) return;
    let active = true;
    getBasketballGameBoard(accessToken, eventId)
      .then((fresh) => {
        if (!active) return;
        setBoard(fresh);
        setSelectedTeam((current) => current || fresh.home.slug);
      })
      .catch((cause) => {
        if (active) setError(cause instanceof AuthApiError ? cause.message : 'Could not load this game board.');
      });
    return () => { active = false; };
  }, [ready, accessToken, eventId]);
  useEffect(() => {
    const poll = window.setInterval(() => void load(true), 4000);
    return () => window.clearInterval(poll);
  }, [load]);

  const seconds = useMemo(() => {
    if (!board || board.status !== 'RUNNING' || !board.clockStartedAt) return board?.secondsRemaining ?? PERIOD_SECONDS;
    return Math.max(0, board.secondsRemaining - Math.floor((now - new Date(board.clockStartedAt).getTime()) / 1000));
  }, [board, now]);
  const players = board?.lineups.filter((player) => player.organizationSlug === selectedTeam) ?? [];
  const selected = players.find((player) => player.athleteId === selectedAthlete);
  const selectedStats = selected ? board?.playerStats[selected.athleteId] ?? emptyStats : null;

  async function sendAction(action: BasketballStat) {
    if (!accessToken || !board || !selected || busy) return;
    setBusy(true);
    try {
      setBoard(await recordBasketballAction(accessToken, eventId, { action, athleteId: selected.athleteId, organizationSlug: selected.organizationSlug }));
    } catch (cause) { setError(cause instanceof Error ? cause.message : 'Could not record this play.'); }
    finally { setBusy(false); }
  }

  async function undo(actionId: string) {
    if (!accessToken || !board || busy || board.status === 'FINAL') return;
    setBusy(true);
    try {
      setBoard(await undoGameAction<BasketballGameBoard>(accessToken, eventId, actionId));
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not undo this play.');
    } finally {
      setBusy(false);
    }
  }

  async function setClock(next: { period: number; secondsRemaining: number; status: BasketballGameBoard['status'] }) {
    if (!accessToken || !board || busy) return;
    setBusy(true);
    try { setBoard(await updateBasketballClock(accessToken, eventId, next)); }
    catch (cause) { setError(cause instanceof Error ? cause.message : 'Could not update the game clock.'); }
    finally { setBusy(false); }
  }

  if (!ready || !board) return <main className="container-page py-10"><p role="status" className="text-mute">{error || 'Loading basketball game board…'}</p>{error && <button className={buttonClass('outline', 'sm', 'mt-3')} onClick={() => void load()}>Try again</button>}</main>;

  return (
    <main className="min-h-dvh bg-[#0b1512] px-3 py-4 text-white sm:px-6 sm:py-6">
      <div className="mx-auto max-w-7xl space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <Link href={`/events/${eventId}`} className="inline-flex items-center gap-2 text-sm text-white/70 hover:text-white"><ArrowLeft className="size-4" />Match details</Link>
          <span className={`rounded-full px-3 py-1 text-xs font-bold tracking-wide ${board.status === 'RUNNING' ? 'bg-red-500/20 text-red-200' : board.status === 'FINAL' ? 'bg-white/15 text-white/70' : 'bg-amber-400/15 text-amber-200'}`}>{board.status === 'RUNNING' ? 'LIVE' : board.status}</span>
        </div>

        <header className="rounded-3xl border border-white/10 bg-[#13211c] p-4 shadow-2xl sm:p-7">
          <p className="text-center text-xs font-bold uppercase tracking-[0.24em] text-emerald-300">Basketball · Period {board.period} of 4</p>
          <div className="mt-4 grid grid-cols-[1fr_auto_1fr] items-center gap-2 sm:gap-8">
            <TeamScore name={board.home.name} score={board.homeScore} />
            <div className="text-center">
              <div className="font-mono text-4xl font-black tabular-nums sm:text-6xl">{clockLabel(seconds)}</div>
              <div className="mt-2 text-[10px] font-bold uppercase tracking-widest text-white/45">Game clock</div>
            </div>
            <TeamScore name={board.away.name} score={board.awayScore} align="right" />
          </div>
          <div className="mt-5 flex flex-wrap justify-center gap-2">
            {board.status === 'RUNNING' ? (
              <button disabled={busy} onClick={() => void setClock({ period: board.period, secondsRemaining: seconds, status: 'PAUSED' })} className="inline-flex items-center gap-2 rounded-xl bg-amber-400 px-5 py-3 font-bold text-black"><Pause className="size-4" />Pause clock</button>
            ) : board.status === 'PAUSED' && (
              <button disabled={busy || seconds === 0} onClick={() => void setClock({ period: board.period, secondsRemaining: seconds, status: 'RUNNING' })} className="inline-flex items-center gap-2 rounded-xl bg-emerald-400 px-5 py-3 font-bold text-black"><Play className="size-4" />Start clock</button>
            )}
            {board.status === 'PAUSED' && <button disabled={busy} onClick={() => { if (board.period === 4 && !window.confirm('End this game? The final score and player stats are saved to rankings and cannot be changed afterwards.')) return; void setClock({ period: Math.min(board.period + 1, 4), secondsRemaining: PERIOD_SECONDS, status: board.period === 4 ? 'FINAL' : 'PAUSED' }); }} className="rounded-xl border border-white/15 px-4 py-3 text-sm font-semibold">{board.period === 4 ? 'End game' : 'Next period'}</button>}
            {board.status === 'PAUSED' && seconds === 0 && board.period <= 4 && <button disabled={busy} onClick={() => void setClock({ period: board.period, secondsRemaining: PERIOD_SECONDS, status: 'PAUSED' })} className="inline-flex items-center gap-2 rounded-xl border border-white/15 px-4 py-3 text-sm font-semibold"><RotateCcw className="size-4" />Reset period</button>}
          </div>
        </header>

        {error && <p role="alert" className="rounded-xl border border-red-400/30 bg-red-950/50 p-3 text-sm text-red-200">{error}</p>}

        <div className="space-y-5">
          <section className="rounded-2xl border border-white/10 bg-[#13211c] p-4 sm:p-5">
            <h1 className="mb-4 text-xl font-extrabold">Player score sheet</h1>
            <div className="grid gap-4 lg:grid-cols-2">
              {[board.home, board.away].map((team) => {
                const teamPlayers = board.lineups.filter((player) => player.organizationSlug === team.slug);
                return (
                  <section key={team.slug} className="min-w-0 rounded-xl border border-white/10 bg-black/10 p-3">
                    <h2 className="mb-2 truncate text-sm font-bold text-emerald-300 sm:text-base" title={team.name}>{team.name}</h2>
                    {teamPlayers.length === 0 ? <p className="py-6 text-center text-sm text-white/50">No lineup players added.</p> : (
                      <div className="overflow-x-auto">
                        <table className="w-full min-w-[510px] text-left text-xs sm:text-sm">
                          <thead className="border-b border-white/10 text-[9px] uppercase tracking-wider text-white/45 sm:text-[10px]"><tr><th className="px-2 py-2">No.</th><th className="px-2 py-2">Player</th><th className="px-2 py-2">PTS</th><th className="px-2 py-2">REB</th><th className="px-2 py-2">AST</th><th className="px-2 py-2">STL</th><th className="px-2 py-2">BLK</th><th className="px-2 py-2">TO</th></tr></thead>
                          <tbody className="divide-y divide-white/5">{teamPlayers.map((player) => {
                            const stats = board.playerStats[player.athleteId] ?? emptyStats;
                            const isSelected = selectedAthlete === player.athleteId;
                            return <tr key={player.athleteId} onClick={() => { setSelectedTeam(team.slug); setSelectedAthlete(player.athleteId); }} aria-selected={isSelected} className={`cursor-pointer transition-colors ${isSelected ? 'bg-emerald-300/15' : 'hover:bg-white/5'}`}><td className="px-2 py-3 font-mono font-bold text-emerald-300">{player.jerseyNumber}</td><td className="whitespace-nowrap px-2 py-3 font-semibold">{player.name}</td><td className="px-2 py-3 font-bold">{stats.points}</td><td className="px-2 py-3">{stats.rebounds}</td><td className="px-2 py-3">{stats.assists}</td><td className="px-2 py-3">{stats.steals}</td><td className="px-2 py-3">{stats.blocks}</td><td className="px-2 py-3">{stats.turnovers}</td></tr>;
                          })}</tbody>
                        </table>
                      </div>
                    )}
                  </section>
                );
              })}
            </div>

            <div className="mt-5 border-t border-white/10 pt-5">
              <div className="mb-3 flex items-baseline justify-between gap-3"><h2 className="font-bold">Record a play</h2><p className="text-right text-sm text-white/50">{selected ? `#${selected.jerseyNumber} ${selected.name}` : 'Select a player above'}</p></div>
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                {quickStats.map(({ action, label }) => <button key={action} disabled={!selected || busy || board.status === 'FINAL'} onClick={() => void sendAction(action)} className={`rounded-xl border border-white/10 px-3 py-3 text-sm font-bold transition-colors ${action.startsWith('POINT') ? 'bg-emerald-400 text-black hover:bg-emerald-300' : 'bg-white/5 text-white hover:bg-white/10'} disabled:cursor-not-allowed disabled:opacity-40`}>{label}</button>)}
              </div>
              {selectedStats && <p className="mt-3 text-xs text-white/45">Selected: {selectedStats.points} PTS · {selectedStats.rebounds} REB · {selectedStats.assists} AST · {selectedStats.fouls} fouls</p>}
            </div>
          </section>

          <aside className="rounded-2xl border border-white/10 bg-[#13211c] p-4 sm:p-5">
            <h2 className="font-extrabold">Play-by-play</h2>
            <p className="mt-1 text-xs text-white/45">Updates live across open scoreboards.</p>
            <ol className="mt-4 max-h-[620px] space-y-2 overflow-auto">
              {board.actions.map((action) => <li key={action.id} className="rounded-xl bg-black/20 p-3"><div className="flex items-center justify-between gap-2 text-xs text-white/45"><span>Q{action.period} · {clockLabel(action.secondsRemaining)}</span><span>#{action.jerseyNumber}</span></div><p className="mt-1 text-sm font-semibold">{action.athleteName} · {quickStats.find((item) => item.action === action.action)?.label}</p><p className="mt-1 text-xs text-white/45">{action.organizationName} · {action.registrarName}</p>{board.status !== 'FINAL' && <button type="button" disabled={busy} onClick={() => void undo(action.id)} className="mt-2 text-xs font-semibold text-red-200 underline disabled:opacity-40">Undo</button>}</li>)}
              {board.actions.length === 0 && <li className="rounded-xl border border-dashed border-white/15 p-4 text-sm text-white/45">No plays recorded yet.</li>}
            </ol>
          </aside>
        </div>
        <p className="text-center text-xs text-white/35">Score and player actions are saved as you record them. This board syncs with other open devices.</p>
      </div>
    </main>
  );
}

function TeamScore({ name, score, align = 'left' }: { name: string; score: number; align?: 'left' | 'right' }) {
  return <div className={align === 'right' ? 'text-right' : ''}><p className="truncate text-sm font-bold text-white/70 sm:text-lg">{name}</p><p className="mt-1 text-5xl font-black tabular-nums sm:text-7xl">{score}</p></div>;
}
