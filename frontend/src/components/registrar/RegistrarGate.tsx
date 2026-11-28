'use client';

import Link from 'next/link';
import { ClipboardList } from 'lucide-react';
import { apiRole, useSession } from '@/lib/session';
import { NoticeCard } from '@/components/layout/PageHeader';
import { buttonClass } from '@/lib/ui';

/** Renders its children with the token only for signed-in registrars; everyone else gets an explanation. */
export function RegistrarGate({ children }: { children: (token: string) => React.ReactNode }) {
  const { apiUser, accessToken, ready } = useSession();

  if (!ready) return <p className="text-mute" role="status">Loading your account…</p>;

  if (!apiUser || !accessToken) {
    return (
      <NoticeCard icon={ClipboardList} title="Sign in to manage athletes" actions={<Link href="/login" className={buttonClass('primary', 'md')}>Sign in</Link>}>
        Registrars sign in to enter and update athletes for their club.
      </NoticeCard>
    );
  }

  if (apiRole(apiUser) !== 'REGISTRAR') {
    return (
      <NoticeCard icon={ClipboardList} title="This page is for registrars" actions={<Link href="/dashboard" className={buttonClass('primary', 'md')}>Back to dashboard</Link>}>
        A club or academy admin appoints registrars to enter athletes for their organisation.
      </NoticeCard>
    );
  }

  return <>{children(accessToken)}</>;
}
