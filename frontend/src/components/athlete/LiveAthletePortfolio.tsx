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
import { EditAthleteModal } from './EditAthleteModal';
import { CoachNotesPanel } from '@/components/coach/CoachNotesPanel';
import { EvaluationsPanel } from '@/components/coach/EvaluationsPanel';
import { CombinedEvaluation } from '@/components/coach/CombinedEvaluation';
import { HighlightsPanel } from './HighlightsPanel';
import { MilestoneComposer } from '@/components/feed/MilestoneComposer';
import { CheckCircle2, Pencil, TrendingUp } from 'lucide-react';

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
  const [editing, setEditing] = useState(false);
  const [savedNotice, setSavedNotice] = useState(false);
  const [historyKey, setHistoryKey] = useState(0);
  const [evaluationRevision, setEvaluationRevision] = useState(0);
  // Show the loading state again whenever a different portfolio (or viewer) is requested.
  const requestKey = `${slug}|${accessToken ?? ''}`;
  const [loadedKey, setLoadedKey] = useState(requestKey);
  if (loadedKey !== requestKey) {
    setLoadedKey(requestKey);
    setState({ status: 'loading' });
  }

  useEffect(() => {
    if (!ready || !accessToken) return;
    let active = true;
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
      <Notice title="Sign in to view this portfolio" body="Athlete portfolios are shown to profile owners and authorised sports professionals.">
        <Link href="/login" className={buttonClass('primary', 'md')}>Sign in</Link>
      </Notice>
    );
  }

  if (state.status === 'ready') {
    const role = apiRole(apiUser);
    const staff = role === 'COACH';
    return (
      <>
        {state.athlete.isOwner && (
          <div className="container-page mt-4">
            <div className="flex flex-col gap-3 rounded-2xl border border-line/70 bg-white p-4 shadow-card sm:flex-row sm:items-center sm:justify-between">
              <p className="text-sm">
                <span className="font-semibold">You manage this profile.</span>{' '}
                <span className="text-mute">{state.athlete.published ? 'Approved scouts and clubs can see it.' : 'Only you can see it. It is not published.'}</span>
              </p>
              <div className="flex shrink-0 flex-wrap gap-2">
                <Link href={`/me/athletes/${state.athlete.slug}`} className={buttonClass('outline', 'sm', 'rounded-xl')}>Clubs, schedule and results</Link>
                <button type="button" onClick={() => { setSavedNotice(false); setEditing(true); }} className={buttonClass('primary', 'sm', 'rounded-xl')}>
                  <Pencil className="size-4" aria-hidden="true" />
                  Edit profile
                </button>
              </div>
            </div>
            {savedNotice && (
              <p role="status" className="mt-3 flex items-center gap-2 rounded-xl bg-pitch-soft p-3 text-sm font-medium text-pitch-dark">
                <CheckCircle2 className="size-4" aria-hidden="true" />
                Your changes are saved.
              </p>
            )}
          </div>
        )}
        {editing && state.athlete.isOwner && (
          <EditAthleteModal
            athlete={state.athlete}
            onClose={() => setEditing(false)}
            onSaved={(updated) => {
              setState({ status: 'ready', athlete: updated });
              setEditing(false);
              setSavedNotice(true);
              setHistoryKey((key) => key + 1);
            }}
          />
        )}
        {state.athlete.isOwner && (
          <VerifyAthletePanel token={accessToken} slug={state.athlete.slug} verified={state.athlete.verified} />
        )}
        {state.athlete.isOwner && state.athlete.published && (role === 'ATHLETE' || role === 'GUARDIAN') && (
          <div className="container-page mt-4"><MilestoneComposer token={accessToken} athlete={state.athlete} /></div>
        )}
        <AthletePortfolio athlete={state.athlete} />
        <div className="container-page -mt-24 space-y-6 pb-32">
          {(state.athlete.isOwner || staff || role === 'REGISTRAR') && (
            <Link href={`/athletes/${state.athlete.slug}/development`} className={buttonClass('outline', 'md')}>
              <TrendingUp className="size-4" aria-hidden="true" />
              Development: rating trend, evaluations and plans
            </Link>
          )}
          <HighlightsPanel token={accessToken} slug={state.athlete.slug} firstName={state.athlete.firstName} sports={state.athlete.sports.map(s => s.sport)} />
          <CombinedEvaluation token={accessToken} slug={state.athlete.slug} sports={state.athlete.sports.map(s => s.sport)} revision={evaluationRevision} />
          <EvaluationsPanel token={accessToken} slug={state.athlete.slug} firstName={state.athlete.firstName} sports={state.athlete.sports} onChanged={() => setEvaluationRevision(value => value + 1)} />
          {(state.athlete.isOwner || staff) && <CoachNotesPanel token={accessToken} slug={state.athlete.slug} firstName={state.athlete.firstName} />}
          {state.athlete.isOwner && <AthleteHistory key={historyKey} token={accessToken} slug={state.athlete.slug} />}
        </div>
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
      <Notice title="You cannot view this portfolio" body="Published portfolios are available to their owners, approved scouts, linked coaches, verified clubs and registrars.">
        <Link href="/dashboard" className={buttonClass('primary', 'md')}>Back to dashboard</Link>
      </Notice>
    );
  }

  return (
    <Notice title="Could not load this portfolio" body={state.status === 'failed' && state.message ? state.message : 'Check your connection and try again.'}>
      <button type="button" onClick={() => { setState({ status: 'loading' }); setRetry((n) => n + 1); }} className={buttonClass('primary', 'md')}>Try again</button>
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
