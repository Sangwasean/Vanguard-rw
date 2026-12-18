'use client';

import { useState } from 'react';
import Link from 'next/link';
import { ClipboardPen, KanbanSquare } from 'lucide-react';
import { addToPipeline } from '@/lib/api-recruitment';
import { canViewTalent, useSession } from '@/lib/session';
import type { Athlete } from '@/lib/types';
import { buttonClass } from '@/lib/ui';
import { fullName } from '@/lib/utils';

/** "Add to pipeline" and "Write a report" on an athlete's portfolio, for people who recruit. */
export function RecruitActions({ athlete }: { athlete: Athlete }) {
  const { accessToken, apiUser } = useSession();
  const [state, setState] = useState<'idle' | 'saving' | 'added' | 'present'>('idle');
  const [error, setError] = useState('');
  if (!accessToken || !canViewTalent(apiUser)) return null;

  const sport = athlete.sports[0];
  const reportLink = `/scout/reports/new?${new URLSearchParams({
    athlete: athlete.id,
    name: fullName(athlete),
    ...(sport ? { sport: sport.sport } : {}),
    ...(sport?.position ? { position: sport.position } : {}),
  })}`;

  async function add() {
    if (!accessToken) return;
    setState('saving');
    setError('');
    try {
      await addToPipeline(accessToken, athlete.id);
      setState('added');
    } catch (cause) {
      const message = cause instanceof Error ? cause.message : '';
      if (message.includes('already in your pipeline')) {
        setState('present');
      } else {
        setState('idle');
        setError(message || 'Could not add to your pipeline. Try again.');
      }
    }
  }

  return (
    <>
      {state === 'added' || state === 'present' ? (
        <Link href="/scout/pipeline" className={buttonClass('sun', 'sm')}>
          <KanbanSquare className="h-4 w-4" aria-hidden="true" />
          <span className="hidden sm:inline">In your pipeline</span>
        </Link>
      ) : (
        <button type="button" onClick={() => void add()} disabled={state === 'saving'} className={buttonClass('outline', 'sm')}>
          <KanbanSquare className="h-4 w-4" aria-hidden="true" />
          <span className="hidden sm:inline">{state === 'saving' ? 'Adding…' : 'Add to pipeline'}</span>
        </button>
      )}
      <Link href={reportLink} className={buttonClass('outline', 'sm')}>
        <ClipboardPen className="h-4 w-4" aria-hidden="true" />
        <span className="hidden sm:inline">Write a report</span>
      </Link>
      {error && <p role="alert" className="text-sm text-danger">{error}</p>}
    </>
  );
}
