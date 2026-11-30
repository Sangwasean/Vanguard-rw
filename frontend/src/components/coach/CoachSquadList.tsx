'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { Building2, NotebookPen, Search, UsersRound } from 'lucide-react';
import { getCoachSquad, type CoachSquad } from '@/lib/api-coaches';
import { SPORT_CONFIG } from '@/lib/sports';
import { buttonClass } from '@/lib/ui';
import { fullName } from '@/lib/utils';
import { Avatar } from '@/components/ui/Avatar';
import { VerifiedBadge } from '@/components/ui/VerifiedBadge';
import { RankBadge } from '@/components/rankings/RankBadge';
import { Empty } from '@/components/dashboard/parts';

/**
 * Every club the coach belongs to, with its athletes. `limit` shows a short preview (the dashboard card).
 */
export function CoachSquadList({ token, limit }: { token: string; limit?: number }) {
  const [squads, setSquads] = useState<CoachSquad[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [query, setQuery] = useState('');

  useEffect(() => {
    let active = true;
    getCoachSquad(token)
      .then((list) => { if (active) setSquads(list); })
      .catch(() => { if (active) setFailed(true); });
    return () => { active = false; };
  }, [token]);

  const filtered = useMemo(() => {
    const term = query.trim().toLowerCase();
    return (squads ?? []).map((squad) => ({
      ...squad,
      athletes: squad.athletes.filter((athlete) => !term || fullName(athlete).toLowerCase().includes(term)),
    }));
  }, [squads, query]);

  if (failed) return <Empty>Could not load your squad. Refresh the page to try again.</Empty>;
  if (squads === null) return <p className="text-sm text-mute" role="status">Loading your squad…</p>;

  if (squads.length === 0) {
    return (
      <div className="rounded-2xl border border-dashed border-line bg-chalk/60 p-6 text-center">
        <Building2 className="mx-auto size-8 text-pitch" aria-hidden="true" />
        <p className="mt-3 font-semibold">You are not on a club’s staff yet</p>
        <p className="mx-auto mt-1 max-w-md text-sm text-mute">
          Open your club or academy’s page and choose “Ask to coach here”, or ask its admin to add you using the email you
          signed up with. You will get a notification as soon as they do.
        </p>
        <Link href="/orgs" className={buttonClass('outline', 'md', 'mt-4')}>Find your club</Link>
      </div>
    );
  }

  const total = squads.reduce((sum, squad) => sum + squad.athletes.length, 0);

  return (
    <div className="space-y-6">
      {!limit && total > 0 && (
        <div className="relative max-w-md">
          <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-mute" aria-hidden="true" />
          <label htmlFor="squad-search" className="sr-only">Search your athletes</label>
          <input id="squad-search" type="search" className="field pl-9" placeholder="Search your athletes by name" value={query} onChange={(event) => setQuery(event.target.value)} />
        </div>
      )}

      {filtered.map((squad) => {
        const athletes = limit ? squad.athletes.slice(0, limit) : squad.athletes;
        return (
          <section key={squad.organization.slug} aria-labelledby={`squad-${squad.organization.slug}`}>
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <h3 id={`squad-${squad.organization.slug}`} className="font-bold">
                <Link href={`/orgs/${squad.organization.slug}`} className="hover:underline">{squad.organization.name}</Link>
              </h3>
              <p className="text-sm text-mute">
                {squad.title ? `${squad.title} · ` : ''}{squad.athletes.length} {squad.athletes.length === 1 ? 'athlete' : 'athletes'}
              </p>
            </div>

            {athletes.length === 0 ? (
              <p className="mt-2 rounded-xl bg-chalk p-3 text-sm text-mute">
                {query ? 'No athletes match.' : 'No athletes on this club’s roster yet. The club’s registrar adds them.'}
              </p>
            ) : (
              <ul className="-mx-2 mt-2 divide-y divide-line/70">
                {athletes.map((athlete) => (
                  <li key={athlete.slug}>
                    <Link href={`/athletes/${athlete.slug}#coach-notes`} className="flex items-center gap-3 rounded-xl px-2 py-3 hover:bg-chalk">
                      <Avatar name={fullName(athlete)} size="sm" />
                      <span className="min-w-0 flex-1">
                        <span className="flex flex-wrap items-center gap-2">
                          <span className="truncate font-semibold">{fullName(athlete)}</span>
                          {athlete.verified && <VerifiedBadge compact />}
                          {athlete.bestRank && <RankBadge rank={athlete.bestRank} />}
                        </span>
                        <span className="block truncate text-sm text-mute">
                          Age {athlete.age} · {athlete.district}
                          {athlete.sports[0] ? ` · ${SPORT_CONFIG[athlete.sports[0].sport].label}` : ''}
                          {athlete.sports[0]?.position ? ` · ${athlete.sports[0].position}` : ''}
                        </span>
                      </span>
                      <span className="inline-flex shrink-0 items-center gap-1 text-xs font-semibold text-mute" title="Coach notes">
                        <NotebookPen className="size-3.5" aria-hidden="true" />
                        {athlete.coachNoteCount}
                        <span className="sr-only">{athlete.coachNoteCount === 1 ? 'note' : 'notes'}</span>
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
            {limit && squad.athletes.length > limit && (
              <Link href="/coach" className={buttonClass('outline', 'sm', 'mt-3')}>
                <UsersRound className="size-4" aria-hidden="true" />See all {squad.athletes.length} athletes
              </Link>
            )}
          </section>
        );
      })}
    </div>
  );
}
