'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { BadgeCheck, Building2, CalendarCheck, CalendarDays, MapPin, Pencil, ShieldCheck, UserRound, Users } from 'lucide-react';
import { getOrganizerProfile, type OrganizerProfilePage } from '@/lib/api-organizers';
import { AuthApiError } from '@/lib/auth';
import { useSession } from '@/lib/session';
import { SPORT_CONFIG } from '@/lib/sports';
import { buttonClass } from '@/lib/ui';
import { formatDate } from '@/lib/utils';
import { Avatar } from '@/components/ui/Avatar';
import { EventCard } from '@/components/events/EventCard';
import { NoticeCard } from '@/components/layout/PageHeader';

/**
 * An event organiser's public profile with their upcoming events, so families can see who runs a camp or tryout
 * before registering a child. Emails and phone numbers are never shown.
 */
export function OrganizerProfileView({ organizerId }: { organizerId: string }) {
  const { accessToken, ready } = useSession();
  const [state, setState] = useState<OrganizerProfilePage | 'missing' | 'failed' | null>(null);

  useEffect(() => {
    if (!ready) return;
    let active = true;
    getOrganizerProfile(organizerId, accessToken)
      .then((page) => { if (active) setState(page); })
      .catch((cause) => { if (active) setState(cause instanceof AuthApiError && cause.status === 404 ? 'missing' : 'failed'); });
    return () => { active = false; };
  }, [ready, accessToken, organizerId]);

  if (state === null) return <p className="text-mute" role="status">Loading profile…</p>;

  if (state === 'missing') {
    return (
      <NoticeCard icon={UserRound} title="Organiser not found" actions={<Link href="/events" className={buttonClass('primary', 'md')}>Browse events</Link>}>
        This person is not an event organiser on Vanguard.
      </NoticeCard>
    );
  }

  if (state === 'failed') return <NoticeCard icon={UserRound} title="Could not load this profile">Refresh the page to try again.</NoticeCard>;

  const { profile, stats, upcoming } = state;

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <section className="card relative overflow-hidden p-6 sm:p-8">
        <div className="absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-lake via-pitch to-sun" aria-hidden="true" />
        <div className="flex flex-col gap-5 sm:flex-row sm:items-start">
          <Avatar name={profile.name} src={profile.avatarUrl} size="lg" />
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-2xl font-extrabold sm:text-3xl">{profile.name}</h1>
              <span className="inline-flex items-center gap-1 rounded-full bg-pitch-soft px-2.5 py-0.5 text-xs font-semibold text-pitch-dark ring-1 ring-pitch/20">
                <BadgeCheck className="size-3.5" aria-hidden="true" />Approved organiser
              </span>
            </div>
            <p className="mt-1 flex items-center gap-1.5 text-[15px] text-mute">
              <Building2 className="size-4 shrink-0" aria-hidden="true" />
              Event organiser{profile.organisation ? ` · ${profile.organisation}` : ''}
            </p>
            {profile.bio ? (
              <p className="mt-4 whitespace-pre-line text-[15px]">{profile.bio}</p>
            ) : (
              <p className="mt-4 text-sm text-mute">{profile.isMe ? 'Add a short bio so families know who runs your events.' : 'This organiser has not written a bio yet.'}</p>
            )}
          </div>
          {profile.isMe && (
            <Link href="/organizer/profile" className={buttonClass('outline', 'sm', 'shrink-0')}>
              <Pencil className="size-4" aria-hidden="true" />Edit profile
            </Link>
          )}
        </div>

        <dl className="mt-6 grid gap-3 text-sm sm:grid-cols-3">
          {[
            { icon: CalendarDays, label: 'Upcoming events', value: stats.upcomingCount },
            { icon: CalendarCheck, label: 'Events hosted', value: stats.eventsHosted },
            { icon: Users, label: 'Athletes registered', value: stats.athletesRegistered },
          ].map(({ icon: Icon, label, value }) => (
            <div key={label} className="rounded-xl bg-chalk p-3">
              <dt className="flex items-center gap-1.5 text-mute"><Icon className="size-4 text-pitch" aria-hidden="true" />{label}</dt>
              <dd className="mt-0.5 text-xl font-extrabold">{value}</dd>
            </div>
          ))}
        </dl>
      </section>

      <div className="grid gap-6 sm:grid-cols-2">
        <section className="panel p-5" aria-labelledby="org-sports-h">
          <h2 id="org-sports-h" className="font-bold">Sports</h2>
          {profile.sports.length ? (
            <ul className="mt-3 flex flex-wrap gap-2">
              {profile.sports.map((sport) => (
                <li key={sport} className="rounded-full bg-chalk px-3 py-1 text-sm font-semibold ring-1 ring-inset ring-line">{SPORT_CONFIG[sport].label}</li>
              ))}
            </ul>
          ) : <p className="mt-2 text-sm text-mute">Not listed.</p>}
        </section>
        <section className="panel p-5" aria-labelledby="org-districts-h">
          <h2 id="org-districts-h" className="flex items-center gap-1.5 font-bold"><MapPin className="size-4 text-pitch" aria-hidden="true" />Where they run events</h2>
          {profile.districts.length ? (
            <ul className="mt-3 flex flex-wrap gap-2">
              {profile.districts.map((district) => (
                <li key={district} className="rounded-full bg-chalk px-3 py-1 text-sm font-semibold ring-1 ring-inset ring-line">{district}</li>
              ))}
            </ul>
          ) : <p className="mt-2 text-sm text-mute">Not listed.</p>}
        </section>
      </div>

      <section aria-labelledby="org-upcoming-h">
        <h2 id="org-upcoming-h" className="mb-3 text-xl font-bold">Upcoming events</h2>
        {upcoming.length ? (
          <div className="grid gap-4 sm:grid-cols-2">{upcoming.map((event) => <EventCard key={event.id} event={event} />)}</div>
        ) : <p className="panel p-4 text-sm text-mute">No upcoming public events.</p>}
      </section>

      <p className="flex items-start gap-2 text-sm text-mute">
        <ShieldCheck className="mt-0.5 size-4 shrink-0 text-pitch" aria-hidden="true" />
        Vanguard administrators appoint every event organiser. Organisers see only what they need to run the event and check athletes in:
        never a family’s phone number or address.
        {profile.memberSince ? ` On Vanguard since ${formatDate(profile.memberSince)}.` : ''}
      </p>
    </div>
  );
}
