'use client';

import type { DashboardData } from '@/lib/dashboard-data';
import Link from 'next/link';
import { ArrowRight, CalendarDays, Search, Settings, UserRound } from 'lucide-react';
import { ROLE_LABEL, useSession } from '@/lib/session';
import { VanguardMark } from '@/components/layout/VanguardMark';
import { Chip } from '@/components/ui/Chip';
import { GuardianDashboard } from './GuardianDashboard';
import { ScoutHome } from './ScoutHome';
import { OrgDashboard } from './OrgDashboard';
import { OrganizerDashboard } from './OrganizerDashboard';
import { AdminDashboard } from './AdminDashboard';

export function DashboardRouter({ data }: { data: DashboardData }) {
  const { user, apiUser, ready } = useSession();

  if (!ready) {
    return <div className="space-y-3" aria-busy="true"><div className="h-9 w-64 animate-pulse rounded bg-line" /><div className="h-24 animate-pulse rounded-xl bg-line" /></div>;
  }

  if (apiUser) {
    const links = [
      { href: '/athletes/new', label: 'Athlete profile', description: 'Create or edit your private draft', icon: UserRound },
      { href: '/scout', label: 'Discover athletes', description: 'Browse sample athlete profiles', icon: Search },
      { href: '/events', label: 'Events and tryouts', description: 'Browse sample events', icon: CalendarDays },
      { href: '/settings', label: 'Account settings', description: 'Manage your password and sessions', icon: Settings },
    ];

    return (
      <div>
        <VanguardMark />
        <h1 className="mt-8 text-4xl font-extrabold">Muraho, {user.name.split(' ')[0]}</h1>
        {!apiUser.is_onboarded && <Link className="mt-4 inline-flex min-h-11 items-center font-semibold text-pitch-dark underline" href="/onboarding">Finish setting up your account</Link>}
        <div className="mt-8 grid gap-4 sm:grid-cols-2">
          {links.map(({ href, label, description, icon: Icon }) => (
            <Link key={href} href={href} className="flex min-h-24 items-center gap-4 rounded-xl border border-line bg-white p-4 hover:border-pitch hover:bg-pitch-soft sm:p-5">
              <Icon className="size-5 shrink-0 text-pitch" aria-hidden="true" />
              <span className="flex-1"><span className="block font-bold">{label}</span><span className="mt-1 block text-sm text-mute">{description}</span></span>
              <ArrowRight className="size-4 shrink-0 text-pitch" aria-hidden="true" />
            </Link>
          ))}
        </div>
      </div>
    );
  }

  return (
    <div>
      <div className="mb-6">
        <h1 className="text-3xl font-extrabold">Muraho, {user.name.split(' ')[0]}</h1>
        <p className="mt-1 flex flex-wrap items-center gap-2 text-sm text-mute">
          <Chip tone="green">{ROLE_LABEL[user.role]}</Chip>
          {user.org && <span>{user.org}</span>}
        </p>
      </div>
      {user.role === 'GUARDIAN' && <GuardianDashboard data={data} />}
      {user.role === 'SCOUT' && <ScoutHome data={data} />}
      {user.role === 'ORG_ADMIN' && <OrgDashboard data={data} />}
      {user.role === 'EVENT_ORGANIZER' && <OrganizerDashboard data={data} />}
      {user.role === 'SUPER_ADMIN' && <AdminDashboard data={data} />}
    </div>
  );
}
