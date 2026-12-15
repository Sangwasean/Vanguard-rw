'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { Building2, Medal } from 'lucide-react';
import { getMyOrganizations } from '@/lib/api-orgs';
import { categoryLabel, type RankSummary } from '@/lib/api-rankings';
import type { Org } from '@/lib/orgs';
import { apiRole, useSession } from '@/lib/session';
import { SPORT_CONFIG } from '@/lib/sports';
import { buttonClass } from '@/lib/ui';
import { cn } from '@/lib/utils';
import { NoticeCard } from '@/components/layout/PageHeader';
import { SelectField } from '@/components/ui/SelectField';

const SELECTED_CLUB_KEY = 'vanguard:club';

export interface ClubContext {
  token: string;
  org: Org;
  orgs: Org[];
  selectClub: (slug: string) => void;
  /** Reloads the clubs, e.g. after their details change. */
  reloadClubs: () => void;
}

/**
 * Loads the clubs the signed-in admin manages and hands the chosen one to its children. Admins of several clubs pick
 * one with the switcher; the choice is remembered on this device.
 */
export function ClubScope({ children, loading }: { children: (club: ClubContext) => React.ReactNode; loading?: React.ReactNode }) {
  const { accessToken, apiUser, ready } = useSession();
  const [orgs, setOrgs] = useState<Org[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [selected, setSelected] = useState<string | null>(null);
  const [reload, setReload] = useState(0);
  const isAdmin = apiRole(apiUser) === 'ORG_ADMIN';

  useEffect(() => {
    if (!accessToken || !isAdmin) return;
    let active = true;
    getMyOrganizations(accessToken)
      .then((list) => { if (active) { setOrgs(list); setFailed(false); } })
      .catch(() => { if (active) setFailed(true); });
    return () => { active = false; };
  }, [accessToken, isAdmin, reload]);

  const selectClub = useCallback((slug: string) => {
    setSelected(slug);
    try { localStorage.setItem(SELECTED_CLUB_KEY, slug); } catch { /* the choice lasts for this visit */ }
  }, []);
  const reloadClubs = useCallback(() => setReload((count) => count + 1), []);

  if (!ready) return <>{loading ?? <ClubSkeleton />}</>;
  if (!accessToken) {
    return <NoticeCard icon={Building2} title="Sign in to manage your club" actions={<Link href="/login" className={buttonClass('primary', 'md')}>Sign in</Link>}>Club and academy admins manage their athletes and staff here.</NoticeCard>;
  }
  if (!isAdmin) {
    return <NoticeCard icon={Building2} title="For club and academy admins">This page is for the people who run a club or academy on Vanguard.</NoticeCard>;
  }
  if (failed) {
    return (
      <NoticeCard icon={Building2} title="Your clubs could not be loaded" actions={<button type="button" onClick={reloadClubs} className={buttonClass('primary', 'md')}>Try again</button>}>
        Check your connection and try again.
      </NoticeCard>
    );
  }
  if (!orgs) return <>{loading ?? <ClubSkeleton />}</>;
  if (orgs.length === 0) {
    return (
      <NoticeCard icon={Building2} title="No club is linked to your account yet" actions={<Link href="/contact" className={buttonClass('primary', 'md')}>Contact Vanguard</Link>}>
        A Vanguard administrator links clubs and academies to their admins. Send us your club&apos;s details to get set up.
      </NoticeCard>
    );
  }

  let stored: string | null = null;
  try { stored = localStorage.getItem(SELECTED_CLUB_KEY); } catch { /* storage unavailable */ }
  const org = orgs.find((item) => item.slug === selected) ?? orgs.find((item) => item.slug === stored) ?? orgs[0];

  return <>{children({ token: accessToken, org, orgs, selectClub, reloadClubs })}</>;
}

/** Lets an admin of several clubs choose which one they are working on. Renders nothing for a single club. */
export function ClubSwitcher({ club, className }: { club: ClubContext; className?: string }) {
  if (club.orgs.length < 2) return null;
  return (
    <div className={cn('w-full sm:w-72', className)}>
      <SelectField id="club-switcher" ariaLabel="Choose a club" value={club.org.slug} onValueChange={club.selectClub}
        options={club.orgs.map((org) => ({ value: org.slug, label: org.name }))} />
    </div>
  );
}

function ClubSkeleton() {
  return (
    <div className="space-y-4" aria-busy="true" aria-label="Loading your club">
      <div className="card h-36 animate-pulse bg-line/30" />
      <div className="grid gap-4 md:grid-cols-3">
        {[0, 1, 2].map((item) => <div key={item} className="card h-24 animate-pulse bg-line/30" />)}
      </div>
    </div>
  );
}

/** "3 days ago" style times for activity lists, falling back to a date after a month. */
export function relativeTime(iso: string, now = Date.now()): string {
  const seconds = Math.round((now - new Date(iso).getTime()) / 1000);
  if (seconds < 0) {
    const ahead = -seconds;
    if (ahead < 3600) return 'within the hour';
    if (ahead < 86400) return `in ${Math.round(ahead / 3600)} h`;
    const days = Math.round(ahead / 86400);
    return days === 1 ? 'tomorrow' : `in ${days} days`;
  }
  if (seconds < 60) return 'just now';
  if (seconds < 3600) return `${Math.floor(seconds / 60)} min ago`;
  if (seconds < 86400) return `${Math.floor(seconds / 3600)} h ago`;
  const days = Math.floor(seconds / 86400);
  if (days === 1) return 'yesterday';
  if (days < 30) return `${days} days ago`;
  return new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }).format(new Date(iso));
}

/** A national rank as a compact pill: "#3 of 40 · Soccer · U16 Boys". */
export function RankPill({ rank, className }: { rank: RankSummary; className?: string }) {
  const podium = rank.rank <= 3;
  return (
    <span className={cn('inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-semibold ring-1 ring-inset',
      podium ? 'bg-sun-soft text-ink ring-sun' : 'bg-pitch-soft text-pitch-dark ring-pitch/20', className)}
      title={`National rank in ${SPORT_CONFIG[rank.sport].label}, ${categoryLabel(rank.ageGroup, rank.gender)}, ${rank.season} season`}>
      {podium && <Medal className="size-3.5 text-[#8a6500]" aria-hidden="true" />}
      #{rank.rank}<span className="font-normal text-ink/60">of {rank.total}</span> · {SPORT_CONFIG[rank.sport].label}
    </span>
  );
}
