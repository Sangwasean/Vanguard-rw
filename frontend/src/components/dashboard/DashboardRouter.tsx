'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { AlertCircle, ClipboardList, Gamepad2, UsersRound } from 'lucide-react';
import { apiRole, canViewTalent, ROLE_LABEL, signInAgainPath, useSession } from '@/lib/session';
import { navigationFor } from '@/components/layout/navigation';
import { AddAthleteModal } from '@/components/wizard/ProfileWizard';
import { MyAthletesPanel } from './MyAthletesPanel';
import { ContactRequestsPanel } from './ContactRequestsPanel';
import { OrgAdminPanel } from './OrgAdminPanel';
import { AdminPanel } from './AdminPanel';
import { RosterInvitesPanel } from './RosterInvitesPanel';
import { UpcomingPassesPanel } from './UpcomingPassesPanel';
import { ScoutOverviewPanel } from './ScoutOverviewPanel';
import { OrganizerPanel } from './OrganizerPanel';
import { MessagesCard } from './MessagesCard';
import { QuickActionsCard } from './QuickActionsCard';
import { RoleHero } from './RoleHero';
import { CardLink, CardSkeleton, Section } from './parts';
import { RegistrarAthleteList } from '@/components/registrar/RegistrarAthleteList';
import { RegistrarGamesList } from '@/components/registrar/RegistrarGamesList';
import { AthleteClaimsPanel } from '@/components/registrar/AthleteClaimsPanel';
import { CoachSquadList } from '@/components/coach/CoachSquadList';
import { HeroSkeleton } from './HeroCard';

/** Time-of-day greeting in Kigali, with the Kinyarwanda welcome. */
function greeting(): string {
  const hour = Number(new Intl.DateTimeFormat('en-GB', { hour: 'numeric', hour12: false, timeZone: 'Africa/Kigali' }).format(new Date()));
  if (hour < 12) return 'Good morning';
  if (hour < 18) return 'Good afternoon';
  return 'Good evening';
}

/**
 * The signed-in dashboard: a welcome line, a "what next" card for the user's role, then their working cards in a
 * two-column grid (wide main column, narrower side column). Signed-out visitors are sent to sign in.
 */
