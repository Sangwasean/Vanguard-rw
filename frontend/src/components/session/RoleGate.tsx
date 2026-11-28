'use client';

import { useSession, type RoleKey } from '@/lib/session';

/** Shows its children only to the listed roles. Server-side checks are still required in the real API. */
export function RoleGate({ allow, children, fallback = null }: { allow: RoleKey[]; children: React.ReactNode; fallback?: React.ReactNode }) {
  const { user, ready } = useSession();
  if (!ready) return null;
  const role = user?.role;
  return <>{role && allow.includes(role) ? children : fallback}</>;
}
