'use client';

import Link from 'next/link';
import { ROLE_LABEL, useSession, type RoleKey } from '@/lib/session';

/** Temporary strip for demos. Delete it (and SessionProvider's demo users) once real sign-in exists. */
export function DemoRoleBar() {
  const { user, setRole, authenticated, ready } = useSession();
  if (!ready || authenticated) return null;
  return (
    <div className="border-b border-sun bg-sun-soft text-sm">
      <div className="container-page flex flex-wrap items-center gap-x-4 gap-y-1 py-1.5">
        <span className="font-semibold">Demo mode</span>
        <label className="flex items-center gap-2">
          Viewing as
          <select
            className="min-h-[36px] rounded-md border border-line bg-white px-2 text-sm"
            value={user.role}
            onChange={(e) => setRole(e.target.value as RoleKey)}
          >
            {(Object.keys(ROLE_LABEL) as RoleKey[]).map((r) => <option key={r} value={r}>{ROLE_LABEL[r]}</option>)}
          </select>
        </label>
        <Link href="/dashboard" className="font-semibold text-lake hover:underline">Open my dashboard</Link>
      </div>
    </div>
  );
}
