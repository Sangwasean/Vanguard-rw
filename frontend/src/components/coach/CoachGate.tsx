'use client';

import Link from 'next/link';
import { UsersRound } from 'lucide-react';
import { apiRole, useSession } from '@/lib/session';
import { NoticeCard } from '@/components/layout/PageHeader';
import { buttonClass } from '@/lib/ui';

/** Renders its children with the token only for signed-in coaches; everyone else gets an explanation. */
export function CoachGate({ children }: { children: (token: string) => React.ReactNode }) {
  const { apiUser, accessToken, ready } = useSession();

  if (!ready) return <p className="text-mute" role="status">Loading your account…</p>;

  if (!apiUser || !accessToken) {
    return (
      <NoticeCard icon={UsersRound} title="Sign in to see your squad" actions={<Link href="/login" className={buttonClass('primary', 'md')}>Sign in</Link>}>
        Coaches sign in to follow their club’s athletes.
      </NoticeCard>
    );
  }

  if (apiRole(apiUser) !== 'COACH') {
    return (
      <NoticeCard icon={UsersRound} title="This page is for coaches" actions={<Link href="/dashboard" className={buttonClass('primary', 'md')}>Back to dashboard</Link>}>
        Coaches choose “Create coach profile” during setup, then their club adds them to its staff.
      </NoticeCard>
    );
  }

  return <>{children(accessToken)}</>;
}
