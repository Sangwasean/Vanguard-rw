'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { Search, UserRoundPlus } from 'lucide-react';
import { getRegistrarAthletes, type RegistrarAthlete, type RegistrarAthleteStatus } from '@/lib/api-registrars';
import { SPORT_CONFIG } from '@/lib/sports';
import { buttonClass } from '@/lib/ui';
import { cn, fullName } from '@/lib/utils';
import { Avatar } from '@/components/ui/Avatar';
import { VerifiedBadge } from '@/components/ui/VerifiedBadge';
import { Empty } from '@/components/dashboard/parts';

export const STATUS_LABEL: Record<RegistrarAthleteStatus, { text: string; tone: string }> = {
  AWAITING_FAMILY: { text: 'Awaiting family', tone: 'bg-sun-soft text-ink ring-sun' },
  PUBLISHED: { text: 'Published', tone: 'bg-pitch-soft text-pitch-dark ring-pitch/20' },
  PRIVATE: { text: 'Confirmed, private', tone: 'bg-chalk text-mute ring-line' },
};

/** The athletes a registrar manages, filterable by name and status. */
export function RegistrarAthleteList({ token, limit }: { token: string; limit?: number }) {
  const [athletes, setAthletes] = useState<RegistrarAthlete[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [query, setQuery] = useState('');
  const [status, setStatus] = useState<RegistrarAthleteStatus | ''>('');

  useEffect(() => {
    let active = true;
    getRegistrarAthletes(token)
      .then((list) => { if (active) setAthletes(list); })
      .catch(() => { if (active) setFailed(true); });
    return () => { active = false; };
  }, [token]);

  const visible = useMemo(() => {
    const term = query.trim().toLowerCase();
    return (athletes ?? [])
      .filter((athlete) => (!status || athlete.status === status) && (!term || fullName(athlete).toLowerCase().includes(term)))
      .slice(0, limit ?? Infinity);
  }, [athletes, query, status, limit]);

  if (failed) return <Empty>Could not load your athletes. Refresh the page to try again.</Empty>;
  if (athletes === null) return <p className="text-sm text-mute" role="status">Loading athletes…</p>;
  if (athletes.length === 0) {
    return (
      <Empty>
        No athletes yet. <Link href="/registrar/new" className="font-semibold text-pitch-dark underline">Register the first one</Link>.
      </Empty>
    );
  }

  return (
    <div>
      {!limit && (
        <div className="mb-4 flex flex-wrap items-center gap-3">
          <div className="relative min-w-[220px] flex-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-mute" aria-hidden="true" />
            <label htmlFor="registrar-search" className="sr-only">Search athletes</label>
            <input id="registrar-search" type="search" className="field pl-9" placeholder="Search by name" value={query} onChange={(event) => setQuery(event.target.value)} />
          </div>
          <div className="flex gap-1" role="group" aria-label="Filter by status">
            {([['', 'All'], ['AWAITING_FAMILY', 'Awaiting family'], ['PUBLISHED', 'Published']] as const).map(([value, label]) => (
              <button
                key={label}
                type="button"
                aria-pressed={status === value}
                onClick={() => setStatus(value)}
                className={cn('min-h-10 rounded-full px-3 text-sm font-semibold ring-1 ring-inset', status === value ? 'bg-ink text-white ring-ink' : 'bg-white ring-line')}
              >
                {label}
              </button>
            ))}
          </div>
        </div>
      )}
      {visible.length === 0 ? (
        <Empty>No athletes match.</Empty>
      ) : (
        <ul className="-mx-2 divide-y divide-line/70">
          {visible.map((athlete) => (
            <li key={athlete.slug}>
              <Link href={`/registrar/athletes/${athlete.slug}`} className="flex items-center gap-3 rounded-xl px-2 py-3 hover:bg-chalk">
                <Avatar name={fullName(athlete)} size="sm" />
                <span className="min-w-0 flex-1">
                  <span className="flex items-center gap-2">
                    <span className="truncate font-semibold">{fullName(athlete)}</span>
                    {athlete.verified && <VerifiedBadge compact />}
                  </span>
                  <span className="block truncate text-sm text-mute">
                    Age {athlete.age} · {athlete.district}
                    {athlete.sports[0] ? ` · ${SPORT_CONFIG[athlete.sports[0].sport].label}` : ''}
                    {athlete.organization ? ` · ${athlete.organization.name}` : ''}
                  </span>
                </span>
                <span className={cn('shrink-0 rounded-full px-2.5 py-0.5 text-xs font-semibold ring-1 ring-inset', STATUS_LABEL[athlete.status].tone)}>
                  {STATUS_LABEL[athlete.status].text}
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
      {limit && athletes.length > limit && (
        <Link href="/registrar" className={buttonClass('outline', 'sm', 'mt-4')}>See all {athletes.length} athletes</Link>
      )}
      {!limit && (
        <Link href="/registrar/new" className={buttonClass('primary', 'md', 'mt-5')}>
          <UserRoundPlus className="size-4" aria-hidden="true" />Register an athlete
        </Link>
      )}
    </div>
  );
}
