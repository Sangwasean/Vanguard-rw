'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import {
  ArrowLeft, ArrowRight, BarChart3, Building2, CalendarDays, Clock, Dumbbell, Hourglass, Mail, MapPin, Megaphone, Radio, Search, Shirt, Trophy, UserRound,
} from 'lucide-react';
import { AuthApiError } from '@/lib/auth';
import { getAthleteHub, type AthleteHub as Hub, type HubClub, type HubEvent, type HubGame, type HubRanking } from '@/lib/api-athlete-hub';
import { categoryLabel, type AgeGroup } from '@/lib/api-rankings';
import { EVENT_TYPE_LABEL } from '@/lib/events';
import { useSession } from '@/lib/session';
import { SPORT_CONFIG } from '@/lib/sports';
import { buttonClass } from '@/lib/ui';
import { cn, formatDate } from '@/lib/utils';
import { NoticeCard } from '@/components/layout/PageHeader';
import { Avatar } from '@/components/ui/Avatar';
import { VerifiedBadge } from '@/components/ui/VerifiedBadge';
import { RankBadge } from '@/components/rankings/RankBadge';

/**
 * A family's view of one athlete's journey: the clubs they belong to and how to reach them, everything coming up,
 * club news, recent games and how close they are to a ranking.
 */
export function AthleteHub({ slug }: { slug: string }) {
  const { accessToken, ready } = useSession();
  const [hub, setHub] = useState<Hub | null>(null);
  const [failure, setFailure] = useState<{ status: number; message: string } | null>(null);
  const [retry, setRetry] = useState(0);

  useEffect(() => {
    if (!accessToken) return;
    let active = true;
    getAthleteHub(accessToken, slug)
      .then((data) => { if (active) { setHub(data); setFailure(null); } })
      .catch((cause) => {
        if (active) setFailure({ status: cause instanceof AuthApiError ? cause.status : 0, message: cause instanceof Error ? cause.message : 'This page could not be loaded.' });
      });
    return () => { active = false; };
  }, [accessToken, slug, retry]);

  if (ready && !accessToken) {
    return <NoticeCard icon={UserRound} title="Sign in to follow your athlete" actions={<Link href="/login" className={buttonClass('primary', 'md')}>Sign in</Link>} />;
  }
  if (failure && (failure.status === 403 || failure.status === 404)) {
    return (
      <NoticeCard icon={UserRound} title="This athlete is not on your account" actions={<Link href="/dashboard" className={buttonClass('primary', 'md')}>Back to your dashboard</Link>}>
        Only the family that manages an athlete&apos;s profile can open this page.
      </NoticeCard>
    );
  }
  if (failure && !hub) {
    return (
      <NoticeCard title="Something went wrong" actions={<button type="button" onClick={() => setRetry((count) => count + 1)} className={buttonClass('primary', 'md')}>Try again</button>}>
        {failure.message}
      </NoticeCard>
    );
  }
  if (!hub) return <HubSkeleton />;

  const { athlete } = hub;
  const name = `${athlete.firstName} ${athlete.lastName}`;
  const confirmedClubs = hub.clubs.filter((club) => club.status === 'CONFIRMED');
  const nextUp = hub.upcoming[0] ?? null;
  const bestRank = hub.rankings.map((ranking) => ranking.rank).filter((rank) => rank !== null).sort((a, b) => a.rank - b.rank)[0] ?? null;
  const closest = hub.rankings.filter((ranking) => !ranking.rank).sort((a, b) => (a.needed - a.played) - (b.needed - b.played))[0] ?? null;

  return (
    <div className="space-y-6">
      <Link href="/dashboard" className="inline-flex items-center gap-2 text-sm font-semibold text-mute hover:text-ink"><ArrowLeft className="size-4" aria-hidden="true" />Dashboard</Link>

      <section className="relative isolate overflow-hidden rounded-3xl bg-gradient-to-br from-pitch-dark via-[#0e3a2a] to-ink p-5 text-white sm:p-8" aria-labelledby="hub-name">
        <div className="absolute -right-20 -top-20 -z-10 size-72 rounded-full bg-sun/10 blur-3xl" aria-hidden="true" />
        <div className="flex flex-col gap-5 sm:flex-row sm:items-center">
          <Avatar name={name} size="xl" className="ring-4 ring-white/15" />
          <div className="min-w-0 flex-1">
            <p className="text-xs font-bold uppercase tracking-[0.2em] text-emerald-200">Athlete journey</p>
            <h1 id="hub-name" className="mt-1 truncate text-3xl font-extrabold sm:text-4xl">{name}</h1>
            <p className="mt-1 text-white/70">
              Age {athlete.age} · {categoryLabel(athlete.ageGroup as AgeGroup, athlete.gender)}
              {athlete.sports.length > 0 && ` · ${athlete.sports.map((sport) => SPORT_CONFIG[sport].label).join(', ')}`}
            </p>
            {!athlete.published && <p className="mt-2 inline-flex rounded-full bg-sun px-3 py-1 text-xs font-bold text-ink">Profile not published: clubs and scouts cannot see it yet</p>}
          </div>
          <div className="flex flex-wrap gap-2">
            <Link href={`/athletes/${athlete.slug}`} className={buttonClass('light', 'md')}>View portfolio</Link>
            <Link href="/orgs" className={buttonClass('outline', 'md', 'border-white/25 bg-white/10 text-white hover:bg-white/20 hover:text-white')}><Search className="size-4" aria-hidden="true" />Find a club</Link>
          </div>
        </div>

        <dl className="mt-6 grid grid-cols-2 gap-3 lg:grid-cols-4">
          <Stat icon={Building2} label="Clubs" value={String(confirmedClubs.length)} hint={hub.clubs.length > confirmedClubs.length ? `${hub.clubs.length - confirmedClubs.length} pending` : confirmedClubs[0]?.name ?? 'None yet'} />
          <Stat icon={CalendarDays} label="Next up" value={nextUp ? shortDate(nextUp.startsAt) : '—'} hint={nextUp ? nextUp.title : 'Nothing scheduled'} />
          <Stat icon={Shirt} label="Games played" value={String(hub.games.length)} hint={hub.games[0] ? `Last: ${resultWord(hub.games[0])}` : 'No finished games yet'} />
          <Stat icon={Trophy} label="Best rank" value={bestRank ? `#${bestRank.rank}` : closest ? `${closest.played}/${closest.needed}` : '—'}
            hint={bestRank ? `${SPORT_CONFIG[bestRank.sport].label} · of ${bestRank.total}` : closest ? `${closest.fromGameBoards ? 'matches' : 'entries'} to be ranked in ${SPORT_CONFIG[closest.sport].label}` : 'No ranked sport'} />
        </dl>
      </section>

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1.55fr)_minmax(0,1fr)]">
        <div className="space-y-6">
          <Panel icon={CalendarDays} title="Coming up" description="Matches they are named in, events they have a pass for and public events from their clubs.">
            {hub.upcoming.length === 0 ? (
              <Empty>
                Nothing scheduled yet.{' '}
                {confirmedClubs.length === 0 ? 'Once a club accepts them, its events and fixtures appear here.' : <>Browse <Link href="/events" className="font-semibold text-pitch-dark underline">events and tryouts</Link>.</>}
              </Empty>
            ) : (
              <ol className="divide-y divide-line/70">{hub.upcoming.map((event) => <UpcomingRow key={event.id} event={event} firstName={athlete.firstName} />)}</ol>
            )}
          </Panel>

          <Panel icon={Shirt} title="Recent games" description="Finished matches and their own numbers from the game board." action={hub.games.length > 0 ? <Link href="/matches?tab=results" className="text-sm font-semibold text-pitch-dark hover:underline">All results</Link> : undefined}>
            {hub.games.length === 0 ? (
              <Empty>No finished games yet. When a registrar ends a match {athlete.firstName} played in, the result and stats appear here.</Empty>
            ) : (
              <ul className="space-y-3">{hub.games.map((game) => <GameRow key={game.eventId} game={game} />)}</ul>
            )}
          </Panel>
        </div>

        <div className="space-y-6">
          <Panel icon={Building2} title="Clubs and academies">
            {hub.clubs.length === 0 ? (
              <Empty>
                {athlete.firstName} is not in a club yet. Ask to join one and its training times, events and news will show here.
                <Link href="/orgs" className={buttonClass('primary', 'sm', 'mt-3')}><Search className="size-4" aria-hidden="true" />Find a club</Link>
              </Empty>
            ) : (
              <ul className="space-y-3">{hub.clubs.map((club) => <ClubCard key={club.slug} club={club} />)}</ul>
            )}
          </Panel>

          <Panel icon={BarChart3} title={`Rankings · ${hub.rankings[0]?.season ?? new Date().getFullYear()}`} action={<Link href="/rankings" className="text-sm font-semibold text-pitch-dark hover:underline">Leaderboards</Link>}>
            {hub.rankings.length === 0 ? (
              <Empty>Add a sport to the profile to follow rankings.</Empty>
            ) : (
              <ul className="space-y-3">{hub.rankings.map((ranking) => <RankingRow key={ranking.sport} ranking={ranking} />)}</ul>
            )}
          </Panel>

          <Panel icon={Megaphone} title="Club news">
            {hub.news.length === 0 ? (
              <Empty>{confirmedClubs.length === 0 ? 'News from their clubs appears here once they join one.' : 'No announcements from their clubs yet.'}</Empty>
            ) : (
              <ul className="space-y-3">
                {hub.news.map((item) => (
                  <li key={item.id} className="rounded-2xl bg-chalk p-3">
                    <p className="whitespace-pre-line text-sm">{item.body}</p>
                    <p className="mt-2 text-xs text-mute"><Link href={`/orgs/${item.club.slug}`} className="font-semibold text-ink hover:underline">{item.club.name}</Link> · {timeAgo(item.postedAt)}</p>
                  </li>
                ))}
              </ul>
            )}
          </Panel>
        </div>
      </div>
    </div>
  );
}

