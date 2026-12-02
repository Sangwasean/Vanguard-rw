'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { Award, BadgeCheck, Building2, CalendarDays, Pencil, ShieldCheck, Timer, UserRound } from 'lucide-react';
import { getCoachProfile, COACH_TYPE_OPTIONS, type CoachProfile } from '@/lib/api-coaches';
import { AuthApiError } from '@/lib/auth';
import { ORG_TYPE_LABEL } from '@/lib/orgs';
import { useSession } from '@/lib/session';
import { SPORT_CONFIG } from '@/lib/sports';
import { buttonClass } from '@/lib/ui';
import { formatDate } from '@/lib/utils';
import { Avatar } from '@/components/ui/Avatar';
import { VerifiedBadge } from '@/components/ui/VerifiedBadge';
import { NoticeCard } from '@/components/layout/PageHeader';

/**
 * A coach's public profile: who they are and the clubs that added them to their staff. Emails and phone numbers are
 * never shown.
 */
export function CoachProfileView({ coachId }: { coachId: string }) {
  const { accessToken, ready } = useSession();
  const [state, setState] = useState<CoachProfile | 'missing' | 'failed' | null>(null);

  useEffect(() => {
    if (!accessToken) return;
    let active = true;
    getCoachProfile(accessToken, coachId)
      .then((profile) => { if (active) setState(profile); })
      .catch((cause) => { if (active) setState(cause instanceof AuthApiError && cause.status === 404 ? 'missing' : 'failed'); });
    return () => { active = false; };
  }, [accessToken, coachId]);

  if (!ready || (accessToken && state === null)) return <p className="text-mute" role="status">Loading profile…</p>;

  if (!accessToken) {
    return (
      <NoticeCard icon={UserRound} title="Sign in to see this coach" actions={<Link href="/login" className={buttonClass('primary', 'md')}>Sign in</Link>}>
        Coach profiles are visible to signed-in Vanguard members.
      </NoticeCard>
    );
  }

  if (state === 'missing') {
    return (
      <NoticeCard icon={UserRound} title="Coach not found" actions={<Link href="/orgs" className={buttonClass('primary', 'md')}>Browse clubs</Link>}>
        This person is not a coach at a club on Vanguard.
      </NoticeCard>
    );
  }

  if (state === 'failed' || state === null) {
    return <NoticeCard icon={UserRound} title="Could not load this profile">Refresh the page to try again.</NoticeCard>;
  }

  const profile = state;
  const onStaff = profile.clubs.length > 0;

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      {profile.isMe && !onStaff && (
        <p role="status" className="rounded-xl border border-sun bg-sun-soft/70 p-3 text-sm">
          This is a preview. Other members can see your profile once a club adds you to its staff.
        </p>
      )}

      <section className="card relative overflow-hidden p-6 sm:p-8">
        <div className="absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-pitch via-pitch to-sun" aria-hidden="true" />
        <div className="flex flex-col gap-5 sm:flex-row sm:items-start">
          <Avatar name={profile.name} size="lg" />
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-2xl font-extrabold sm:text-3xl">{profile.name}</h1>
              {onStaff && (
                <span className="inline-flex items-center gap-1 rounded-full bg-pitch-soft px-2.5 py-0.5 text-xs font-semibold text-pitch-dark ring-1 ring-pitch/20">
                  <BadgeCheck className="size-3.5" aria-hidden="true" />Club coach
                </span>
              )}
            </div>
            <p className="mt-1 text-[15px] text-mute">
              {profile.clubs[0] ? `${profile.clubs[0].title || 'Coach'} · ${profile.clubs[0].name}` : 'Coach'}
              {profile.clubs.length > 1 ? ` and ${profile.clubs.length - 1} more` : ''}
            </p>
            {profile.bio ? (
              <p className="mt-4 whitespace-pre-line text-[15px]">{profile.bio}</p>
            ) : (
              <p className="mt-4 text-sm text-mute">{profile.isMe ? 'Add a short bio so athletes and guardians know who you are.' : 'This coach has not written a bio yet.'}</p>
            )}
          </div>
          {profile.isMe && (
            <Link href="/coach/profile" className={buttonClass('outline', 'sm', 'shrink-0')}>
              <Pencil className="size-4" aria-hidden="true" />Edit profile
            </Link>
          )}
        </div>
      </section>

      <section className="panel p-5" aria-labelledby="coach-clubs-h">
        <h2 id="coach-clubs-h" className="flex items-center gap-1.5 font-bold"><Building2 className="size-4 text-pitch" aria-hidden="true" />Coaches at</h2>
        {onStaff ? (
          <ul className="mt-3 divide-y divide-line/70">
            {profile.clubs.map((club) => (
              <li key={club.slug} className="flex flex-wrap items-center justify-between gap-2 py-2.5">
                <span className="min-w-0">
                  <span className="flex items-center gap-2">
                    <Link href={`/orgs/${club.slug}`} className="truncate font-semibold hover:underline">{club.name}</Link>
                    {club.verified && <VerifiedBadge compact organisation />}
                  </span>
                  <span className="block text-sm text-mute">{ORG_TYPE_LABEL[club.type]} · {club.district}</span>
                </span>
                <span className="text-sm text-mute">
                  {club.title || 'Coach'}{club.since ? ` · since ${formatDate(club.since)}` : ''}
                </span>
              </li>
            ))}
          </ul>
        ) : <p className="mt-2 text-sm text-mute">Not on a club’s staff yet.</p>}
      </section>

      <div className="grid gap-6 sm:grid-cols-2">
        <section className="panel p-5" aria-labelledby="coach-sports-h">
          <h2 id="coach-sports-h" className="font-bold">Sports</h2>
          {profile.sports.length ? (
            <ul className="mt-3 flex flex-wrap gap-2">
              {profile.sports.map((sport) => (
                <li key={sport} className="rounded-full bg-chalk px-3 py-1 text-sm font-semibold ring-1 ring-inset ring-line">{SPORT_CONFIG[sport].label}</li>
              ))}
            </ul>
          ) : <p className="mt-2 text-sm text-mute">Not listed.</p>}
        </section>
        <section className="panel p-5" aria-labelledby="coach-exp-h">
          <h2 id="coach-exp-h" className="font-bold">Experience</h2>
          <dl className="mt-3 space-y-2 text-sm">
            <div className="flex items-start gap-2">
              <dt><Timer className="mt-0.5 size-4 text-pitch" aria-hidden="true" /><span className="sr-only">Years coaching</span></dt>
              <dd>{profile.yearsExperience !== null ? `${profile.yearsExperience} ${profile.yearsExperience === 1 ? 'year' : 'years'} coaching` : 'Years coaching not listed'}</dd>
            </div>
            <div className="flex items-start gap-2">
              <dt><Award className="mt-0.5 size-4 text-pitch" aria-hidden="true" /><span className="sr-only">Qualifications</span></dt>
              <dd>{profile.qualifications || 'Qualifications not listed'}</dd>
            </div>
            <div className="flex items-start gap-2">
              <dt><CalendarDays className="mt-0.5 size-4 text-pitch" aria-hidden="true" /><span className="sr-only">Member since</span></dt>
              <dd>{profile.memberSince ? `On Vanguard since ${formatDate(profile.memberSince)}` : 'On Vanguard'}</dd>
            </div>
          </dl>
        </section>
      </div>

      <section className="panel p-5" aria-labelledby="coach-roles-h">
        <h2 id="coach-roles-h" className="font-bold">Coaching roles</h2>
        {profile.coachingTypes.length ? (
          <ul className="mt-3 grid gap-3 sm:grid-cols-2">
            {profile.coachingTypes.map(({ sport, types }) => (
              <li key={sport} className="rounded-lg bg-chalk p-3">
                <p className="font-semibold">{SPORT_CONFIG[sport].label}</p>
                <p className="mt-1 text-sm text-mute">{types.map((type) => COACH_TYPE_OPTIONS[sport].find((option) => option.value === type)?.label ?? type).join(' · ')}</p>
              </li>
            ))}
          </ul>
        ) : <p className="mt-2 text-sm text-mute">No coaching roles listed.</p>}
      </section>

      <p className="flex items-start gap-2 text-sm text-mute">
        <ShieldCheck className="mt-0.5 size-4 shrink-0 text-pitch" aria-hidden="true" />
        Each club’s admin added this coach to their staff. Coaches list their own qualifications. Personal contact details are private.
        Athletes or their guardians approve requests before messaging opens.
      </p>
    </div>
  );
}
