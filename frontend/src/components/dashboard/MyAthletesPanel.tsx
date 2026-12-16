'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { ArrowRight, Pencil, Plus, UsersRound } from 'lucide-react';
import { getMyAthleteProfiles } from '@/lib/api';
import { SPORT_CONFIG } from '@/lib/sports';
import type { AthleteProfile } from '@/lib/types';
import { buttonClass } from '@/lib/ui';
import { fullName } from '@/lib/utils';
import { Avatar } from '@/components/ui/Avatar';
import { VerifiedBadge } from '@/components/ui/VerifiedBadge';
import { EditAthleteModal } from '@/components/athlete/EditAthleteModal';
import { Empty, Section } from './parts';

/** The athlete profiles a signed-in parent, guardian or adult athlete has published. */
/** `single` is for adult athlete accounts, which manage only their own profile. */
export function MyAthletesPanel({ token, single = false }: { token: string; single?: boolean }) {
  const [athletes, setAthletes] = useState<AthleteProfile[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [editing, setEditing] = useState<AthleteProfile | null>(null);

  useEffect(() => {
    let active = true;
    getMyAthleteProfiles(token)
      .then((profiles) => {
        if (active) setAthletes(profiles);
      })
      .catch(() => {
        if (active) setFailed(true);
      });
    return () => {
      active = false;
    };
  }, [token]);

  return (
    <Section
      icon={UsersRound}
      id="my-athletes-h"
      title={single ? 'Your profile' : 'Your athletes'}
      action={single && athletes?.length ? undefined : <Link href="/dashboard?add=athlete" className={buttonClass('outline', 'sm')}><Plus className="h-4 w-4" aria-hidden="true" />{single ? 'Create profile' : 'Add athlete'}</Link>}
    >
      {failed ? (
        <Empty>Could not load your athletes. Refresh the page to try again.</Empty>
      ) : athletes === null ? (
        <p className="text-sm text-mute" role="status">Loading your athletes…</p>
      ) : athletes.length === 0 ? (
        <Empty>No published profiles yet. <Link href="/dashboard?add=athlete" className="font-semibold text-lake underline">Create a profile</Link></Empty>
      ) : (
        <ul className="grid gap-3 md:grid-cols-2">
          {athletes.map((a) => (
            <li key={a.id} className="rounded-xl border border-line p-3">
              <div className="flex items-center gap-3">
                <Avatar name={fullName(a)} size="md" />
                <div className="min-w-0 flex-1">
                  <p className="truncate font-semibold">{fullName(a)}</p>
                  <p className="text-sm text-mute">
                    Age {a.age}, {a.district}
                    {a.sports[0] ? ` · ${SPORT_CONFIG[a.sports[0].sport].label}` : ''}
                  </p>
                </div>
                {a.verified && <VerifiedBadge compact />}
              </div>
              <div className="mt-3 flex flex-wrap gap-2">
                <Link href={`/me/athletes/${a.slug}`} className={buttonClass('primary', 'sm')}>Clubs, schedule and results<ArrowRight className="size-4" aria-hidden="true" /></Link>
                <Link href={`/athletes/${a.slug}`} className={buttonClass('outline', 'sm')}>Portfolio</Link>
                <button type="button" onClick={() => setEditing(a)} className={buttonClass('ghost', 'sm')}>
                  <Pencil className="size-4" aria-hidden="true" />
                  Edit
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}
      {editing && (
        <EditAthleteModal
          athlete={editing}
          onClose={() => setEditing(null)}
          onSaved={(updated) => {
            setAthletes((list) => list?.map((item) => (item.id === updated.id ? updated : item)) ?? null);
            setEditing(null);
          }}
        />
      )}
    </Section>
  );
}