function Stat({ icon: Icon, label, value, hint }: { icon: typeof Trophy; label: string; value: string; hint: string }) {
  return (
    <div className="rounded-2xl bg-white/[0.07] p-3 ring-1 ring-white/10 sm:p-4">
      <dt className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-white/55"><Icon className="size-3.5" aria-hidden="true" />{label}</dt>
      <dd className="mt-1 text-2xl font-black tabular-nums sm:text-3xl">{value}</dd>
      <dd className="truncate text-xs text-white/60" title={hint}>{hint}</dd>
    </div>
  );
}

function Panel({ icon: Icon, title, description, action, children }: { icon: typeof Trophy; title: string; description?: string; action?: React.ReactNode; children: React.ReactNode }) {
  return (
    <section className="card p-4 sm:p-5">
      <div className="mb-4 flex items-start justify-between gap-3">
        <div className="flex items-start gap-3">
          <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-pitch-soft text-pitch-dark"><Icon className="size-4" aria-hidden="true" /></span>
          <div>
            <h2 className="font-extrabold">{title}</h2>
            {description && <p className="text-xs text-mute">{description}</p>}
          </div>
        </div>
        {action}
      </div>
      {children}
    </section>
  );
}

function Empty({ children }: { children: React.ReactNode }) {
  return <div className="flex flex-col items-start rounded-2xl border border-dashed border-line p-4 text-sm text-mute">{children}</div>;
}

