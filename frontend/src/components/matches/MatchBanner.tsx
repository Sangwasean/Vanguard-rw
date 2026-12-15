import { MapPin } from 'lucide-react';
import { matchWinner, type MatchSummary } from '@/lib/api-matches';
import { SPORT_CONFIG } from '@/lib/sports';
import { cn, formatDate, initials } from '@/lib/utils';
import { SportCourt } from './SportCourt';

const CREST_TINTS = ['bg-pitch text-white', 'bg-lake text-white', 'bg-sun text-ink', 'bg-white text-ink', 'bg-emerald-300 text-ink', 'bg-sky-300 text-ink'];

const crestTint = (name: string) => CREST_TINTS[[...name].reduce((sum, ch) => sum + ch.charCodeAt(0), 0) % CREST_TINTS.length];

/**
 * The match's banner image: the sport's court markings behind both teams, the score (or kick-off time) and where it is
 * played. Generated from the match itself, so every fixture and result has artwork.
 */
export function MatchBanner({ match, size = 'card', live }: { match: MatchSummary; size?: 'card' | 'hero'; live?: React.ReactNode }) {
  const hero = size === 'hero';
  const winner = matchWinner(match);
  const hasScore = match.homeScore !== null && match.awayScore !== null && match.status !== 'UPCOMING';
  const setInPlay = liveSetScore(match);

  return (
    <div
      role="img"
      aria-label={bannerLabel(match)}
      className={cn('relative isolate overflow-hidden bg-gradient-to-br from-pitch-dark via-[#0e3a2a] to-ink text-white', hero ? 'rounded-3xl px-4 py-6 sm:px-10 sm:py-9' : 'px-4 py-5 sm:px-6')}
    >
      <SportCourt sport={match.sport} className="absolute inset-0 -z-10 size-full text-white/[0.09]" />
      <div className="absolute -right-16 -top-16 -z-10 size-48 rounded-full bg-sun/10 blur-3xl" aria-hidden="true" />

      <div aria-hidden="true">
        <div className="flex items-center justify-between gap-3 text-[11px] font-bold uppercase tracking-[0.18em]">
          <span className="text-emerald-200">{SPORT_CONFIG[match.sport].label}</span>
          <StatusPill match={match} />
        </div>

        <div className={cn('grid grid-cols-[1fr_auto_1fr] items-center gap-2 sm:gap-6', hero ? 'mt-6' : 'mt-4')}>
          <Team name={match.home.name} dimmed={winner === 'away'} hero={hero} />
          <div className="text-center">
            {hasScore ? (
              <p className={cn('font-black tabular-nums leading-none', hero ? 'text-5xl sm:text-7xl' : 'text-4xl sm:text-5xl')}>
                <span className={cn(winner === 'away' && 'text-white/55')}>{match.homeScore}</span>
                <span className="px-1.5 text-white/35 sm:px-3">–</span>
                <span className={cn(winner === 'home' && 'text-white/55')}>{match.awayScore}</span>
              </p>
            ) : (
              <p className={cn('font-black uppercase text-white/80', hero ? 'text-3xl sm:text-4xl' : 'text-2xl')}>vs</p>
            )}
            {match.scoring === 'SETS' && hasScore && <p className="mt-1 text-[10px] font-bold uppercase tracking-widest text-white/50">Sets</p>}
            {/* The match centre passes its own live line (period and clock), so the set score shows here on cards only. */}
            {setInPlay && !live && (
              <p className="mt-2 inline-flex items-center gap-1.5 rounded-full bg-black/30 px-2.5 py-1 text-xs font-bold tabular-nums">
                <span className="text-white/55">{match.periodLabel ?? 'Set'} {match.period}</span>{setInPlay.home}–{setInPlay.away}
              </p>
            )}
            {live}
          </div>
          <Team name={match.away.name} dimmed={winner === 'home'} hero={hero} />
        </div>

        <p className={cn('flex flex-wrap items-center justify-center gap-x-2 gap-y-1 text-center text-xs text-white/65', hero ? 'mt-6' : 'mt-4')}>
          <span>{formatDate(match.startsAt, true)}</span>
          <span className="inline-flex items-center gap-1"><MapPin className="size-3.5" />{match.venue}, {match.district}</span>
        </p>
      </div>
    </div>
  );
}

function Team({ name, dimmed, hero }: { name: string; dimmed: boolean; hero: boolean }) {
  return (
    <div className={cn('flex min-w-0 flex-col items-center gap-2 text-center', dimmed && 'opacity-60')}>
      <span className={cn('flex shrink-0 items-center justify-center rounded-2xl font-display font-black shadow-lg ring-2 ring-white/20', crestTint(name), hero ? 'size-16 text-xl sm:size-20 sm:text-2xl' : 'size-12 text-base')}>
        {initials(name) || '?'}
      </span>
      <span className={cn('line-clamp-2 font-bold leading-tight', hero ? 'text-base sm:text-lg' : 'text-sm')}>{name}</span>
    </div>
  );
}

export function StatusPill({ match, className }: { match: Pick<MatchSummary, 'status' | 'period' | 'periodLabel'>; className?: string }) {
  if (match.status === 'LIVE') {
    return (
      <span className={cn('inline-flex items-center gap-1.5 rounded-full bg-red-500/90 px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider text-white', className)}>
        <span className="size-1.5 animate-pulse rounded-full bg-white" />Live{match.periodLabel && match.period ? ` · ${match.periodLabel} ${match.period}` : ''}
      </span>
    );
  }
  const label = { FINAL: 'Full time', UPCOMING: 'Upcoming', CANCELLED: 'Cancelled' }[match.status];
  return <span className={cn('rounded-full bg-white/15 px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider text-white', className)}>{label}</span>;
}

/** Points in the set being played, for a live volleyball match. */
function liveSetScore(match: MatchSummary): { home: number; away: number } | null {
  if (match.status !== 'LIVE' || match.scoring !== 'SETS' || !match.period) return null;
  return match.periodScores[match.period - 1] ?? { home: 0, away: 0 };
}

function bannerLabel(match: MatchSummary): string {
  const sport = SPORT_CONFIG[match.sport].label;
  const setInPlay = liveSetScore(match);
  if (setInPlay) {
    const set = `${(match.periodLabel ?? 'Set').toLowerCase()} ${match.period}`;
    return `${sport}, live: ${match.home.name} ${match.homeScore ?? 0} sets, ${match.away.name} ${match.awayScore ?? 0} sets; ${set} is ${setInPlay.home}–${setInPlay.away}.`;
  }
  if (match.status === 'FINAL') return `${sport} result: ${match.home.name} ${match.homeScore}, ${match.away.name} ${match.awayScore}.`;
  if (match.status === 'LIVE') return `${sport}, live: ${match.home.name} ${match.homeScore ?? 0}, ${match.away.name} ${match.awayScore ?? 0}.`;
  return `${sport}: ${match.home.name} against ${match.away.name}, ${formatDate(match.startsAt, true)} at ${match.venue}.`;
}
