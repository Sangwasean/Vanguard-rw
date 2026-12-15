'use client';

import { useEffect, useState } from 'react';
import { AuthApiError } from '@/lib/auth';
import { getMatchGameBoardSport } from '@/lib/api-events';
import { useSession } from '@/lib/session';
import { BasketballGameBoardPage } from './BasketballGameBoardPage';
import { SoccerGameBoardPage } from './SoccerGameBoardPage';

export function MatchGameBoardRouter({ eventId }: { eventId: string }) {
  const { accessToken, ready } = useSession();
  const [sport, setSport] = useState<string | null>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!ready || !accessToken) return;
    let active = true;
    getMatchGameBoardSport(accessToken, eventId)
      .then((matchSport) => { if (active) setSport(matchSport); })
      .catch((cause) => {
        if (active) setError(cause instanceof AuthApiError ? cause.message : 'Could not load this match.');
      });
    return () => { active = false; };
  }, [accessToken, eventId, ready]);

  if (sport === 'SOCCER') return <SoccerGameBoardPage eventId={eventId} />;
  if (sport === 'BASKETBALL') return <BasketballGameBoardPage eventId={eventId} />;
  if (sport) return <main className="container-page py-10"><p role="alert" className="text-mute">Live game boards are not available for this sport yet.</p></main>;

  return <main className="container-page py-10"><p role={error ? 'alert' : 'status'} className={error ? 'text-danger' : 'text-mute'}>{error || (ready && !accessToken ? 'Sign in to open this game board.' : 'Loading match…')}</p></main>;
}
