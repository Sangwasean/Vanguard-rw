'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { BadgeCheck, Building2, CalendarDays, MapPin, Pencil, ShieldCheck, UserRound } from 'lucide-react';
import { getScoutProfile, type ScoutProfile } from '@/lib/api-coaches';
import { SCOUT_ROLE_LABEL } from '@/lib/api-scouts';
import { AuthApiError } from '@/lib/auth';
import { useSession } from '@/lib/session';
import { SPORT_CONFIG } from '@/lib/sports';
import { buttonClass } from '@/lib/ui';
import { formatDate } from '@/lib/utils';
import { Avatar } from '@/components/ui/Avatar';
import { NoticeCard } from '@/components/layout/PageHeader';

/**
 * A scout's public profile, so a family can see who is asking to contact their child. Phone numbers, emails and
 * references are never shown.
 */
export function ScoutProfileView({ scoutId }: { scoutId: string }) {
  const { accessToken, ready } = useSession();
  const [state, setState] = useState<ScoutProfile | 'missing' | 'failed' | null>(null);

  useEffect(() => {
    if (!accessToken) return;
    let active = true;
    getScoutProfile(accessToken, scoutId)
      .then((profile) => { if (active) setState(profile); })
      .catch((cause) => { if (active) setState(cause instanceof AuthApiError && cause.status === 404 ? 'missing' : 'failed'); });
    return () => { active = false; };
  }, [accessToken, scoutId]);

  if (!ready || (accessToken && state === null)) return <p className="text-mute" role="status">Loading profile…</p>;

  if (!accessToken) {
    return (
      <NoticeCard icon={UserRound} title="Sign in to see this scout" actions={<Link href="/login" className={buttonClass('primary', 'md')}>Sign in</Link>}>
        Scout profiles are visible to signed-in Vanguard members.
      </NoticeCard>
    );
  }

  if (state === 'missing') {
    return (
      <NoticeCard icon={UserRound} title="Scout not found" actions={<Link href="/dashboard" className={buttonClass('primary', 'md')}>Back to dashboard</Link>}>
        This person is not an approved scout on Vanguard. Do not share your child’s details with them outside Vanguard.
      </NoticeCard>
    );
  }

  if (state === 'failed' || state === null) {
    return <NoticeCard icon={UserRound} title="Could not load this profile">Refresh the page to try again.</NoticeCard>;
  }

  const profile = state;

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      {profile.isMe && !profile.verified && (
        <p role="status" className="rounded-xl border border-sun bg-sun-soft/70 p-3 text-sm">
          This is a preview. Families can see your profile once an administrator approves your application.
        </p>
      )}

      <section className="card relative overflow-hidden p-6 sm:p-8">
        <div className="absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-pitch via-pitch to-sun" aria-hidden="true" />
        <div className="flex flex-col gap-5 sm:flex-row sm:items-start">
          <Avatar name={profile.name} src={profile.avatarUrl} size="lg" />
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-2xl font-extrabold sm:text-3xl">{profile.name}</h1>
              {profile.verified && (
                <span className="inline-flex items-center gap-1 rounded-full bg-pitch-soft px-2.5 py-0.5 text-xs font-semibold text-pitch-dark ring-1 ring-pitch/20">
                  <BadgeCheck className="size-3.5" aria-hidden="true" />Approved scout
                </span>
              )}
            </div>
            <p className="mt-1 flex items-center gap-1.5 text-[15px] text-mute">
              <Building2 className="size-4 shrink-0" aria-hidden="true" />
              {SCOUT_ROLE_LABEL[profile.title]} · {profile.organisation}
            </p>
            {profile.bio ? (
              <p className="mt-4 whitespace-pre-line text-[15px]">{profile.bio}</p>
            ) : (
              <p className="mt-4 text-sm text-mute">{profile.isMe ? 'Add a short bio so families know who you are.' : 'This scout has not written a bio yet.'}</p>
            )}
          </div>
          {profile.isMe && (
            <Link href="/scout/profile" className={buttonClass('outline', 'sm', 'shrink-0')}>
              <Pencil className="size-4" aria-hidden="true" />Edit profile
            </Link>
          )}
        </div>
      </section>

      <div className="grid gap-6 sm:grid-cols-2">
        <section className="panel p-5" aria-labelledby="scout-sports-h">
          <h2 id="scout-sports-h" className="font-bold">Sports</h2>
          {profile.sports.length ? (
            <ul className="mt-3 flex flex-wrap gap-2">
              {profile.sports.map((sport) => (
                <li key={sport} className="rounded-full bg-chalk px-3 py-1 text-sm font-semibold ring-1 ring-inset ring-line">{SPORT_CONFIG[sport].label}</li>
              ))}
            </ul>
          ) : <p className="mt-2 text-sm text-mute">Not listed.</p>}
        </section>
        <section className="panel p-5" aria-labelledby="scout-districts-h">
          <h2 id="scout-districts-h" className="flex items-center gap-1.5 font-bold"><MapPin className="size-4 text-pitch" aria-hidden="true" />Districts covered</h2>
          {profile.districts.length ? (
            <ul className="mt-3 flex flex-wrap gap-2">
              {profile.districts.map((district) => (
                <li key={district} className="rounded-full bg-chalk px-3 py-1 text-sm font-semibold ring-1 ring-inset ring-line">{district}</li>
              ))}
            </ul>
          ) : <p className="mt-2 text-sm text-mute">Not listed.</p>}
        </section>
      </div>

      <section className="panel p-5" aria-labelledby="scout-trust-h">
        <h2 id="scout-trust-h" className="flex items-center gap-1.5 font-bold"><ShieldCheck className="size-4 text-pitch" aria-hidden="true" />Trust and safety</h2>
        <dl className="mt-3 grid gap-3 text-sm sm:grid-cols-3">
          <div className="rounded-xl bg-chalk p-3">
            <dt className="text-mute">Approved by Vanguard</dt>
            <dd className="mt-0.5 font-semibold">{profile.verifiedSince ? formatDate(profile.verifiedSince) : 'Not yet'}</dd>
          </div>
          <div className="rounded-xl bg-chalk p-3">
            <dt className="text-mute">Member since</dt>
            <dd className="mt-0.5 flex items-center gap-1.5 font-semibold"><CalendarDays className="size-3.5" aria-hidden="true" />{profile.memberSince ? formatDate(profile.memberSince) : '—'}</dd>
          </div>
          <div className="rounded-xl bg-chalk p-3">
            <dt className="text-mute">Requests families approved</dt>
            <dd className="mt-0.5 font-semibold">{profile.approvedContactRequests}</dd>
          </div>
        </dl>
        <p className="mt-4 text-sm text-mute">
          An administrator checked this scout’s organisation and reference before approving them. Vanguard never shares a family’s
          phone number or address, and scouts can only message you after you approve a request. You can decline any request or close
          a conversation at any time.
        </p>
      </section>
    </div>
  );
}
