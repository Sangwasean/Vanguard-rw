'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { getAthleteProfile } from '@/lib/api';
import { AuthApiError } from '@/lib/auth';
import { apiRole, useSession } from '@/lib/session';
import type { AthleteProfile } from '@/lib/types';
import { buttonClass } from '@/lib/ui';
import { AthletePortfolio } from './AthletePortfolio';
import { VerifyAthletePanel } from './VerifyAthletePanel';
import { AthleteHistory } from '@/components/registrar/AthleteHistory';

type State =
  | { status: 'loading' }
  | { status: 'ready'; athlete: AthleteProfile }
  | { status: 'missing' | 'forbidden' | 'failed'; message?: string };

/**
 * Loads a real athlete portfolio with the viewer's token. The API decides who may see it and which fields they get.
 */
export function LiveAthletePortfolio({ slug }: { slug: string }) {
  const { accessToken, apiUser, ready } = useSession();
  const [state, setState] = useState<State>({ status: 'loading' });
  const [retry, setRetry] = useState(0);

  useEffect(() => {
    if (!ready || !accessToken) return;
    let active = true;
    setState({ status: 'loading' });
    getAthleteProfile(accessToken, slug)
      .then((athlete) => {
        if (active) setState({ status: 'ready', athlete });
      })
      .catch((cause) => {
        if (!active) return;
        if (cause instanceof AuthApiError && cause.status === 404) setState({ status: 'missing' });
        else if (cause instanceof AuthApiError && cause.status === 403) setState({ status: 'forbidden' });
        else setState({ status: 'failed', message: cause instanceof Error ? cause.message : undefined });
      });
    return () => {
      active = false;
    };
  }, [ready, accessToken, slug, retry]);

  if (!ready || (accessToken && state.status === 'loading')) {
    return <div className="container-page py-10 text-mute" role="status">Loading portfolio…</div>;
  }

  if (!accessToken) {
    return (
      <Notice title="Sign in to view this portfolio" body="Athlete portfolios are only shown to signed-in scouts, coaches, clubs and the athlete’s own family.">
        <Link href="/login" className={buttonClass('primary', 'md')}>Sign in</Link>
      </Notice>
    );
  }

  if (state.status === 'ready') {
    return (
      <>
        {state.athlete.isOwner && !state.athlete.published && (
          <p className="container-page mt-4 rounded-lg bg-pitch-soft p-3 text-sm">Only you can see this profile. It is not published.</p>
        )}
        {state.athlete.isOwner && (
          <VerifyAthletePanel token={accessToken} slug={state.athlete.slug} verified={state.athlete.verified} />
        )}
        <AthletePortfolio athlete={state.athlete} />
        {state.athlete.isOwner && (
          <div className="container-page -mt-24 pb-32">
            <AthleteHistory token={accessToken} slug={state.athlete.slug} />
          </div>
        )}
      </>
    );
  }

  if (state.status === 'missing') {
    return (
      <Notice title="Athlete not found" body="This portfolio does not exist or has been removed.">
        <Link href="/scout" className={buttonClass('primary', 'md')}>Discover athletes</Link>
      </Notice>
    );
  }

  if (state.status === 'forbidden' && apiRole(apiUser) === 'SCOUT') {
    return (
      <Notice title="Get verified to view portfolios" body="Every scout and coach is checked by a Vanguard administrator before they can see athlete portfolios.">
        <Link href="/scout/apply" className={buttonClass('primary', 'md')}>
          {apiUser?.scout_status === 'pending' ? 'View your application' : 'Apply for verification'}
        </Link>
      </Notice>
    );
  }

  if (state.status === 'forbidden') {
    return (
      <Notice title="You cannot view this portfolio" body="Portfolios are shown to scout, coach and club accounts, and to the family that manages the profile.">
        <Link href="/dashboard" className={buttonClass('primary', 'md')}>Back to dashboard</Link>
      </Notice>
    );
  }

  return (
    <Notice title="Could not load this portfolio" body={state.status === 'failed' && state.message ? state.message : 'Check your connection and try again.'}>
      <button type="button" onClick={() => setRetry((n) => n + 1)} className={buttonClass('primary', 'md')}>Try again</button>
    </Notice>
  );
}

function Notice({ title, body, children }: { title: string; body: string; children: React.ReactNode }) {
  return (
    <div className="container-page py-10">
      <div className="panel mx-auto max-w-xl p-6">
        <h1 className="text-2xl font-extrabold">{title}</h1>
        <p className="mt-2 text-sm text-mute">{body}</p>
        <div className="mt-5 flex flex-wrap gap-3">{children}</div>
      </div>
    </div>
  );
}
