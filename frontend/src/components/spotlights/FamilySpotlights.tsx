'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { Sparkles } from 'lucide-react';
import { decideSpotlight, getMySpotlights, STATUS_LABEL, type Spotlight } from '@/lib/api-spotlights';
import { AuthApiError } from '@/lib/auth';
import { useSession } from '@/lib/session';
import { buttonClass } from '@/lib/ui';
import { PageHeader } from '@/components/layout/PageHeader';
import { SpotlightCard } from './SpotlightCard';

/** Where a family approves, declines or takes down their athletes' spotlights. */
export function FamilySpotlights() {
  const { accessToken, ready } = useSession();
  const [spotlights, setSpotlights] = useState<Spotlight[] | null>(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState<string | null>(null);

  useEffect(() => {
    if (!accessToken) return;
    let active = true;
    getMySpotlights(accessToken)
      .then(data => { if (active) setSpotlights(data); })
      .catch(() => { if (active) setError('Could not load your spotlights.'); });
    return () => { active = false; };
  }, [accessToken]);

  async function decide(spotlight: Spotlight, action: 'approve' | 'decline' | 'withdraw') {
    if (!accessToken) return;
    if (action === 'withdraw' && !window.confirm('Take this spotlight down? It disappears from the public page straight away.')) return;
    setBusy(spotlight.id);
    setError('');
    try {
      const updated = await decideSpotlight(accessToken, spotlight.id, action);
      setSpotlights(current => current?.map(item => item.id === updated.id ? updated : item) ?? null);
    } catch (cause) {
      setError(cause instanceof AuthApiError ? cause.message : 'Could not save your decision. Try again.');
    } finally {
      setBusy(null);
    }
  }

  if (!ready) return <div className="container-page py-10 text-mute" role="status">Loading your account…</div>;
  if (!accessToken) {
    return (
      <div className="container-page py-10">
        <div className="panel mx-auto max-w-xl p-6">
          <h1 className="text-2xl font-extrabold">Sign in to see your spotlights</h1>
          <Link href="/login" className={buttonClass('primary', 'md', 'mt-5')}>Sign in</Link>
        </div>
      </div>
    );
  }

  return (
    <div className="container-page max-w-5xl py-8">
      <PageHeader
        icon={Sparkles}
        title="Spotlights"
        description="When your child is picked for the public spotlight, nothing is shown until you approve. You can take a spotlight down at any time."
        actions={<Link href="/spotlight" className={buttonClass('outline', 'md')}>View the spotlight page</Link>}
      />
      {error && <p role="alert" className="mb-4 text-sm font-medium text-danger">{error}</p>}
      {!spotlights && !error && <p role="status" className="text-mute">Loading…</p>}
      {spotlights?.length === 0 && <div className="panel p-8 text-center text-mute">No spotlights yet.</div>}
      <div className="grid gap-4 md:grid-cols-2">
        {spotlights?.map(spotlight => (
          <SpotlightCard key={spotlight.id} spotlight={spotlight}>
            <p className="w-full text-sm font-semibold">{STATUS_LABEL[spotlight.status]}</p>
            {spotlight.status === 'AWAITING_GUARDIAN' && (
              <>
                <button type="button" disabled={busy === spotlight.id} onClick={() => void decide(spotlight, 'approve')} className={buttonClass('primary', 'sm')}>Approve and show it</button>
                <button type="button" disabled={busy === spotlight.id} onClick={() => void decide(spotlight, 'decline')} className={buttonClass('outline', 'sm')}>Decline</button>
              </>
            )}
            {spotlight.status === 'PUBLISHED' && (
              <button type="button" disabled={busy === spotlight.id} onClick={() => void decide(spotlight, 'withdraw')} className={buttonClass('danger', 'sm')}>Take it down</button>
            )}
          </SpotlightCard>
        ))}
      </div>
    </div>
  );
}
