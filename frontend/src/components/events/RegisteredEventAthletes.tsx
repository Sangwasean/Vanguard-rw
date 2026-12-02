'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { BadgeCheck, UsersRound } from 'lucide-react';
import { getRegisteredEventAthletes, type EventScoutAthlete } from '@/lib/api-events';
import { SPORT_CONFIG, positionLabel } from '@/lib/sports';
import { useSession } from '@/lib/session';

export function RegisteredEventAthletes({ eventId, canOpenProfiles }: { eventId: string; canOpenProfiles: boolean }) {
  const { accessToken } = useSession();
  const [athletes, setAthletes] = useState<EventScoutAthlete[] | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    if (!accessToken) return;
    let active = true;
    getRegisteredEventAthletes(accessToken, eventId)
      .then((list) => { if (active) setAthletes(list); })
      .catch(() => { if (active) setFailed(true); });
    return () => { active = false; };
  }, [accessToken, eventId]);

  if (!accessToken) return null;

  return (
    <section id="registered-athletes" className="panel mt-8 scroll-mt-24 p-5" aria-labelledby="event-athletes-title">
      <h2 id="event-athletes-title" className="flex items-center gap-2 text-lg font-bold">
        <UsersRound className="size-5 text-pitch" aria-hidden="true" />Registered athletes
      </h2>
      {failed ? (
        <p role="alert" className="mt-3 text-sm text-danger">Could not load registered athletes.</p>
      ) : athletes === null ? (
        <p role="status" className="mt-3 text-sm text-mute">Loading registered athletes…</p>
      ) : athletes.length === 0 ? (
        <p className="mt-3 text-sm text-mute">No athletes have registered yet.</p>
      ) : (
        <ul className="mt-3 divide-y divide-line/70">
          {athletes.map((athlete) => (
            <li key={athlete.slug} className="py-3">
              {canOpenProfiles
                ? <Link href={`/athletes/${athlete.slug}`} className="font-semibold text-pitch-dark hover:underline">{athlete.name}</Link>
                : <span className="font-semibold">{athlete.name}</span>}
              {athlete.verified && <BadgeCheck className="ml-1 inline size-4 text-pitch" aria-label="Identity verified" />}
              <p className="text-sm text-mute">Age {athlete.age} · {athlete.district}</p>
              <p className="text-sm">
                {athlete.sports.map((sport) => `${SPORT_CONFIG[sport.sport].label}${sport.position ? `, ${positionLabel(sport.sport, sport.position)}` : ''}${sport.isPrimary ? ' · main' : ''}`).join(' · ')}
              </p>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
