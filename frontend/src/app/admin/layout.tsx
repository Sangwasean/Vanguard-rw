'use client';

import Link from 'next/link';
import { apiRole, useSession } from '@/lib/session';
import { buttonClass } from '@/lib/ui';

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  const { apiUser, accessToken, ready } = useSession();

  if (!ready) {
    return <div className="container-page py-8 text-sm text-mute" role="status">Checking your account…</div>;
  }

  if (!accessToken || apiRole(apiUser) !== 'SUPER_ADMIN') {
    return (
      <div className="container-page py-8">
        <section className="panel mx-auto max-w-lg p-6">
          <h1 className="text-xl font-bold">Platform admins only</h1>
          <p className="mt-2 text-sm text-mute">Sign in with a Super Admin account to open the portal.</p>
          <Link href={accessToken ? '/dashboard' : '/login'} className={buttonClass('primary', 'md', 'mt-4')}>
            {accessToken ? 'Back to dashboard' : 'Sign in'}
          </Link>
        </section>
      </div>
    );
  }

  return children;
}
