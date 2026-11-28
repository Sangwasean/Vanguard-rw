'use client';

import Link from 'next/link';
import { Send, ShieldCheck } from 'lucide-react';
import type { AuthUser } from '@/lib/auth';
import { canViewTalent } from '@/lib/session';
import { buttonClass } from '@/lib/ui';
import { SentRequestsList } from '@/components/requests/SentRequestsList';
import { Section } from './parts';

const STATUS_COPY: Record<'none' | 'pending' | 'rejected', { title: string; body: string; action: string }> = {
  none: {
    title: 'Get verified to discover athletes',
    body: 'Every scout and coach is checked by a Vanguard administrator before they can see athlete portfolios.',
    action: 'Apply for verification',
  },
  pending: {
    title: 'Your application is being reviewed',
    body: 'We will let you know once an administrator has checked your details.',
    action: 'View application',
  },
  rejected: {
    title: 'Your application was not approved',
    body: 'Read the reason, update your details and apply again.',
    action: 'Update application',
  },
};

/**
 * A scout's dashboard: verification status until approved, then their sent contact requests.
 * Club admins and platform admins reuse the sent-requests section.
 */
export function ScoutOverviewPanel({ token, apiUser }: { token: string; apiUser: AuthUser }) {
  const approved = canViewTalent(apiUser);

  if (!approved && apiUser.account_type?.toUpperCase() === 'SCOUT') {
    const copy = STATUS_COPY[apiUser.scout_status === 'pending' || apiUser.scout_status === 'rejected' ? apiUser.scout_status : 'none'];
    return (
      <section className="panel flex flex-wrap items-start gap-4 p-4" aria-labelledby="scout-status-h">
        <ShieldCheck className="mt-1 size-6 shrink-0 text-pitch" aria-hidden="true" />
        <div className="min-w-0 flex-1">
          <h2 id="scout-status-h" className="text-lg font-bold">{copy.title}</h2>
          <p className="mt-1 text-sm text-mute">{copy.body}</p>
        </div>
        <Link href="/scout/apply" className={buttonClass('primary', 'sm')}>{copy.action}</Link>
      </section>
    );
  }

  return (
    <Section
      icon={Send}
      id="sent-requests-h"
      title="Your contact requests"
      action={<Link href="/requests" className="text-sm font-semibold text-pitch-dark hover:underline">See all</Link>}
    >
      <SentRequestsList token={token} limit={5} />
    </Section>
  );
}