export function DashboardRouter() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { user, apiUser, accessToken, ready, expired } = useSession();
  const [refreshKey, setRefreshKey] = useState(0);
  const [publishedInModal, setPublishedInModal] = useState(false);
  const addingAthlete = searchParams.get('add') === 'athlete';

  /** Closing the "Add an athlete" modal drops ?add=athlete; a newly published profile refreshes the cards below. */
  const closeAddAthlete = useCallback(() => {
    router.replace('/dashboard', { scroll: false });
    if (publishedInModal) {
      setRefreshKey((key) => key + 1);
      setPublishedInModal(false);
    }
  }, [router, publishedInModal]);

  useEffect(() => {
    if (ready && !apiUser) router.replace(expired ? signInAgainPath() : '/login');
  }, [ready, apiUser, expired, router]);

  if (!ready || !apiUser || !user || !accessToken) {
    return (
      <div className="space-y-6">
        <div className="h-10 w-72 animate-pulse rounded-lg bg-line/70" />
        <HeroSkeleton />
        <div className="grid gap-6 lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
          <CardSkeleton className="h-64" />
          <CardSkeleton className="h-64" />
        </div>
      </div>
    );
  }

  const role = apiRole(apiUser);
  const talent = canViewTalent(apiUser);
  const today = new Intl.DateTimeFormat('en-GB', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'Africa/Kigali' }).format(new Date());
  const quickActions = navigationFor(apiUser)
    .slice(1)
    .flatMap((group) => group.items)
    .slice(0, 6);

  const main: React.ReactNode[] = [];
  const side: React.ReactNode[] = [];

  if (role === 'GUARDIAN' || role === 'ATHLETE') {
    main.push(
      <MyAthletesPanel key="athletes" token={accessToken} single={role === 'ATHLETE'} />,
      <ContactRequestsPanel key="requests" token={accessToken} />,
    );
    side.push(<UpcomingPassesPanel key="passes" token={accessToken} />, <RosterInvitesPanel key="roster" token={accessToken} />, <MessagesCard key="messages" token={accessToken} />);
  }
  if (role === 'SCOUT' && talent) {
    main.push(<ScoutOverviewPanel key="scout" token={accessToken} apiUser={apiUser} />);
    side.push(<MessagesCard key="messages" token={accessToken} />);
  }
  if (role === 'COACH') {
    main.push(
      <Section key="squad" id="coach-squad" icon={UsersRound} title="Your squad" description="Athletes at the clubs you coach for." action={<CardLink href="/coach">All athletes</CardLink>}>
        <CoachSquadList token={accessToken} limit={5} />
      </Section>,
    );
    if (talent) side.push(<MessagesCard key="messages" token={accessToken} />);
  }
  if (role === 'ORG_ADMIN') {
    main.push(
      <div key="club" id="club-admin" className="scroll-mt-24"><OrgAdminPanel token={accessToken} /></div>,
      <OrganizerPanel key="events" token={accessToken} />,
    );
    side.push(<ScoutOverviewPanel key="scout" token={accessToken} apiUser={apiUser} />, <MessagesCard key="messages" token={accessToken} />);
  }
  if (role === 'REGISTRAR') {
    main.push(
      <Section key="registrar-games" id="registrar-games" icon={Gamepad2} title="Your recorded games" description="Completed matches you created or were assigned to. Open a preview to review the score and player stats.">
        <RegistrarGamesList token={accessToken} />
      </Section>,
      <Section key="registrar" id="registrar-athletes" icon={ClipboardList} title="Your athletes" description="Athletes you entered and athletes on your club’s confirmed roster." action={<CardLink href="/registrar">All athletes</CardLink>}>
        <RegistrarAthleteList token={accessToken} limit={6} />
      </Section>,
    );
  }
  if (role === 'EVENT_ORGANIZER') {
    main.push(<OrganizerPanel key="events" token={accessToken} />);
  }
  if (role === 'SUPER_ADMIN') {
    main.push(<AdminPanel key="admin" token={accessToken} />);
  }
  side.push(<QuickActionsCard key="quick" actions={quickActions} />);

  return (
    <div className="space-y-6">
      <header className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-sm font-medium text-mute">{today}</p>
          <h1 className="mt-1 text-3xl font-extrabold tracking-tight sm:text-4xl">
            {greeting()}, {user.name.split(' ')[0]}
          </h1>
          <p className="mt-1 text-[15px] text-mute">
            Muraho! {role ? `You are signed in as ${ROLE_LABEL[role].toLowerCase()}.` : 'Welcome to Vanguard.'}
          </p>
        </div>
      </header>

      {!apiUser.is_onboarded && (
        <div className="flex flex-col gap-3 rounded-2xl border border-sun bg-sun-soft/70 p-4 sm:flex-row sm:items-center sm:justify-between">
          <p className="flex items-start gap-2 text-sm font-medium">
            <AlertCircle className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
            Finish setting up your account so we can show you the right tools.
          </p>
          <Link href="/onboarding" className="inline-flex min-h-11 items-center rounded-xl bg-ink px-4 text-sm font-semibold text-white hover:bg-ink/90">Finish setup</Link>
        </div>
      )}

      <div key={refreshKey} className="space-y-6">
      <RoleHero apiUser={apiUser} token={accessToken} />

      {(role === null || role === 'GUARDIAN' || role === 'ATHLETE') && <AthleteClaimsPanel token={accessToken} />}

      <div className={main.length ? 'grid items-start gap-6 lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]' : 'grid gap-6'}>
        {main.length > 0 && <div className="min-w-0 space-y-6">{main}</div>}
        <div className="min-w-0 space-y-6">{side}</div>
      </div>
      </div>

      {addingAthlete && (role === 'GUARDIAN' || role === 'ATHLETE') && (
        <AddAthleteModal onClose={closeAddAthlete} onPublished={() => setPublishedInModal(true)} />
      )}
    </div>
  );
}
