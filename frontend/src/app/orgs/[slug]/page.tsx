import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { Calendar, Clock, Dumbbell, Mail, MapPin, Users } from 'lucide-react';
import { fetchPublicEvents } from '@/lib/api-events';
import { API_BASE_URL } from '@/lib/auth';
import { ORG_TYPE_LABEL, getOrg, orgRoster, orgRosterCount } from '@/lib/orgs';
import { SPORT_CONFIG } from '@/lib/sports';
import { formatDate, fullName } from '@/lib/utils';
import { Avatar } from '@/components/ui/Avatar';
import { Chip } from '@/components/ui/Chip';
import { PitchLines } from '@/components/ui/PitchLines';
import { VerifiedBadge } from '@/components/ui/VerifiedBadge';
import { EventCard } from '@/components/events/EventCard';
import { OrgActions } from '@/components/orgs/OrgActions';

type Props = { params: Promise<{ slug: string }> };

export const dynamic = 'force-dynamic';

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const serverApiUrl = process.env.INTERNAL_API_URL?.trim() || API_BASE_URL;
  const o = await getOrg(slug, serverApiUrl);
  return o ? { title: o.name, description: o.description } : { title: 'Organisation not found' };
}

export default async function OrgPage({ params }: Props) {
  const { slug } = await params;
  const serverApiUrl = process.env.INTERNAL_API_URL?.trim() || API_BASE_URL;
  const org = await getOrg(slug, serverApiUrl);
  if (!org) notFound();
  const hosted = await fetchPublicEvents({ organization: org.slug }, serverApiUrl);
  const roster = orgRoster(org);

  return (
    <>
      <section className="relative overflow-hidden bg-gradient-to-br from-pitch-dark via-ink to-ink text-white">
        <PitchLines className="pointer-events-none absolute inset-0 h-full w-full text-white/[0.07]" />
        <div className="container-page relative flex flex-col gap-5 py-8 sm:flex-row sm:items-end md:py-12">
          <span className="w-fit rounded-full bg-white/10 p-1.5 ring-1 ring-white/25"><Avatar name={org.name} size="xl" /></span>
          <div className="min-w-0 flex-1">
            <div className="mb-2 flex flex-wrap items-center gap-2">
              {org.verified ? <VerifiedBadge organisation /> : <Chip tone="dark">Verification in progress</Chip>}
              <Chip tone="dark">{ORG_TYPE_LABEL[org.type]}</Chip>
              {org.sports.map((s) => <Chip key={s} tone="dark">{SPORT_CONFIG[s].label}</Chip>)}
            </div>
            <h1 className="text-4xl font-extrabold leading-none sm:text-5xl">{org.name}</h1>
            <p className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-white/80">
              <span className="inline-flex items-center gap-1"><MapPin className="h-4 w-4" aria-hidden="true" />{org.sector}, {org.district}, {org.province}, {org.country}</span>
              {org.founded ? <span>Since {org.founded}</span> : null}
            </p>
          </div>
        </div>
      </section>

      <div className="container-page grid gap-8 py-6 pb-10 lg:grid-cols-[1fr_320px]">
        <div className="min-w-0 space-y-8">
          <section aria-labelledby="about-h">
            <h2 id="about-h" className="mb-2 text-xl font-bold">About</h2>
            <p className="max-w-prose leading-relaxed">{org.description}</p>
            <dl className="panel mt-4 grid gap-4 p-4 sm:grid-cols-2">
              {org.type === 'ACADEMY' && org.ageGroups.length > 0 && <div className="flex gap-3"><Users className="mt-0.5 h-5 w-5 shrink-0 text-pitch" aria-hidden="true" /><div><dt className="text-xs text-mute">Age groups</dt><dd className="font-semibold">{org.ageGroups.join(', ')}</dd></div></div>}
              {org.type !== 'FEDERATION' && <div><dt className="text-xs text-mute">Coaches / players</dt><dd className="font-semibold">{org.coaches?.length ?? 0} coaches · {orgRosterCount(org)} players</dd></div>}
              <div className="flex gap-3"><Clock className="mt-0.5 h-5 w-5 shrink-0 text-pitch" aria-hidden="true" /><div><dt className="text-xs text-mute">Training</dt><dd className="font-semibold">{org.schedule}</dd></div></div>
              <div className="flex gap-3"><Dumbbell className="mt-0.5 h-5 w-5 shrink-0 text-pitch" aria-hidden="true" /><div><dt className="text-xs text-mute">Facilities</dt><dd className="font-semibold">{org.facilities}</dd></div></div>
              <div className="flex gap-3"><Calendar className="mt-0.5 h-5 w-5 shrink-0 text-pitch" aria-hidden="true" /><div><dt className="text-xs text-mute">Events</dt><dd className="font-semibold">{hosted.length} upcoming</dd></div></div>
              {org.contactEmail && <div className="flex gap-3"><Mail className="mt-0.5 h-5 w-5 shrink-0 text-pitch" aria-hidden="true" /><div><dt className="text-xs text-mute">Organisation email</dt><dd className="font-semibold"><a href={`mailto:${org.contactEmail}`} className="hover:underline">{org.contactEmail}</a></dd></div></div>}
              {org.affiliation && <div><dt className="text-xs text-mute">Federation / affiliation</dt><dd className="font-semibold">{org.affiliation}</dd></div>}
              {org.licenseNumber && <div><dt className="text-xs text-mute">Licence</dt><dd className="font-semibold">{org.licenseNumber}</dd></div>}
            </dl>
          </section>

          <section aria-labelledby="events-h">
            <h2 id="events-h" className="mb-3 text-xl font-bold">Upcoming events</h2>
            {hosted.length === 0 ? (
              <p className="panel p-4 text-sm text-mute">No events scheduled right now. Follow this page to hear when one is posted.</p>
            ) : (
              <div className="grid gap-4 sm:grid-cols-2">{hosted.map((e) => <EventCard key={e.id} event={e} />)}</div>
            )}
          </section>

          <section aria-labelledby="news-h">
            <h2 id="news-h" className="mb-3 text-xl font-bold">Announcements</h2>
            {org.announcements.length === 0 ? (
              <p className="panel p-4 text-sm text-mute">No announcements yet.</p>
            ) : (
              <ul className="space-y-3">
                {org.announcements.map((a) => (
                  <li key={a.id} className="panel p-4">
                    <p className="leading-relaxed">{a.body}</p>
                    <p className="mt-1 text-xs text-mute"><time dateTime={a.date}>{formatDate(a.date)}</time></p>
                  </li>
                ))}
              </ul>
            )}
          </section>

          {org.coaches && org.coaches.length > 0 && (
            <section aria-labelledby="coaches-h">
              <h2 id="coaches-h" className="mb-3 text-xl font-bold">Coaches</h2>
              <ul className="grid gap-3 sm:grid-cols-2">
                {org.coaches.map((coach) => (
                  <li key={coach.id} className="panel flex items-center gap-3 p-3">
                    <Avatar name={coach.name} src={coach.avatarUrl} size="sm" />
                    <div className="min-w-0">
                      <Link href={`/coaches/${coach.id}`} className="block truncate font-semibold hover:underline">{coach.name}</Link>
                      <p className="truncate text-xs text-mute">{coach.title || 'Coach'}</p>
                    </div>
                  </li>
                ))}
              </ul>
            </section>
          )}

          {org.type !== 'FEDERATION' && (
            <section aria-labelledby="roster-h">
              <h2 id="roster-h" className="mb-1 text-xl font-bold">Athletes</h2>
              <p className="mb-3 text-sm text-mute">This roster shows confirmed members. Portfolios open for signed-in scouts, coaches and clubs.</p>
              {roster.length === 0 ? (
                <p className="panel p-4 text-sm text-mute">No athletes are listed yet.</p>
              ) : (
                <ul className="grid gap-3 sm:grid-cols-2">
                  {roster.map((a) => (
                    <li key={a.id} className="panel flex items-center gap-3 p-3">
                      <Avatar name={fullName(a)} size="sm" />
                      <div className="min-w-0 flex-1">
                        <Link href={`/athletes/${a.slug}`} className="block truncate font-semibold hover:underline">{fullName(a)}</Link>
                        <p className="text-xs text-mute">Age {a.age}, {a.sports.map((s) => SPORT_CONFIG[s].label).join(', ')}</p>
                      </div>
                      {a.verified && <VerifiedBadge compact />}
                    </li>
                  ))}
                </ul>
              )}
            </section>
          )}
        </div>

        <aside>
          <OrgActions org={{ slug: org.slug, name: org.name, type: org.type, followers: org.followers }} />
          <p className="mt-4 text-xs text-mute">Phone numbers and addresses are not shown. Verified coaches and scouts contact organisations through Vanguard messages.</p>
        </aside>
      </div>
    </>
  );
}