function UpcomingRow({ event, firstName }: { event: HubEvent; firstName: string }) {
  const start = new Date(event.startsAt);
  const href = event.type === 'MATCH' && event.hasMatchCentre ? `/matches/${event.id}` : `/events/${event.id}`;
  return (
    <li>
      <Link href={href} className="group flex gap-3 py-3 first:pt-0 last:pb-0 sm:gap-4">
        <span className={cn('flex w-14 shrink-0 flex-col items-center justify-center rounded-2xl py-2 text-center', event.live ? 'bg-red-50 text-red-700' : 'bg-chalk text-ink')}>
          <span className="text-[10px] font-bold uppercase tracking-wider">{start.toLocaleDateString('en-GB', { month: 'short' })}</span>
          <span className="text-xl font-black leading-none">{start.getDate()}</span>
          <span className="text-[10px] font-semibold text-mute">{start.toLocaleDateString('en-GB', { weekday: 'short' })}</span>
        </span>
        <span className="min-w-0 flex-1">
          <span className="flex flex-wrap items-center gap-1.5">
            {event.live && <span className="inline-flex items-center gap-1 rounded-full bg-red-500 px-2 py-0.5 text-[10px] font-bold uppercase text-white"><Radio className="size-3" aria-hidden="true" />Live</span>}
            <span className="rounded-full bg-pitch-soft px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-pitch-dark">{EVENT_TYPE_LABEL[event.type]}</span>
            <span className="text-[11px] font-semibold text-mute">{SPORT_CONFIG[event.sport].label}</span>
          </span>
          <span className="mt-1 block truncate font-bold group-hover:underline">{event.type === 'MATCH' && event.opponent ? `${event.host} v ${event.opponent}` : event.title}</span>
          <span className="mt-0.5 flex flex-wrap items-center gap-x-3 gap-y-0.5 text-xs text-mute">
            <span className="inline-flex items-center gap-1"><Clock className="size-3.5" aria-hidden="true" />{start.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })}</span>
            <span className="inline-flex min-w-0 items-center gap-1"><MapPin className="size-3.5 shrink-0" aria-hidden="true" /><span className="truncate">{event.venue}, {event.district}</span></span>
          </span>
          {(event.inLineup || event.registered) && (
            <span className="mt-1.5 inline-flex items-center gap-1 rounded-full bg-sun-soft px-2 py-0.5 text-[11px] font-semibold text-ink">
              {event.inLineup ? <><Shirt className="size-3" aria-hidden="true" />{firstName} is in the lineup</> : <>{firstName} has a pass</>}
            </span>
          )}
        </span>
        <ArrowRight className="mt-1 size-4 shrink-0 text-mute transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
      </Link>
    </li>
  );
}

