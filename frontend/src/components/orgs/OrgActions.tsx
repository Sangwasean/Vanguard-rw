'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { Check, Heart, LayoutDashboard } from 'lucide-react';
import { getMyAthleteProfiles } from '@/lib/api';
import { getFollowedOrganizations, getMyOrganizations, getMyRosterInvites, requestToJoin, setFollowing, type RosterEntry } from '@/lib/api-orgs';
import type { Org } from '@/lib/orgs';
import { apiRole, useSession } from '@/lib/session';
import type { AthleteProfile } from '@/lib/types';
import { buttonClass } from '@/lib/ui';
import { fullName } from '@/lib/utils';
import { SelectField } from '@/components/ui/SelectField';
import { CoachJoinCard } from '@/components/coach/CoachJoinCard';

/** Follow, ask to join (guardians and coaches) and manage (this organization's admins), all against the API. */
export function OrgActions({ org }: { org: Pick<Org, 'slug' | 'name' | 'type' | 'followers'> }) {
  const { apiUser, accessToken, ready } = useSession();
  const role = apiRole(apiUser);
  const [following, setFollowingState] = useState(false);
  const [followers, setFollowers] = useState(org.followers);
  const [followBusy, setFollowBusy] = useState(false);
  const [isMine, setIsMine] = useState(false);
  const [athletes, setAthletes] = useState<AthleteProfile[] | null>(null);
  const [members, setMembers] = useState<RosterEntry[]>([]);
  const [joinLoadFailed, setJoinLoadFailed] = useState(false);
  const [athleteSlug, setAthleteSlug] = useState('');
  const [joinBusy, setJoinBusy] = useState(false);
  const [sent, setSent] = useState('');
  const [error, setError] = useState('');

  const canJoin = (role === 'GUARDIAN' || role === 'ATHLETE') && org.type !== 'FEDERATION';

  useEffect(() => {
    if (!accessToken) return;
    let active = true;
    getFollowedOrganizations(accessToken)
      .then((slugs) => {
        if (active) setFollowingState(slugs.includes(org.slug));
      })
      .catch(() => { /* following state stays off */ });
    if (role === 'ORG_ADMIN' || role === 'SUPER_ADMIN') {
      getMyOrganizations(accessToken)
        .then((orgs) => {
          if (active) setIsMine(orgs.some((o) => o.slug === org.slug));
        })
        .catch(() => { /* not shown */ });
    }
    if (canJoin) {
      Promise.all([getMyAthleteProfiles(accessToken), getMyRosterInvites(accessToken)])
        .then(([list, entries]) => {
          if (!active) return;
          const confirmed = entries.filter((entry) => entry.organization?.slug === org.slug && entry.status === 'CONFIRMED');
          setMembers(confirmed);
          setAthletes(list.filter((athlete) => athlete.published && !confirmed.some((entry) => entry.athlete.slug === athlete.slug)));
          setJoinLoadFailed(false);
        })
        .catch(() => {
          if (active) setJoinLoadFailed(true);
        });
    }
    return () => {
      active = false;
    };
  }, [accessToken, role, canJoin, org.slug]);

  if (!ready) return <div className="panel h-32 animate-pulse bg-line" aria-busy="true" />;

  async function toggleFollow() {
    if (!accessToken || followBusy) return;
    setFollowBusy(true);
    setError('');
    try {
      const state = await setFollowing(accessToken, org.slug, !following);
      setFollowingState(state.following);
      setFollowers(state.followers);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not update following. Try again.');
    } finally {
      setFollowBusy(false);
    }
  }

  async function sendJoinRequest(event: React.FormEvent) {
    event.preventDefault();
    const athlete = athletes?.find((a) => a.slug === athleteSlug);
    if (!accessToken || !athlete || joinBusy) return;
    setJoinBusy(true);
    setError('');
    try {
      await requestToJoin(accessToken, org.slug, athlete.slug);
      setSent(athlete.firstName);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not send the request. Try again.');
    } finally {
      setJoinBusy(false);
    }
  }

  return (
    <div className="space-y-4">
      <div className="panel p-4">
        {accessToken ? (
          <button type="button" disabled={followBusy} onClick={() => void toggleFollow()} aria-pressed={following} className={buttonClass(following ? 'sun' : 'primary', 'md', 'w-full')}>
            {following ? <Check className="h-4 w-4" aria-hidden="true" /> : <Heart className="h-4 w-4" aria-hidden="true" />}
            {following ? 'Following' : 'Follow'}
          </button>
        ) : (
          <Link href="/login" className={buttonClass('primary', 'md', 'w-full')}>
            <Heart className="h-4 w-4" aria-hidden="true" />Sign in to follow
          </Link>
        )}
        <p className="mt-2 text-center text-xs text-mute">{followers} {followers === 1 ? 'follower' : 'followers'}. Followers see this organisation’s announcements.</p>
      </div>

      {canJoin && members.length > 0 && (
        <p role="status" className="panel flex items-center gap-2 p-4 text-sm font-semibold text-pitch-dark">
          <Check className="h-4 w-4" aria-hidden="true" />
          {role === 'ATHLETE' ? `You’re a member of ${org.name}.` : `Already on the roster: ${members.map((entry) => fullName(entry.athlete)).join(', ')}.`}
        </p>
      )}

      {canJoin && joinLoadFailed && <p role="alert" className="panel p-4 text-sm text-danger">Could not check your roster membership. Refresh the page to try again.</p>}

      {canJoin && !joinLoadFailed && athletes === null && <p role="status" className="panel p-4 text-sm text-mute">Checking roster membership…</p>}

      {canJoin && !joinLoadFailed && athletes !== null && !(members.length > 0 && (role === 'ATHLETE' || athletes.length === 0)) && (
        <section className="panel p-4" aria-labelledby="join-h">
          <h2 id="join-h" className="text-lg font-bold">Ask to join</h2>
          {sent ? (
            <p role="status" className="mt-2 rounded-lg bg-pitch-soft p-3 text-sm">
              Request sent for {sent}. {org.name} decides, and you can follow it on your dashboard.
            </p>
          ) : athletes.length === 0 ? (
            <p className="mt-2 text-sm text-mute">
              Publish an athlete profile first. <Link href="/dashboard?add=athlete" className="font-semibold text-lake underline">Create a profile</Link>
            </p>
          ) : (
            <form onSubmit={(e) => void sendJoinRequest(e)} className="mt-2 space-y-3">
              <SelectField
                id="join-athlete"
                label="Which athlete?"
                placeholder="Select an athlete"
                value={athleteSlug}
                onValueChange={setAthleteSlug}
                required
                options={athletes.map((a) => ({ value: a.slug, label: `${fullName(a)}, age ${a.age}` }))}
              />
              <button type="submit" disabled={!athleteSlug || joinBusy} className={buttonClass('primary', 'md', 'w-full')}>
                {joinBusy ? 'Sending…' : 'Send request'}
              </button>
              <p className="text-xs text-mute">The athlete appears on the public roster only after {org.name} accepts.</p>
            </form>
          )}
        </section>
      )}

      {role === 'COACH' && accessToken && <CoachJoinCard token={accessToken} org={{ slug: org.slug, name: org.name }} />}

      {error && <p role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-danger">{error}</p>}

      {isMine && (
        <div className="panel p-4">
          <p className="text-sm font-semibold">You manage this page</p>
          <div className="mt-2 flex flex-col gap-2">
            <Link href="/dashboard" className={buttonClass('outline', 'md')}><LayoutDashboard className="h-4 w-4" aria-hidden="true" />Open dashboard</Link>
            <Link href="/events/new" className={buttonClass('outline', 'md')}>Create an event</Link>
          </div>
        </div>
      )}
    </div>
  );
}
