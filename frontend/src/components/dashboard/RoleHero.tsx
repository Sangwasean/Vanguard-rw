'use client';

import { useEffect, useState } from 'react';
import { CalendarDays, MessageSquare, ShieldCheck, Ticket, Users } from 'lucide-react';
import type { AuthUser } from '@/lib/auth';
import { getMyAthleteProfiles } from '@/lib/api';
import { getMyEvents, getMyPasses, type ApiEvent, type EventPass } from '@/lib/api-events';
import { getContactRequests, type ContactRequestItem } from '@/lib/api-messaging';
import { getMyOrganizations, getOrganizationRoster, type RosterEntry } from '@/lib/api-orgs';
import { getAdminOverview, type AdminOverview } from '@/lib/api-admin';
import { getRegistrarAthletes } from '@/lib/api-registrars';
import { getCoachSquad } from '@/lib/api-coaches';
import type { Org } from '@/lib/orgs';
import type { AthleteProfile } from '@/lib/types';
import { apiRole, canViewTalent } from '@/lib/session';
import { SPORT_CONFIG } from '@/lib/sports';
import { formatDate, fullName } from '@/lib/utils';
import { HeroCard, HeroSkeleton } from './HeroCard';

/** Loads data for a hero card, keeping the last result and whether loading failed. */
function useLoad<T>(load: () => Promise<T>, deps: unknown[]): { data: T | null; failed: boolean } {
  const [state, setState] = useState<{ data: T | null; failed: boolean }>({ data: null, failed: false });
  useEffect(() => {
    let active = true;
    load()
      .then((data) => { if (active) setState({ data, failed: false }); })
      .catch(() => { if (active) setState({ data: null, failed: true }); });
    return () => { active = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);
  return state;
}

/** "Today", "Tomorrow" or "In 5 days" for an upcoming date. */
function untilLabel(iso: string): string {
  const days = Math.ceil((new Date(iso).getTime() - Date.now()) / 86_400_000);
  if (days <= 0) return 'Today';
  if (days === 1) return 'Tomorrow';
  return `In ${days} days`;
}

/** Picks the right "what next" card for the signed-in user's role. */
export function RoleHero({ apiUser, token }: { apiUser: AuthUser; token: string }) {
  const role = apiRole(apiUser);
  if (role === 'GUARDIAN') return <GuardianHero token={token} />;
  if (role === 'ATHLETE') return <GuardianHero token={token} self />;
  if (role === 'REGISTRAR') return <RegistrarHero token={token} />;
  if (role === 'SCOUT') return canViewTalent(apiUser) ? <ScoutHero token={token} /> : <ScoutVettingHero apiUser={apiUser} />;
  if (role === 'COACH') return <CoachHero token={token} />;
  if (role === 'ORG_ADMIN') return <ClubHero token={token} />;
  if (role === 'EVENT_ORGANIZER') return <OrganizerHero token={token} />;
  if (role === 'SUPER_ADMIN') return <AdminHero token={token} />;
  return (
    <HeroCard
      eyebrow="Get started"
      title="Finish setting up your account"
      subtitle="Tell us how you will use Vanguard so we can show you the right tools."
      primary={{ href: '/onboarding', label: 'Choose how you use Vanguard' }}
      ring={{ value: 50, caption: 'set up', label: 'Account set-up' }}
    />
  );
}

/* ---------- Parents and guardians ---------- */

/** How complete a published portfolio is, and the most useful next step. */
function profileStrength(athlete: AthleteProfile): { pct: number; missing: string[] } {
  const checks: [boolean, string][] = [
    [true, 'Publish the profile'],
    [Boolean(athlete.bio?.trim()), 'Add a short bio'],
    [athlete.sports.some((sport) => sport.position || sport.yearsPlaying), 'Ask your club’s registrar to add sport details'],
    [athlete.milestones.length > 0, 'Ask your club’s registrar to record a milestone'],
    [athlete.verified, 'Verify the athlete’s ID'],
  ];
  const done = checks.filter(([ok]) => ok).length;
  return { pct: Math.round((done / checks.length) * 100), missing: checks.filter(([ok]) => !ok).map(([, label]) => label) };
}

/** `self` phrases the card for an adult athlete managing their own profile. */
function GuardianHero({ token, self = false }: { token: string; self?: boolean }) {
  const { data, failed } = useLoad(
    () => Promise.all([getMyAthleteProfiles(token), getMyPasses(token)]),
    [token],
  );
  if (failed) return <HeroError />;
  if (!data) return <HeroSkeleton />;
  const [athletes, passes] = data;

  if (athletes.length === 0) {
    return (
      <HeroCard
        eyebrow="Get started"
        title={self ? 'Create your athlete profile' : 'Create your first athlete profile'}
        subtitle={self
          ? 'Add your basics in a few minutes. Your club’s registrar adds positions, statistics and milestones, and every scout must ask you before making contact.'
          : 'Build a private portfolio in a few minutes. You decide when it is published, and every scout must ask you before making contact.'}
        primary={{ href: '/dashboard?add=athlete', label: self ? 'Create my profile' : 'Create a profile' }}
        secondary={{ href: '/events', label: 'Browse tryouts' }}
        ring={{ value: 0, caption: 'profile strength', label: 'Profile strength' }}
      />
    );
  }

  const ranked = athletes
    .map((athlete) => ({ athlete, ...profileStrength(athlete) }))
    .sort((a, b) => a.pct - b.pct);
  const focus = ranked[0];
  const nextPass = upcomingPasses(passes)[0];
  const primarySport = focus.athlete.sports[0];

  return (
    <HeroCard
      eyebrow={focus.pct < 100 ? (self ? 'Strengthen your profile' : 'Strengthen a profile') : 'Profile ready'}
      badge={primarySport ? SPORT_CONFIG[primarySport.sport].label : undefined}
      title={fullName(focus.athlete)}
      subtitle={focus.missing.length ? `Next: ${focus.missing[0].toLowerCase()}. Complete profiles get noticed by more scouts.` : 'This portfolio is complete and visible to approved scouts and clubs.'}
      facts={[`Age ${focus.athlete.age}`, focus.athlete.district, focus.athlete.verified ? 'ID verified' : 'ID not verified', ...(self ? [] : [`${athletes.length} ${athletes.length === 1 ? 'athlete' : 'athletes'}`])]}
      upNext={nextPass ? { icon: Ticket, label: `Up next · ${nextPass.athleteName}`, title: nextPass.eventTitle, meta: untilLabel(nextPass.startsAt), href: '/me/passes' } : undefined}
      primary={{ href: `/athletes/${focus.athlete.slug}`, label: focus.athlete.verified ? 'View portfolio' : 'Verify ID' }}
      secondary={{ href: '/events', label: 'Find tryouts' }}
      ring={{ value: focus.pct, caption: 'profile strength', label: `Profile strength for ${focus.athlete.firstName}` }}
    />
  );
}

/* ---------- Registrars ---------- */

function RegistrarHero({ token }: { token: string }) {
  const { data, failed } = useLoad(() => getRegistrarAthletes(token), [token]);
  if (failed) return <HeroError />;
  if (!data) return <HeroSkeleton />;
  const awaiting = data.filter((athlete) => athlete.status === 'AWAITING_FAMILY');
  const published = data.filter((athlete) => athlete.status === 'PUBLISHED').length;
  const club = data.find((athlete) => athlete.managedHere)?.organization?.name;

  return (
    <HeroCard
      eyebrow="Registrar"
      badge={club}
      title={data.length ? 'Keep your athletes’ records up to date' : 'Register your first athlete'}
      subtitle="Enter checked details, milestones and match statistics. Statistics you record are what rank athletes for scouts."
      facts={[`${data.length} athletes`, `${awaiting.length} awaiting family`, `${published} published`]}
      upNext={awaiting[0] ? { icon: Users, label: 'Waiting for the family', title: `${awaiting[0].firstName} ${awaiting[0].lastName}`, href: `/registrar/athletes/${awaiting[0].slug}` } : undefined}
      primary={{ href: '/registrar/new', label: 'Register an athlete' }}
      secondary={{ href: '/registrar', label: 'All athletes' }}
      ring={{ value: data.length ? (published / data.length) * 100 : 0, caption: 'published', label: 'Share of your athletes whose families published the profile' }}
    />
  );
}

function upcomingPasses(passes: EventPass[]): EventPass[] {
  return passes
    .filter((pass) => !pass.eventCancelled && new Date(pass.endsAt).getTime() > Date.now())
    .sort((a, b) => a.startsAt.localeCompare(b.startsAt));
}

/* ---------- Scouts and coaches ---------- */

function ScoutVettingHero({ apiUser }: { apiUser: AuthUser }) {
  const status = apiUser.scout_status;
  const steps = status === 'pending' ? 66 : 33;
  return (
    <HeroCard
      eyebrow="Scout verification"
      title={status === 'pending' ? 'Your application is being reviewed' : status === 'rejected' ? 'Your application needs changes' : 'Get verified to search athletes'}
      subtitle={
        status === 'pending'
          ? 'A Vanguard admin is checking your club and credentials. We will notify you as soon as there is a decision.'
          : status === 'rejected'
            ? 'Read the reviewer’s note, update your details and send the application again.'
            : 'To protect young athletes, every scout and coach is checked by our team before they can view portfolios.'
      }
      primary={{ href: '/scout/apply', label: status === 'pending' ? 'View application' : status === 'rejected' ? 'Update application' : 'Apply now' }}
      secondary={{ href: '/events', label: 'Browse events' }}
      ring={{ value: steps, caption: status === 'pending' ? 'awaiting review' : 'verification', label: 'Verification progress', tone: status === 'rejected' ? 'sun' : 'pitch' }}
    />
  );
}

function ScoutHero({ token }: { token: string }) {
  const { data, failed } = useLoad(() => getContactRequests(token, 'sent'), [token]);
  if (failed) return <HeroError />;
  if (!data) return <HeroSkeleton />;
  return <TalentHero requests={data} />;
}

function TalentHero({ requests, eyebrow = 'Discover talent' }: { requests: ContactRequestItem[]; eyebrow?: string }) {
  const approved = requests.filter((r) => r.status === 'APPROVED');
  const pending = requests.filter((r) => r.status === 'PENDING').length;
  const decided = approved.length + requests.filter((r) => r.status === 'DENIED').length;
  const latestChat = approved.find((r) => r.conversationId);

  return (
    <HeroCard
      eyebrow={eyebrow}
      title="Find your next prospect"
      subtitle="Search verified athlete portfolios by sport, position, age and district. Families approve every contact request."
      facts={[`${requests.length} requests sent`, `${pending} awaiting reply`, `${approved.length} approved`]}
      upNext={latestChat ? { icon: MessageSquare, label: 'Continue conversation', title: `${latestChat.athlete.firstName} ${latestChat.athlete.lastName}`, href: '/inbox' } : undefined}
      primary={{ href: '/scout', label: 'Search athletes' }}
      secondary={{ href: '/requests', label: 'Sent requests' }}
      ring={{ value: decided ? (approved.length / decided) * 100 : 0, caption: 'requests approved', label: 'Share of answered requests that families approved' }}
    />
  );
}

/* ---------- Coaches ---------- */

function CoachHero({ token }: { token: string }) {
  const { data, failed } = useLoad(() => getCoachSquad(token), [token]);
  if (failed) return <HeroError />;
  if (!data) return <HeroSkeleton />;

  if (data.length === 0) {
    return (
      <HeroCard
        eyebrow="Coach"
        title="Ask your club to add you"
        subtitle="Your club or academy admin adds you to its staff on Vanguard, using the email you signed up with. Then you can follow your athletes, see their rankings and keep notes."
        primary={{ href: '/orgs', label: 'Find your club' }}
        secondary={{ href: '/events', label: 'Browse events' }}
        ring={{ value: 50, caption: 'set up', label: 'Coach account set-up' }}
      />
    );
  }

  const athletes = data.flatMap((squad) => squad.athletes);
  const ranked = athletes.filter((athlete) => athlete.bestRank).length;
  const withoutNotes = athletes.filter((athlete) => athlete.coachNoteCount === 0);
  const next = withoutNotes[0];

  return (
    <HeroCard
      eyebrow="Coach"
      badge={data.length === 1 ? data[0].organization.name : `${data.length} clubs`}
      title={athletes.length ? 'Follow your squad' : 'Your squad is empty for now'}
      subtitle={athletes.length
        ? 'See each athlete’s statistics and national rank, and keep notes on what they are working on. Families read every note.'
        : 'Athletes appear here once your club’s registrar adds them and their families confirm.'}
      facts={[`${athletes.length} athletes`, `${ranked} ranked`, `${athletes.length - withoutNotes.length} with notes`]}
      upNext={next ? { icon: Users, label: 'No notes yet', title: `${next.firstName} ${next.lastName}`, href: `/athletes/${next.slug}#coach-notes` } : undefined}
      primary={{ href: '/coach', label: 'My squad' }}
      secondary={{ href: '/rankings', label: 'Rankings' }}
      ring={{ value: athletes.length ? ((athletes.length - withoutNotes.length) / athletes.length) * 100 : 0, caption: 'with notes', label: 'Share of your athletes with at least one coach note' }}
    />
  );
}

/* ---------- Clubs and academies ---------- */

function ClubHero({ token }: { token: string }) {
  const { data, failed } = useLoad(async () => {
    const orgs = await getMyOrganizations(token);
    const org: Org | undefined = orgs[0];
    const roster: RosterEntry[] = org ? await getOrganizationRoster(token, org.slug) : [];
    return { org, roster };
  }, [token]);
  if (failed) return <HeroError />;
  if (!data) return <HeroSkeleton />;
  const { org, roster } = data;

  if (!org) {
    return (
      <HeroCard
        eyebrow="Your club"
        title="No club is linked to your account yet"
        subtitle="A Vanguard admin links clubs to their administrators. Contact us with your club’s details to get set up."
        primary={{ href: '/contact', label: 'Contact Vanguard' }}
        secondary={{ href: '/orgs', label: 'Browse clubs' }}
      />
    );
  }

  const confirmed = roster.filter((entry) => entry.status === 'CONFIRMED').length;
  const waiting = roster.filter((entry) => entry.status === 'PENDING').length;
  const total = confirmed + waiting;

  return (
    <HeroCard
      eyebrow="Your club"
      badge={org.verified ? 'Verified' : undefined}
      title={org.name}
      subtitle={waiting ? `${waiting} roster ${waiting === 1 ? 'invite or request is' : 'invites or requests are'} waiting for an answer.` : 'Grow your roster by inviting athletes or accepting join requests from families.'}
      facts={[`${confirmed} on roster`, `${org.followers} followers`, org.district]}
      upNext={{ icon: Users, label: 'Manage', title: 'Roster and announcements', href: '#club-admin' }}
      primary={{ href: `/orgs/${org.slug}`, label: 'View club page' }}
      secondary={{ href: '/events/new', label: 'Host an event' }}
      ring={{ value: total ? (confirmed / total) * 100 : 0, caption: 'roster confirmed', label: 'Share of roster invites confirmed by families' }}
    />
  );
}

/* ---------- Event organisers ---------- */

function OrganizerHero({ token }: { token: string }) {
  const { data, failed } = useLoad(() => getMyEvents(token), [token]);
  const [now] = useState(() => Date.now());
  if (failed) return <HeroError />;
  if (!data) return <HeroSkeleton />;
  const upcoming = data
    .filter((event: ApiEvent) => !event.cancelled && new Date(event.endsAt).getTime() > now)
    .sort((a, b) => a.startsAt.localeCompare(b.startsAt));
  const next = upcoming[0];

  if (!next) {
    return (
      <HeroCard
        eyebrow="Events"
        title="Plan your next event"
        subtitle="Create a tryout, camp, tournament or workshop. Families register their athletes and get a QR pass for the gate."
        primary={{ href: '/events/new', label: 'Create event' }}
        ring={{ value: 0, caption: 'no upcoming events', label: 'Upcoming events' }}
      />
    );
  }

  return (
    <HeroCard
      eyebrow="Next event"
      badge={formatDate(next.startsAt)}
      title={next.title}
      subtitle={`${next.venue}, ${next.district}. Ages ${next.minAge} to ${next.maxAge}.`}
      facts={[`${next.registered} of ${next.capacity} registered`, `${upcoming.length} upcoming ${upcoming.length === 1 ? 'event' : 'events'}`]}
      upNext={{ icon: CalendarDays, label: 'Starts', title: formatDate(next.startsAt, true), meta: untilLabel(next.startsAt), href: `/events/${next.id}` }}
      primary={{ href: `/events/${next.id}/checkin`, label: 'Open check-in' }}
      secondary={{ href: `/events/${next.id}/edit`, label: 'Edit event' }}
      ring={{ value: next.capacity ? (next.registered / next.capacity) * 100 : 0, caption: 'spots filled', label: `Spots filled for ${next.title}`, tone: next.registered >= next.capacity ? 'sun' : 'pitch' }}
    />
  );
}

/* ---------- Platform admins ---------- */

function AdminHero({ token }: { token: string }) {
  const { data, failed } = useLoad<AdminOverview>(() => getAdminOverview(token), [token]);
  if (failed) return <HeroError />;
  if (!data) return <HeroSkeleton />;
  const { counts } = data;
  const waiting = counts.pendingScoutApplications + counts.pendingVerifications;
  const nextHref = counts.pendingScoutApplications ? '/admin/scouts' : '/admin/verifications';

  return (
    <HeroCard
      eyebrow="Review queue"
      title={waiting ? `${waiting} ${waiting === 1 ? 'item needs' : 'items need'} your review` : 'You are all caught up'}
      subtitle="Approving scouts and checking athlete IDs keeps young athletes safe. Oldest submissions are shown first."
      facts={[`${counts.pendingScoutApplications} scout applications`, `${counts.pendingVerifications} ID checks`, `${counts.users} users`]}
      upNext={data.pendingScoutApplications[0] ? { icon: ShieldCheck, label: 'Oldest scout application', title: data.pendingScoutApplications[0].name, meta: data.pendingScoutApplications[0].organisation, href: '/admin/scouts' } : undefined}
      primary={{ href: waiting ? nextHref : '/admin/organizations', label: waiting ? 'Start reviewing' : 'Manage organisations' }}
      secondary={{ href: '/admin/organizations', label: 'Organisations' }}
      ring={{ value: counts.publishedAthletes ? (counts.verifiedAthletes / counts.publishedAthletes) * 100 : 0, caption: 'athletes ID-verified', label: 'Share of published athletes with a verified ID' }}
    />
  );
}

function HeroError() {
  return (
    <div className="card p-6" role="alert">
      <p className="font-semibold">We could not load your overview.</p>
      <p className="mt-1 text-sm text-mute">Check your connection and refresh the page.</p>
    </div>
  );
}