function GameRow({ game }: { game: HubGame }) {
  const tone = { WIN: 'bg-pitch text-white', LOSS: 'bg-red-500 text-white', DRAW: 'bg-line text-ink' }[game.result];
  const content = (
    <>
      <span className={cn('grid size-10 shrink-0 place-items-center rounded-xl text-sm font-black', tone)} aria-label={resultWord(game)}>{game.result[0]}</span>
      <span className="min-w-0 flex-1">
        <span className="flex items-baseline justify-between gap-2">
          <span className="truncate font-bold">v {game.opponent ?? 'Opponent'}</span>
          <span className="shrink-0 font-black tabular-nums">{game.teamScore}–{game.opponentScore}{game.scoring === 'SETS' && <span className="ml-1 text-[10px] font-bold uppercase text-mute">sets</span>}</span>
        </span>
        <span className="block text-xs text-mute">{SPORT_CONFIG[game.sport].label}{game.playedAt && ` · ${formatDate(game.playedAt)}`}</span>
        {game.stats.length > 0 && (
          <span className="mt-1.5 flex flex-wrap gap-1.5">
            {game.stats.map((stat) => <span key={stat.short} className="rounded-full bg-chalk px-2 py-0.5 text-xs ring-1 ring-line"><strong className="tabular-nums">{stat.value}</strong> <span className="text-mute">{stat.label.toLowerCase()}</span></span>)}
          </span>
        )}
      </span>
    </>
  );
  return (
    <li>
      {game.hasMatchCentre
        ? <Link href={`/matches/${game.eventId}`} className="flex gap-3 rounded-2xl border border-line p-3 transition-colors hover:border-pitch/40 hover:bg-chalk">{content}</Link>
        : <div className="flex gap-3 rounded-2xl border border-line p-3">{content}</div>}
    </li>
  );
}

function ClubCard({ club }: { club: HubClub }) {
  const pending = club.status === 'PENDING';
  return (
    <li className={cn('rounded-2xl border p-3', pending ? 'border-dashed border-line' : 'border-line')}>
      <div className="flex items-center gap-3">
        <Avatar name={club.name} size="sm" />
        <div className="min-w-0 flex-1">
          <Link href={`/orgs/${club.slug}`} className="flex items-center gap-1 font-bold hover:underline"><span className="truncate">{club.name}</span>{club.verified && <VerifiedBadge compact />}</Link>
          <p className="text-xs text-mute">{club.type === 'ACADEMY' ? 'Academy' : 'Club'}{club.district && ` · ${club.district}`}</p>
        </div>
        <span className={cn('shrink-0 rounded-full px-2 py-0.5 text-[11px] font-bold', pending ? 'bg-sun-soft text-ink' : 'bg-pitch-soft text-pitch-dark')}>{pending ? 'Pending' : 'Member'}</span>
      </div>
      {pending ? (
        <p className="mt-2 flex items-start gap-1.5 text-xs text-mute">
          <Hourglass className="mt-0.5 size-3.5 shrink-0" aria-hidden="true" />
          {club.awaiting === 'FAMILY'
            ? <span>The club invited them. <Link href="/dashboard" className="font-semibold text-pitch-dark underline">Respond on your dashboard</Link>.</span>
            : <span>Waiting for the club to accept your request{club.since && `, sent ${timeAgo(club.since)}`}.</span>}
        </p>
      ) : (
        <dl className="mt-3 space-y-1.5 text-sm">
          {club.since && <Detail icon={UserRound} label="Member since">{formatDate(club.since)}</Detail>}
          {club.schedule && <Detail icon={Clock} label="Training">{club.schedule}</Detail>}
          {club.facilities && <Detail icon={Dumbbell} label="Facilities">{club.facilities}</Detail>}
          {club.contactEmail && <Detail icon={Mail} label="Contact"><a href={`mailto:${club.contactEmail}`} className="break-all font-semibold text-pitch-dark hover:underline">{club.contactEmail}</a></Detail>}
        </dl>
      )}
    </li>
  );
}

