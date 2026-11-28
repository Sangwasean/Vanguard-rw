'use client';

import Link from 'next/link';
import { ROLE_LABEL, useSession, type RoleKey } from '@/lib/session';
import { SelectField } from '@/components/ui/SelectField';

/** Temporary strip for demos. Delete it (and SessionProvider's demo users) once real sign-in exists. */
export function DemoRoleBar() {
  const { user, setRole, authenticated, ready } = useSession();
  if (!ready || authenticated) return null;
  return (
    <details className="mt-2 border-t border-line text-sm">
      <summary className="w-fit cursor-pointer py-3 font-semibold text-mute">Explore demo roles</summary>
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2 pb-3">
        <div className="flex items-center gap-2">
          <span className="text-sm">Viewing as</span>
          <SelectField id="demo-role" ariaLabel="Viewing as" triggerClassName="min-h-11 min-w-36" value={user.role} onValueChange={(role) => setRole(role as RoleKey)} options={(Object.keys(ROLE_LABEL) as RoleKey[]).map((r) => ({ value: r, label: ROLE_LABEL[r] }))} />
        </div>
        <Link href="/dashboard" className="inline-flex min-h-11 items-center font-semibold text-pitch-dark hover:underline">Open demo dashboard</Link>
      </div>
    </details>
  );
}
