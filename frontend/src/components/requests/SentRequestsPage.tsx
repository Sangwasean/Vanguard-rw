'use client';

import Link from 'next/link';
import { canViewTalent, useSession } from '@/lib/session';
import { buttonClass } from '@/lib/ui';
import { SentRequestsList } from './SentRequestsList';
import { PageHeader } from '@/components/layout/PageHeader';
import { Send } from 'lucide-react';

/** Every contact request the signed-in scout, coach or club has sent, with the guardian's answer. */
export function SentRequestsPage() {
  const { apiUser, accessToken, ready } = useSession();

  if (!ready) return <p className="text-mute" role="status">Loading your requests…</p>;

  if (!apiUser || !accessToken) {
    return (
      <div className="panel mx-auto max-w-xl p-6">
        <h1 className="text-2xl font-extrabold">Sign in to see your requests</h1>
        <Link href="/login" className={buttonClass('primary', 'md', 'mt-5')}>Sign in</Link>
      </div>
    );
  }

  if (!canViewTalent(apiUser)) {
    return (
      <div className="panel mx-auto max-w-xl p-6">
        <h1 className="text-2xl font-extrabold">Contact requests are for verified scouts and clubs</h1>
        <p className="mt-2 text-sm text-mute">Athletes and guardians answer requests from their dashboard.</p>
        <Link href="/dashboard" className={buttonClass('primary', 'md', 'mt-5')}>Back to dashboard</Link>
      </div>
    );
  }

  return (
    <>
      <PageHeader
        icon={Send}
        title="Contact requests"
        description={<>Adult athletes who manage their own profiles answer directly. Once a request is approved, the conversation appears in <Link href="/inbox" className="font-semibold text-pitch-dark underline">Messages</Link>.</>}
      />
      <section className="panel p-5" aria-label="Sent requests">
        <SentRequestsList token={accessToken} />
      </section>
    </>
  );
}
