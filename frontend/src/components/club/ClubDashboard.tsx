'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import {
  Activity, CalendarDays, CalendarPlus, Check, ExternalLink, Heart, Inbox, Loader2, Megaphone, Search, Settings2, Swords, Trophy, UserCheck,
  UserPlus, UsersRound, UserX, X, type LucideIcon,
} from 'lucide-react';
import { decideJoinRequest, getOrganizationOverview, type ClubActivityKind, type ClubOverview, type RosterEntry } from '@/lib/api-orgs';
import { categoryLabel } from '@/lib/api-rankings';
import { SPORT_CONFIG } from '@/lib/sports';
import { buttonClass } from '@/lib/ui';
import { cn, fullName } from '@/lib/utils';
import { Avatar } from '@/components/ui/Avatar';
import { VerifiedBadge } from '@/components/ui/VerifiedBadge';
import { CardLink, Empty, Section } from '@/components/dashboard/parts';
import { HeroSkeleton } from '@/components/dashboard/HeroCard';
import { QuickActionsCard } from '@/components/dashboard/QuickActionsCard';
import { ClubScope, ClubSwitcher, relativeTime, type ClubContext } from './ClubScope';

const ACTIVITY_ICON: Record<ClubActivityKind, { icon: LucideIcon; tint: string }> = {
  JOINED: { icon: UserCheck, tint: 'bg-pitch-soft text-pitch-dark' },
  REQUESTED: { icon: Inbox, tint: 'bg-sun-soft text-[#8a6500]' },
  INVITED: { icon: UserPlus, tint: 'bg-lake/10 text-lake' },
  DECLINED: { icon: UserX, tint: 'bg-red-50 text-danger' },
  RESULT: { icon: Swords, tint: 'bg-ink/5 text-ink' },
  ANNOUNCEMENT: { icon: Megaphone, tint: 'bg-pitch-soft text-pitch-dark' },
};

/** The club admin's dashboard: the club at a glance, requests to answer, top athletes, fixtures and recent activity. */
export function ClubDashboard({ aside }: { aside?: React.ReactNode }) {
  return <ClubScope loading={<HeroSkeleton />}>{(club) => <Overview key={club.org.slug} club={club} aside={aside} />}</ClubScope>;
}

function Overview({ club, aside }: { club: ClubContext; aside?: React.ReactNode }) {
  const { token, org } = club;
  const [data, setData] = useState<ClubOverview | null>(null);
  const [failed, setFailed] = useState(false);
  const [reload, setReload] = useState(0);

  useEffect(() => {
    let active = true;
    getOrganizationOverview(token, org.slug)
      .then((overview) => { if (active) { setData(overview); setFailed(false); } })
      .catch(() => { if (active) setFailed(true); });
    return () => { active = false; };
  }, [token, org.slug, reload]);

  if (failed && !data) {
    return (
      <div className="card p-6 text-center" role="alert">
        <p className="font-semibold">Your club overview could not be loaded.</p>
        <button type="button" onClick={() => setReload((count) => count + 1)} className={buttonClass('primary', 'md', 'mt-4')}>Try again</button>
      </div>
    );
  }
  if (!data) return <HeroSkeleton />;

  const { counts, organization } = data;
  const quickActions = [
    ...(organization.keepsRoster ? [{ href: '/club/athletes?invite=1', label: 'Invite an athlete', icon: UserPlus }] : []),
    { href: '/club/manage?tab=announcements', label: 'Post an announcement', icon: Megaphone },
    { href: '/events/new', label: 'Host an event', icon: CalendarPlus },
    organization.verified ? { href: '/scout', label: 'Discover athletes', icon: Search } : { href: '/club/manage', label: 'Club details', icon: Settings2 },
  ];

  return (
    <div className="space-y-6">
      <ClubHero club={club} data={data} />

      {counts.requests > 0 && (
        <RequestsStrip token={token} orgSlug={org.slug} requests={data.requests} total={counts.requests} onChanged={() => setReload((count) => count + 1)} />
      )}

      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
        <div className="min-w-0 space-y-6">
          <TopAthletes data={data} />
          <RecentActivity data={data} />
        </div>
        <div className="min-w-0 space-y-6">
          <ComingUp data={data} />
          {data.results.length > 0 && <RecentResults data={data} />}
          <QuickActionsCard actions={quickActions} />
          {aside}
        </div>
      </div>
    </div>
  );
}

