'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { CheckCircle2, Mail, UserRoundPen } from 'lucide-react';
import { getRegistrarAthlete, type RegistrarAthlete } from '@/lib/api-registrars';
import { AuthApiError } from '@/lib/auth';
import { cn, fullName } from '@/lib/utils';
import { PageHeader, NoticeCard } from '@/components/layout/PageHeader';
import { StatsEntryForm } from '@/components/rankings/StatsEntryForm';
import { buttonClass } from '@/lib/ui';
import { RegistrarAthleteForm } from './RegistrarAthleteForm';
import { AthleteHistory } from './AthleteHistory';
import { STATUS_LABEL } from './RegistrarAthleteList';

/** A registrar's view of one athlete: status, the full details form, statistics and the change history. */
export function RegistrarAthleteEditor({ token, slug }: { token: string; slug: string }) {
  const justCreated = useSearchParams().get('created') === '1';
  const [athlete, setAthlete] = useState<RegistrarAthlete | null>(null);
  const [state, setState] = useState<'loading' | 'ready' | 'forbidden' | 'missing' | 'failed'>('loading');

  useEffect(() => {
    let active = true;
    getRegistrarAthlete(token, slug)
      .then((loaded) => {
        if (!active) return;
        setAthlete(loaded);
        setState('ready');
      })
      .catch((cause) => {
        if (!active) return;
        if (cause instanceof AuthApiError && cause.status === 403) setState('forbidden');
        else if (cause instanceof AuthApiError && cause.status === 404) setState('missing');
        else setState('failed');
      });
    return () => { active = false; };
  }, [token, slug]);

  if (state === 'loading') return <p className="text-mute" role="status">Loading athlete…</p>;
  if (state !== 'ready' || !athlete) {
    return (
      <NoticeCard
        icon={UserRoundPen}
        title={state === 'forbidden' ? 'You do not manage this athlete' : state === 'missing' ? 'Athlete not found' : 'Could not load this athlete'}
        actions={<Link href="/registrar" className={buttonClass('primary', 'md')}>Back to athletes</Link>}
      >
        {state === 'forbidden' ? 'Registrars manage athletes their organisation entered or has on its confirmed roster.' : undefined}
      </NoticeCard>
    );
  }

  return (
    <div className="space-y-6">
      <PageHeader
        icon={UserRoundPen}
        eyebrow={athlete.organization?.name ?? 'Registrar'}
        title={fullName(athlete)}
        description={`Age ${athlete.age} · ${athlete.district}`}
        actions={<span className={cn('rounded-full px-3 py-1 text-sm font-semibold ring-1 ring-inset', STATUS_LABEL[athlete.status].tone)}>{STATUS_LABEL[athlete.status].text}</span>}
        className="mb-0"
      />

      {justCreated && (
        <p className="flex items-start gap-2 rounded-2xl bg-pitch-soft p-4 text-sm text-pitch-dark" role="status">
          <CheckCircle2 className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
          Athlete registered. Now record their statistics below so they can be ranked.
        </p>
      )}

      {athlete.status === 'AWAITING_FAMILY' && (
        <p className="flex items-start gap-2 rounded-2xl border border-sun bg-sun-soft/70 p-4 text-sm">
          <Mail className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
          <span>
            Waiting for {athlete.ownerEmail ? <strong>{athlete.ownerEmail}</strong> : 'the athlete or guardian'} to confirm. The profile stays
            private until they do. If they have no Vanguard account yet, we emailed them an invitation.
          </span>
        </p>
      )}

      <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
        <div className="min-w-0 space-y-6">
          <RegistrarAthleteForm token={token} athlete={athlete} />
        </div>
        <div className="min-w-0 space-y-6">
          <StatsEntryForm token={token} athleteSlug={athlete.slug} sports={athlete.sports.map((sport) => sport.sport)} />
          <AthleteHistory token={token} slug={athlete.slug} />
        </div>
      </div>
    </div>
  );
}
