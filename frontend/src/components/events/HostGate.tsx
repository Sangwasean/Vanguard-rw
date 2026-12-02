'use client';

import Link from 'next/link';
import { apiRole, useSession, type RoleKey } from '@/lib/session';
import { buttonClass } from '@/lib/ui';

/** Roles the API lets create and run events (mirrors EventPolicy::HOST_ROLES). */
export const EVENT_HOST_ROLES: RoleKey[] = ['EVENT_ORGANIZER', 'ORG_ADMIN', 'SUPER_ADMIN'];

/**
 * Shows its children only to signed-in event hosts. Everyone else gets a sign-in prompt or an explanation.
 * The API still checks every request; this only avoids showing tools that would be refused.
 */
export function HostGate({ children, action }: { children: React.ReactNode; action: string }) {
  const { apiUser, accessToken, ready } = useSession();
  const role = apiRole(apiUser);

  if (!ready) return <p className="text-mute" role="status">Loading your account…</p>;

  if (!apiUser || !accessToken) {
    return (
      <GateNotice title={`Sign in to ${action}`} body="Event tools are for academies, clubs and event organisers.">
        <Link href="/login" className={buttonClass('primary', 'md')}>Sign in</Link>
      </GateNotice>
    );
  }

  const registrarMatchAccess = role === 'REGISTRAR'
    && ['create an event', 'edit this event', 'open check-in'].includes(action);
  if (!role || (!EVENT_HOST_ROLES.includes(role) && !registrarMatchAccess)) {
    return (
      <GateNotice title="Only event hosts can do this" body="Academies, clubs and event organisers create and run events. Ask a platform admin if your account should be one.">
        <Link href="/events" className={buttonClass('primary', 'md')}>Browse events</Link>
      </GateNotice>
    );
  }

  return <>{children}</>;
}

export function GateNotice({ title, body, children }: { title: string; body: string; children?: React.ReactNode }) {
  return (
    <div className="panel mx-auto max-w-xl p-6">
      <h1 className="text-2xl font-extrabold">{title}</h1>
      <p className="mt-2 text-sm text-mute">{body}</p>
      {children && <div className="mt-5 flex flex-wrap gap-3">{children}</div>}
    </div>
  );
}
