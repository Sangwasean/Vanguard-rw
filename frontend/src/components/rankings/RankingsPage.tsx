'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { BadgeCheck, ChevronDown, Info, LogIn, ShieldCheck, Trophy } from 'lucide-react';
import {
  AGE_GROUPS,
  formatRating,
  getRankings,
  getStatMetrics,
  type AgeGroup,
  type RankingTable,
  type StatMetricsReference,
} from '@/lib/api-rankings';
import { GEO } from '@/lib/geo';
import { apiRole, canViewTalent, useSession } from '@/lib/session';
import { SPORT_CONFIG, SPORT_KEYS } from '@/lib/sports';
import type { SportKey } from '@/lib/types';
import { buttonClass } from '@/lib/ui';
import { cn, fullName } from '@/lib/utils';
import { NoticeCard, PageHeader } from '@/components/layout/PageHeader';
import { SelectField } from '@/components/ui/SelectField';
import { Avatar } from '@/components/ui/Avatar';
import { VerifiedBadge } from '@/components/ui/VerifiedBadge';

const ALL = 'ALL';
const DISTRICTS = GEO.flatMap((province) => province.districts.map((district) => district.name)).sort();
const MEDAL: Record<number, string> = {
  1: 'bg-sun text-ink ring-sun',
  2: 'bg-slate-200 text-ink ring-slate-300',
  3: 'bg-amber-200 text-ink ring-amber-300',
};

