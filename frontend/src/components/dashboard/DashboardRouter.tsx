'use client';

import type { DashboardData } from '@/lib/dashboard-data';
import { ROLE_LABEL, useSession } from '@/lib/session';
import { Chip } from '@/components/ui/Chip';
import { GuardianDashboard } from './GuardianDashboard';
import { ScoutHome } from './ScoutHome';
import { OrgDashboard } from './OrgDashboard';
import { OrganizerDashboard } from './OrganizerDashboard';
import { AdminDashboard } from './AdminDashboard';

export function DashboardRouter({ data }: { data: DashboardData }) {
  const { user, ready } = useSession();

  if (!ready) {
    return <div className="space-y-3" aria-busy="true"><div className="h-9 w-64 animate-pulse rounded bg-line" /><div className="h-24 animate-pulse rounded-xl bg-line" /></div>;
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