function ClubHero({ club, data }: { club: ClubContext; data: ClubOverview }) {
  const { organization, counts } = data;
  const stats: { label: string; value: number; href: string; icon: LucideIcon; alert?: boolean }[] = [
    { label: 'Athletes', value: counts.athletes, href: '/club/athletes?tab=roster', icon: UsersRound },
    { label: 'Join requests', value: counts.requests, href: '/club/athletes?tab=requests', icon: Inbox, alert: counts.requests > 0 },
    { label: 'Coming up', value: counts.upcoming, href: '/club/manage?tab=events', icon: CalendarDays },
    { label: 'Followers', value: counts.followers, href: `/orgs/${organization.slug}`, icon: Heart },
  ];

  return (
    <section aria-labelledby="club-hero-title" className="card relative overflow-hidden">
      <div className="absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-pitch via-pitch to-sun" aria-hidden="true" />
      <div className="pointer-events-none absolute -right-24 -top-24 size-72 rounded-full bg-gradient-to-br from-sun-soft via-pitch-soft/60 to-transparent opacity-70 blur-2xl" aria-hidden="true" />
      <div className="relative grid gap-6 p-6 sm:p-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,25rem)] lg:items-center">
        <div className="min-w-0">
          <div className="flex items-center gap-4">
            <Avatar name={organization.name} size="lg" tint="bg-gradient-to-br from-pitch to-pitch-dark text-white" className="rounded-2xl" />
            <div className="min-w-0">
              <p className="eyebrow text-pitch">{organization.type === 'ACADEMY' ? 'Your academy' : organization.type === 'FEDERATION' ? 'Your federation' : 'Your club'}</p>
              <h2 id="club-hero-title" className="truncate text-2xl font-extrabold leading-tight sm:text-3xl">{organization.name}</h2>
              <div className="mt-1 flex flex-wrap items-center gap-2 text-sm text-mute">
                {organization.district && <span>{organization.district}</span>}
                {organization.verified ? <VerifiedBadge organisation /> : <span className="rounded-full bg-chalk px-2 py-0.5 text-xs font-semibold ring-1 ring-line">Awaiting verification</span>}
              </div>
            </div>
          </div>
          {!organization.verified && (
            <p className="mt-4 max-w-xl text-sm text-mute">Vanguard is checking your club. Athlete search opens once it is verified; everything else already works.</p>
          )}
          <div className="mt-6 flex flex-wrap gap-3">
            {organization.keepsRoster && <Link href="/club/athletes" className={buttonClass('primary', 'md')}><UsersRound className="size-4" aria-hidden="true" />Athletes &amp; roster</Link>}
            <Link href={`/orgs/${organization.slug}`} className={buttonClass('outline', 'md')}>Public page<ExternalLink className="size-4" aria-hidden="true" /></Link>
            <ClubSwitcher club={club} />
          </div>
        </div>
        <ul className="grid grid-cols-2 gap-3">
          {stats.map(({ label, value, href, icon: Icon, alert }) => (
            <li key={label}>
              <Link href={href} className={cn('flex h-full flex-col gap-2 rounded-2xl border p-4 transition-colors',
                alert ? 'border-sun bg-sun-soft/70 hover:bg-sun-soft' : 'border-line/80 bg-white/80 hover:border-pitch/40 hover:bg-white')}>
                <span className="flex items-center justify-between">
                  <Icon className={cn('size-5', alert ? 'text-[#8a6500]' : 'text-pitch')} aria-hidden="true" />
                  {alert && <span className="size-2 animate-pulse rounded-full bg-sun" aria-hidden="true" />}
                </span>
                <span className="font-display text-3xl font-extrabold leading-none tabular-nums">{value}</span>
                <span className="text-sm text-mute">{label}</span>
              </Link>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

/** Join requests waiting for an answer, with accept and decline right here for the newest few. */
function RequestsStrip({ token, orgSlug, requests, total, onChanged }: {
  token: string; orgSlug: string; requests: RosterEntry[]; total: number; onChanged: () => void;
}) {
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState('');
  const shown = requests.slice(0, 3);

  async function decide(entry: RosterEntry, decision: 'accept' | 'decline') {
    if (busyId) return;
    setBusyId(entry.id);
    setError('');
    try {
      await decideJoinRequest(token, orgSlug, entry.id, decision);
      onChanged();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'That did not work. Try again.');
    } finally {
      setBusyId(null);
    }
  }

  return (
    <section aria-labelledby="club-requests" className="overflow-hidden rounded-2xl border border-sun bg-sun-soft/50">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-sun/50 px-5 py-3">
        <h2 id="club-requests" className="flex items-center gap-2 font-bold">
          <Inbox className="size-5 text-[#8a6500]" aria-hidden="true" />
          {total === 1 ? '1 family is waiting for an answer' : `${total} families are waiting for an answer`}
        </h2>
        <CardLink href="/club/athletes?tab=requests">{total > shown.length ? `Review all ${total}` : 'Open requests'}</CardLink>
      </div>
      <ul className="divide-y divide-sun/30">
        {shown.map((entry) => (
          <li key={entry.id} className="flex flex-col gap-3 bg-white/60 px-5 py-3 sm:flex-row sm:items-center">
            <div className="flex min-w-0 flex-1 items-center gap-3">
              <Avatar name={fullName(entry.athlete)} size="sm" />
              <div className="min-w-0">
                <Link href={`/athletes/${entry.athlete.slug}`} className="font-semibold hover:underline">{fullName(entry.athlete)}</Link>
                <p className="text-xs text-mute">
                  Age {entry.athlete.age}{entry.athlete.sports.length > 0 && ` · ${entry.athlete.sports.map((sport) => SPORT_CONFIG[sport].label).join(', ')}`} · asked {relativeTime(entry.invitedAt)}
                </p>
              </div>
            </div>
            <div className="flex gap-2">
              <button type="button" disabled={busyId !== null} onClick={() => void decide(entry, 'accept')} className={buttonClass('primary', 'sm')}>
                {busyId === entry.id ? <Loader2 className="size-4 animate-spin" aria-hidden="true" /> : <Check className="size-4" aria-hidden="true" />}Accept
              </button>
              <Link href="/club/athletes?tab=requests" className={buttonClass('outline', 'sm')} aria-label={`Review ${fullName(entry.athlete)}'s request`}>
                <X className="size-4" aria-hidden="true" />Decline…
              </Link>
            </div>
          </li>
        ))}
      </ul>
      {error && <p role="alert" className="border-t border-sun/40 px-5 py-2 text-sm text-danger">{error}</p>}
    </section>
  );
}

function TopAthletes({ data }: { data: ClubOverview }) {
  return (
    <Section id="club-top-athletes" icon={Trophy} title="Top athletes" description="Your best national ranks this season."
      action={data.organization.keepsRoster ? <CardLink href="/club/athletes?tab=roster">Full roster</CardLink> : undefined}>
      {data.topAthletes.length === 0 ? (
        <Empty>
          No one on your roster is ranked yet. Team-sport players are ranked after 3 finished matches in a season; tennis and swimming
          rank from the statistics your registrars record.
        </Empty>
      ) : (
        <ol className="space-y-2">
          {data.topAthletes.map(({ athlete, rank }, index) => (
            <li key={athlete.id}>
              <Link href={`/athletes/${athlete.slug}`} className="group flex items-center gap-3 rounded-xl border border-line/70 p-3 transition-colors hover:border-pitch/40 hover:bg-pitch-soft/40">
                <span className={cn('grid size-8 shrink-0 place-items-center rounded-full text-sm font-extrabold tabular-nums',
                  index === 0 ? 'bg-sun text-ink' : index < 3 ? 'bg-pitch-soft text-pitch-dark' : 'bg-chalk text-mute')}>
                  {index + 1}
                </span>
                <Avatar name={fullName(athlete)} size="sm" />
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-semibold group-hover:underline">{fullName(athlete)}</span>
                  <span className="block truncate text-xs text-mute">{SPORT_CONFIG[rank.sport].label} · {categoryLabel(rank.ageGroup, rank.gender)}</span>
                </span>
                <span className="shrink-0 text-right">
                  <span className="block font-display text-xl font-extrabold leading-none tabular-nums">#{rank.rank}</span>
                  <span className="block text-[11px] text-mute">of {rank.total} in Rwanda</span>
                </span>
              </Link>
            </li>
          ))}
        </ol>
      )}
    </Section>
  );
}

function RecentActivity({ data }: { data: ClubOverview }) {
  return (
    <Section id="club-activity" icon={Activity} title="Recent activity">
      {data.activity.length === 0 ? (
        <Empty>Roster changes, results and announcements will show up here.</Empty>
      ) : (
        <ol className="relative space-y-4 before:absolute before:bottom-2 before:left-[17px] before:top-2 before:w-px before:bg-line">
          {data.activity.map((item, index) => {
            const { icon: Icon, tint } = ACTIVITY_ICON[item.kind];
            return (
              <li key={`${item.kind}-${item.at}-${index}`} className="relative flex items-start gap-3">
                <span className={cn('relative grid size-9 shrink-0 place-items-center rounded-full ring-4 ring-white', tint)}><Icon className="size-4" aria-hidden="true" /></span>
                <div className="min-w-0 pt-1.5">
                  <p className="text-sm">{item.href ? <Link href={item.href} className="font-medium hover:underline">{item.text}</Link> : <span className="font-medium">{item.text}</span>}</p>
                  <p className="text-xs text-mute"><time dateTime={item.at}>{relativeTime(item.at)}</time></p>
                </div>
              </li>
            );
          })}
        </ol>
      )}
    </Section>
  );
}

function ComingUp({ data }: { data: ClubOverview }) {
  return (
    <Section id="club-upcoming" icon={CalendarDays} title="Coming up" action={<CardLink href="/club/manage?tab=events">All events</CardLink>}>
      {data.upcoming.length === 0 ? (
        <Empty>Nothing scheduled. <Link href="/events/new" className="font-semibold text-pitch-dark hover:underline">Host an event</Link> or ask your registrar to set up a match.</Empty>
      ) : (
        <ul className="space-y-2">
          {data.upcoming.map((fixture) => {
            const date = new Date(fixture.startsAt);
            return (
              <li key={fixture.id}>
                <Link href={fixture.type === 'MATCH' ? `/matches/${fixture.id}` : `/events/${fixture.id}`} className="flex items-center gap-3 rounded-xl border border-line/70 p-3 hover:border-pitch/40 hover:bg-pitch-soft/40">
                  {fixture.live ? (
                    <span className="grid w-12 shrink-0 place-items-center rounded-xl bg-danger py-1.5 text-center text-white">
                      <span className="size-2 animate-pulse rounded-full bg-white" aria-hidden="true" />
                      <span className="mt-1 text-[11px] font-extrabold uppercase tracking-wider">Live</span>
                    </span>
                  ) : (
                    <span className="grid w-12 shrink-0 place-items-center rounded-xl bg-chalk py-1.5 text-center ring-1 ring-line">
                      <span className="text-[10px] font-bold uppercase tracking-wider text-pitch">{date.toLocaleDateString('en-GB', { month: 'short' })}</span>
                      <span className="font-display text-xl font-extrabold leading-none">{date.getDate()}</span>
                    </span>
                  )}
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-semibold">{fixture.opponent ? `vs ${fixture.opponent}` : fixture.title}</span>
                    <span className="block truncate text-xs text-mute">
                      {SPORT_CONFIG[fixture.sport]?.label ?? fixture.sport}
                      {fixture.home !== null && ` · ${fixture.home ? 'Home' : 'Away'}`}
                      {' · '}{fixture.live ? 'In progress' : <>{date.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })} · {relativeTime(fixture.startsAt)}</>}
                    </span>
                  </span>
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </Section>
  );
}

function RecentResults({ data }: { data: ClubOverview }) {
  const tone = { WIN: 'bg-pitch text-white', LOSS: 'bg-danger text-white', DRAW: 'bg-line text-ink' } as const;
  return (
    <Section id="club-results" icon={Swords} title="Recent results" action={<CardLink href="/matches?tab=results">Matches</CardLink>}>
      <ul className="space-y-2">
        {data.results.map((result) => (
          <li key={result.id}>
            <Link href={`/matches/${result.id}`} className="flex items-center gap-3 rounded-xl border border-line/70 p-3 hover:border-pitch/40 hover:bg-pitch-soft/40">
              <span className={cn('grid size-8 shrink-0 place-items-center rounded-lg text-xs font-extrabold', tone[result.outcome])} aria-label={result.outcome.toLowerCase()}>
                {result.outcome[0]}
              </span>
              <span className="min-w-0 flex-1">
                <span className="block truncate text-sm font-semibold">vs {result.opponent ?? 'Unknown'}</span>
                <span className="block text-xs text-mute">{SPORT_CONFIG[result.sport]?.label} · {relativeTime(result.finalizedAt)}</span>
              </span>
              <span className="shrink-0 font-display text-lg font-extrabold tabular-nums">{result.score.ours}–{result.score.theirs}</span>
            </Link>
          </li>
        ))}
      </ul>
    </Section>
  );
}