/** National rankings by sport and age group, built only from registrar-recorded statistics. */
export function RankingsPage() {
  const params = useSearchParams();
  const { apiUser, accessToken, ready } = useSession();
  const initialSport = params.get('sport') as SportKey | null;

  const [sport, setSport] = useState<SportKey>(initialSport && SPORT_KEYS.includes(initialSport) ? initialSport : 'SOCCER');
  const [ageGroup, setAgeGroup] = useState<AgeGroup | typeof ALL>(ALL);
  const [gender, setGender] = useState<'MALE' | 'FEMALE' | typeof ALL>(ALL);
  const [district, setDistrict] = useState<string>(ALL);
  const [season, setSeason] = useState('');
  const [reference, setReference] = useState<StatMetricsReference | null>(null);
  const [table, setTable] = useState<RankingTable | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [retry, setRetry] = useState(0);

  const allowed = canViewTalent(apiUser);

  useEffect(() => {
    getStatMetrics().then((metrics) => {
      setReference(metrics);
      setSeason((current) => current || metrics.currentSeason);
    }).catch(() => setError('Could not load the ranking rules.'));
  }, []);

  useEffect(() => {
    if (!accessToken || !allowed || !season) return;
    let active = true;
    setLoading(true);
    setError('');
    getRankings(accessToken, {
      sport,
      ageGroup: ageGroup === ALL ? '' : ageGroup,
      gender: gender === ALL ? '' : gender,
      district: district === ALL ? '' : district,
      season,
    })
      .then((result) => { if (active) setTable(result); })
      .catch((cause) => { if (active) setError(cause instanceof Error ? cause.message : 'Could not load rankings.'); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [accessToken, allowed, sport, ageGroup, gender, district, season, retry]);

  if (!ready) return <div className="container-page py-10 text-mute" role="status">Loading…</div>;

  if (!apiUser) {
    return (
      <div className="container-page py-10">
        <NoticeCard icon={LogIn} title="Sign in to see rankings" actions={<Link href="/login" className={buttonClass('primary', 'md')}>Sign in</Link>}>
          Rankings are shown to approved scouts, coaches and clubs.
        </NoticeCard>
      </div>
    );
  }

  if (!allowed) {
    const role = apiRole(apiUser);
    return (
      <div className="container-page py-10">
        <NoticeCard
          icon={ShieldCheck}
          title={role === 'SCOUT' ? 'Get verified to see rankings' : 'Rankings are for scouts, coaches and clubs'}
          actions={role === 'SCOUT'
            ? <Link href="/scout/apply" className={buttonClass('primary', 'md')}>Scout verification</Link>
            : <Link href="/dashboard" className={buttonClass('primary', 'md')}>Back to dashboard</Link>}
        >
          {role === 'SCOUT'
            ? 'Once a Vanguard admin approves your application you can see rankings and athlete portfolios.'
            : 'Rankings protect young athletes, so only approved scouts, coaches and clubs can open them.'}
        </NoticeCard>
      </div>
    );
  }

  const definition = reference?.sports[sport];
  const seasons = reference ? Array.from({ length: 4 }, (_, index) => String(Number(reference.currentSeason) - index)) : [];
  const keyMetrics = definition?.metrics.slice(0, 3) ?? [];

  return (
    <div className="container-page py-8">
      <PageHeader icon={Trophy} title="Rankings" description="The top athletes in each sport and age group, ranked from statistics recorded by club registrars." />

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
        <SelectField id="rk-sport" label="Sport" value={sport} onValueChange={(value) => setSport(value as SportKey)} options={SPORT_KEYS.map((key) => ({ value: key, label: SPORT_CONFIG[key].label }))} />
        <SelectField id="rk-age" label="Age group" value={ageGroup} onValueChange={(value) => setAgeGroup(value as AgeGroup | typeof ALL)} options={[{ value: ALL, label: 'All ages' }, ...AGE_GROUPS.map((group) => ({ value: group, label: group }))]} />
        <SelectField id="rk-gender" label="Category" value={gender} onValueChange={(value) => setGender(value as typeof gender)} options={[{ value: ALL, label: 'All' }, { value: 'FEMALE', label: 'Girls and women' }, { value: 'MALE', label: 'Boys and men' }]} />
        <SelectField id="rk-district" label="District" value={district} onValueChange={setDistrict} options={[{ value: ALL, label: 'All of Rwanda' }, ...DISTRICTS.map((name) => ({ value: name, label: name }))]} />
        <SelectField id="rk-season" label="Season" value={season} onValueChange={setSeason} options={seasons.map((year) => ({ value: year, label: year }))} />
      </div>

      {definition && (
        <details className="group mt-4 rounded-2xl border border-line/70 bg-white p-4 text-sm shadow-card">
          <summary className="flex cursor-pointer list-none items-center gap-2 font-semibold">
            <Info className="size-4 text-pitch" aria-hidden="true" />
            How {SPORT_CONFIG[sport].label.toLowerCase()} rankings work
            <ChevronDown className="ml-auto size-4 transition-transform group-open:rotate-180" aria-hidden="true" />
          </summary>
          <p className="mt-2 text-mute">{definition.explanation}</p>
          <p className="mt-1 text-mute">Only statistics recorded by a club registrar count, and only for published profiles. Equal ratings share a rank. Age groups use the athlete’s age today.</p>
        </details>
      )}

      <section aria-labelledby="ranking-results" aria-busy={loading} className="mt-6">
        <h2 id="ranking-results" className="mb-3 text-sm font-medium text-mute" aria-live="polite">
          {loading && !table ? 'Loading rankings…' : table ? `${table.meta.total} ranked ${table.meta.total === 1 ? 'athlete' : 'athletes'} · ${table.meta.ratingLabel}` : ''}
        </h2>

        {error ? (
          <div role="alert" className="panel p-6 text-center">
            <p className="font-semibold text-danger">{error}</p>
            <button type="button" onClick={() => setRetry((count) => count + 1)} className={buttonClass('primary', 'md', 'mt-4')}>Try again</button>
          </div>
        ) : table && table.data.length === 0 ? (
          <div className="panel p-8 text-center">
            <p className="font-semibold">No ranked athletes for these filters yet.</p>
            <p className="mt-1 text-sm text-mute">Athletes appear once a registrar records enough {SPORT_CONFIG[sport].label.toLowerCase()} statistics for this season.</p>
          </div>
        ) : table ? (
          <ol className="space-y-3">
            {table.data.map((row) => (
              <li key={row.athlete.id}>
                <Link href={`/athletes/${row.athlete.slug}`} className="card flex flex-col gap-3 p-4 transition-shadow hover:shadow-lift sm:flex-row sm:items-center">
                  <div className="flex min-w-0 flex-1 items-center gap-3">
                    <span
                      aria-label={`Rank ${row.rank}`}
                      className={cn('flex size-11 shrink-0 items-center justify-center rounded-xl font-display text-lg font-extrabold ring-1', MEDAL[row.rank] ?? 'bg-chalk text-ink ring-line')}
                    >
                      {row.rank}
                    </span>
                    <Avatar name={fullName(row.athlete)} size="sm" />
                    <div className="min-w-0">
                      <p className="flex items-center gap-2 truncate font-bold">
                        {fullName(row.athlete)}
                        {row.athlete.verified && <VerifiedBadge compact />}
                      </p>
                      <p className="truncate text-sm text-mute">
                        Age {row.athlete.age} · {row.ageGroup} · {row.athlete.district}
                        {row.organization ? ` · ${row.organization.name}` : ''}
                      </p>
                    </div>
                  </div>
                  <dl className="grid grid-cols-4 gap-3 text-center sm:w-[26rem]">
                    {keyMetrics.map((metric) => (
                      <div key={metric.key}>
                        <dt className="text-[11px] leading-tight text-mute">{metric.label}</dt>
                        <dd className="font-semibold">{row.metrics[metric.key] ?? '–'}</dd>
                      </div>
                    ))}
                    <div className="rounded-lg bg-pitch-soft px-2 py-1">
                      <dt className="text-[11px] leading-tight text-pitch-dark">Rating</dt>
                      <dd className="font-display font-extrabold text-pitch-dark">{formatRating(row.rating, definition)}</dd>
                    </div>
                  </dl>
                </Link>
              </li>
            ))}
          </ol>
        ) : null}
      </section>

      <p className="mt-6 flex items-center gap-1.5 text-xs text-mute">
        <BadgeCheck className="size-4 text-pitch" aria-hidden="true" />
        Athletes under 18 show only the first letter of their last name. Contact goes through a request the family approves.
      </p>
    </div>
  );
}