function Detail({ icon: Icon, label, children }: { icon: typeof Clock; label: string; children: React.ReactNode }) {
  return (
    <div className="flex items-start gap-2">
      <dt className="flex shrink-0 items-center gap-1.5 text-mute"><Icon className="size-3.5" aria-hidden="true" /><span className="sr-only">{label}</span></dt>
      <dd className="min-w-0">{children}</dd>
    </div>
  );
}

function RankingRow({ ranking }: { ranking: HubRanking }) {
  const sport = SPORT_CONFIG[ranking.sport].label;
  const unit = ranking.fromGameBoards ? 'match' : 'entry';
  const remaining = Math.max(0, ranking.needed - ranking.played);
  return (
    <li className="rounded-2xl bg-chalk p-3">
      <div className="flex items-center justify-between gap-2">
        <p className="font-bold">{sport}</p>
        {ranking.rank ? <RankBadge rank={ranking.rank} /> : <span className="text-xs font-semibold text-mute">Not ranked yet</span>}
      </div>
      {ranking.rank ? (
        <p className="mt-1 text-xs text-mute">#{ranking.rank.rank} of {ranking.rank.total} in {categoryLabel(ranking.rank.ageGroup, ranking.rank.gender)} · {ranking.ratingLabel} {ranking.rank.rating.toFixed(2)}</p>
      ) : (
        <>
          <div className="mt-2 h-2 overflow-hidden rounded-full bg-line" role="progressbar" aria-label={`${sport} ranking progress`} aria-valuemin={0} aria-valuemax={ranking.needed} aria-valuenow={Math.min(ranking.played, ranking.needed)}>
            <div className="h-full rounded-full bg-pitch transition-all" style={{ width: `${Math.min(100, (ranking.played / ranking.needed) * 100)}%` }} />
          </div>
          <p className="mt-1.5 text-xs text-mute">
            {ranking.played} of {ranking.needed} {ranking.fromGameBoards ? 'finished matches' : ranking.sampleLabel} this season
            {remaining > 0 && ` · ${remaining} more ${remaining === 1 ? unit : `${unit === 'match' ? 'matches' : 'entries'}`} to be ranked`}
          </p>
        </>
      )}
    </li>
  );
}

function HubSkeleton() {
  return (
    <div className="space-y-6" role="status" aria-label="Loading">
      <div className="h-64 animate-pulse rounded-3xl bg-line/60" />
      <div className="grid gap-6 lg:grid-cols-[minmax(0,1.55fr)_minmax(0,1fr)]">
        <div className="h-96 animate-pulse rounded-2xl bg-line/60" />
        <div className="h-96 animate-pulse rounded-2xl bg-line/60" />
      </div>
    </div>
  );
}

const shortDate = (iso: string) => new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });

const resultWord = (game: HubGame) => `${{ WIN: 'Won', LOSS: 'Lost', DRAW: 'Drew' }[game.result]} ${game.teamScore}–${game.opponentScore}`;

function timeAgo(iso: string): string {
  const minutes = Math.round((Date.now() - new Date(iso).getTime()) / 60000);
  if (minutes < 1) return 'just now';
  if (minutes < 60) return `${minutes} min ago`;
  const hours = Math.round(minutes / 60);
  if (hours < 24) return `${hours} h ago`;
  const days = Math.round(hours / 24);
  return days < 7 ? `${days} day${days === 1 ? '' : 's'} ago` : formatDate(iso);
}
