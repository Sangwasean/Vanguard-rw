import type { Metadata } from 'next';
import Link from 'next/link';
import Image from 'next/image';
import { ArrowRight, ArrowUpRight, CheckCircle2, ShieldCheck } from 'lucide-react';
import { FaqSection } from '@/components/home/FaqSection';
import { FAQ_ENTRIES } from '@/lib/faq';
import { ProfileExampleCard } from '@/components/home/ProfileExampleCard';
import { HomeProfileLink } from '@/components/layout/HomeProfileLink';
import { getPublicEvents, getPublicOrganizations, getPublicStats, type PublicStats } from '@/lib/api-public';
import { EVENT_TYPE_LABEL } from '@/lib/events';
import { SPORT_CONFIG, SPORT_KEYS } from '@/lib/sports';
import { formatDate, formatRwf } from '@/lib/utils';
import styles from './home.module.css';

export const metadata: Metadata = {
  description:
    'Youth sports in Rwanda: find tryouts, clubs, and verified athlete profiles.',
};

const dateParts = new Intl.DateTimeFormat('en-GB', {
  timeZone: 'Africa/Kigali',
  day: '2-digit',
  month: 'short',
});

const faqSchema = {
  '@context': 'https://schema.org',
  '@type': 'FAQPage',
  mainEntity: FAQ_ENTRIES.map((entry) => ({
    '@type': 'Question',
    name: entry.question,
    acceptedAnswer: {
      '@type': 'Answer',
      text: `${entry.summary} ${entry.details.join(' ')}`,
    },
  })),
};

/** Re-read real listings from the API at most once a minute. */
export const revalidate = 60;

const STAT_LABELS: { key: keyof PublicStats; label: string }[] = [
  { key: 'athletes', label: 'Athlete profiles' },
  { key: 'verifiedAthletes', label: 'ID-verified athletes' },
  { key: 'organizations', label: 'Clubs and academies' },
  { key: 'upcomingEvents', label: 'Upcoming events' },
  { key: 'districts', label: 'Districts represented' },
];

export default async function HomePage() {
  const [stats, events, orgs] = await Promise.all([getPublicStats(), getPublicEvents(), getPublicOrganizations()]);
  const featuredEvents = [...(events ?? [])]
    .filter((event) => Date.parse(event.startsAt) >= Date.now())
    .sort((a, b) => Date.parse(a.startsAt) - Date.parse(b.startsAt))
    .slice(0, 3);
  const featuredClubs = (orgs ?? [])
    .filter((org) => org.type === 'ACADEMY' || org.type === 'CLUB')
    .slice(0, 4);

  return (
    <div className={styles.home}>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(faqSchema) }}
      />

      <section className={styles.hero} aria-labelledby="home-title">
        <div className={styles.heroPhoto}>
          <Image
            src="/community-pitch.webp"
            alt="Three footballers practising on a grass pitch with Kigali's hills in the distance"
            fill
            preload
            sizes="(min-width: 900px) 61vw, 100vw"
            className="object-cover object-[64%_55%]"
          />
        </div>
        <div className="container-page relative">
          <div className={styles.heroCopy}>
            <p className="flex items-center gap-3 text-sm font-bold text-sun">
              <span aria-hidden="true" className="h-0.5 w-7 bg-current" />
              Youth sport · Rwanda
            </p>
            <h1 id="home-title" className={styles.heroTitle}>
              Find your place<br className="hidden sm:block" /> in the game.
            </h1>
            <p className="mt-5 max-w-[34ch] text-base leading-relaxed text-pitch-soft sm:text-lg">
              Tryouts, training clubs, and verified athlete profiles across Rwanda.
            </p>
            <div className="mt-7 flex flex-wrap items-center gap-x-5 gap-y-2">
              <Link href="/events" className={styles.heroAction}>
                Explore events <ArrowRight size={19} aria-hidden="true" />
              </Link>
              <HomeProfileLink className={styles.heroSecondary} label="Start a profile" />
            </div>
          </div>
        </div>
      </section>

      <nav className="border-b border-line bg-white" aria-label="Find athletes by sport">
        <div className="container-page flex flex-wrap items-center gap-x-6 py-3 lg:flex-nowrap">
          <p className="shrink-0 py-2 font-display text-lg font-extrabold text-pitch-dark">
            Browse by sport
          </p>
          <ul className="flex w-full flex-wrap items-center gap-x-5 lg:w-auto lg:gap-x-6">
            {SPORT_KEYS.map((sport) => (
              <li key={sport}>
                <Link href={`/scout?sport=${sport}`} className={styles.sportLink}>
                  {SPORT_CONFIG[sport].label}
                </Link>
              </li>
            ))}
          </ul>
        </div>
      </nav>

      {stats && (
        <section className="border-b border-line bg-white" aria-labelledby="stats-heading">
          <h2 id="stats-heading" className="sr-only">Vanguard in numbers</h2>
          <dl className="container-page grid grid-cols-2 gap-x-6 gap-y-4 py-6 sm:grid-cols-3 lg:grid-cols-5">
            {STAT_LABELS.map(({ key, label }) => (
              <div key={key}>
                <dt className="text-xs font-semibold text-mute">{label}</dt>
                <dd className="font-display text-2xl font-extrabold text-pitch-dark">
                  {new Intl.NumberFormat('en-US').format(stats[key])}
                </dd>
              </div>
            ))}
          </dl>
        </section>
      )}

      <div className="container-page grid gap-12 py-12 sm:py-16 lg:grid-cols-[minmax(0,1.55fr)_minmax(0,1fr)] lg:gap-12 lg:py-20">
        <section aria-labelledby="events-heading">
          <h2 id="events-heading" className={styles.sectionTitle}>
            Tryouts, camps and clinics
          </h2>
          <ul className="mt-6 divide-y divide-line border-y border-line">
            {featuredEvents.length === 0 && (
              <li className="py-6 text-sm text-mute">
                {events === null
                  ? 'Events could not be loaded right now. Try again in a moment.'
                  : 'No upcoming events are listed right now.'}
              </li>
            )}
            {featuredEvents.map((event) => {
              const date = dateParts.formatToParts(new Date(event.startsAt));
              const day = date.find((part) => part.type === 'day')?.value;
              const month = date.find((part) => part.type === 'month')?.value;

              return (
                <li key={event.id}>
                  <Link href={`/events/${event.id}`} className={`group ${styles.fixture}`}>
                    <time dateTime={event.startsAt} className={styles.fixtureDate}>
                      <span className="sr-only">{formatDate(event.startsAt)}</span>
                      <span aria-hidden="true" className="font-display text-3xl font-extrabold leading-none">
                        {day}
                      </span>
                      <span aria-hidden="true" className="text-xs font-bold uppercase tracking-wider">
                        {month}
                      </span>
                    </time>
                    <div className="min-w-0">
                      <p className="text-xs font-bold text-pitch-dark">
                        {SPORT_CONFIG[event.sport].label} · {EVENT_TYPE_LABEL[event.type]}
                      </p>
                      <h3 className="mt-1 text-lg font-extrabold leading-tight group-hover:underline sm:text-xl">
                        {event.title}
                      </h3>
                      <p className="mt-1.5 text-sm text-mute">
                        {event.venue}, {event.district}
                      </p>
                      <p className="mt-1 text-sm font-semibold text-pitch-dark">
                        Ages {event.minAge}–{event.maxAge} · {formatRwf(event.feeRwf)}
                      </p>
                    </div>
                    <ArrowUpRight size={18} className="mt-1 shrink-0 text-pitch-dark" aria-hidden="true" />
                  </Link>
                </li>
              );
            })}
          </ul>
          <Link href="/events" className={styles.textLink}>
            View all events <ArrowRight size={16} aria-hidden="true" />
          </Link>
        </section>

        <section className={styles.directory} aria-labelledby="directory-heading">
          <h2 id="directory-heading" className={styles.sectionTitle}>
            Where to train
          </h2>
          <ul className="mt-4 divide-y divide-line">
            {featuredClubs.length === 0 && (
              <li className="py-6 text-sm text-mute">
                {orgs === null
                  ? 'Clubs could not be loaded right now. Try again in a moment.'
                  : 'No clubs or academies are listed yet.'}
              </li>
            )}
            {featuredClubs.map((org) => (
              <li key={org.slug}>
                <Link
                  href={`/orgs/${org.slug}`}
                  className="group flex min-h-14 items-center justify-between gap-3 py-3"
                >
                  <div>
                    <h3 className="font-bold leading-snug group-hover:underline">{org.name}</h3>
                    <p className="mt-0.5 text-sm text-mute">
                      {org.district} · {org.sports.map((sport) => SPORT_CONFIG[sport].label).join(', ')}
                    </p>
                  </div>
                  <ArrowUpRight size={16} className="shrink-0 text-pitch-dark" aria-hidden="true" />
                </Link>
              </li>
            ))}
          </ul>
          <Link href="/orgs" className={styles.textLink}>
            Browse club directory <ArrowRight size={16} aria-hidden="true" />
          </Link>
        </section>
      </div>

      <section className={styles.profileSection} aria-labelledby="profile-heading">
        <div className="container-page grid items-center gap-8 py-12 sm:py-16 lg:grid-cols-[1.02fr_0.98fr] lg:gap-16 lg:py-20">
          <div>
            <h2 id="profile-heading" className={styles.sectionTitle}>
              Build an athlete profile
            </h2>
            <p className="mt-3 max-w-md leading-relaxed text-pitch-dark">
              Track your positions, sport-specific stats, highlight clips, and verified milestones in one place.
            </p>
            <div className="mt-5 space-y-3 border-t border-pitch/20 pt-4 text-sm leading-relaxed text-pitch-dark">
              <div className="flex max-w-md items-start gap-3">
                <CheckCircle2 size={18} className="mt-0.5 shrink-0" aria-hidden="true" />
                <p>Your profile is published as soon as you finish creating it.</p>
              </div>
              <div className="flex max-w-md items-start gap-3">
                <ShieldCheck size={18} className="mt-0.5 shrink-0" aria-hidden="true" />
                <p>Athletes under 18 require parent or legal guardian consent.</p>
              </div>
            </div>
          </div>

          <ProfileExampleCard />
        </div>
      </section>

      <section className="border-b border-line bg-white" aria-labelledby="roles-heading">
        <div className="container-page grid gap-6 py-10 sm:py-12 lg:grid-cols-[0.8fr_1.2fr] lg:gap-12">
          <h2 id="roles-heading" className={styles.sectionTitle}>
            For coaches, scouts and clubs
          </h2>
          <div className="grid gap-5 sm:grid-cols-2 sm:gap-8">
            <div className="border-t border-line pt-4">
              <h3 className="text-lg font-extrabold">Coaches and scouts</h3>
              <p className="mt-1.5 text-sm leading-relaxed text-mute">
                Filter athletes by sport, position, age, and district. Save prospects to shortlists.
              </p>
              <Link href="/scout" className={styles.textLink}>
                Find athletes <ArrowRight size={16} aria-hidden="true" />
              </Link>
            </div>
            <div className="border-t border-line pt-4">
              <h3 className="text-lg font-extrabold">Clubs and event organisers</h3>
              <p className="mt-1.5 text-sm leading-relaxed text-mute">
                Publish training schedules, run open tryouts, and scan QR passes on event day.
              </p>
              <Link href="/orgs" className={styles.textLink}>
                Explore clubs <ArrowRight size={16} aria-hidden="true" />
              </Link>
            </div>
          </div>
        </div>
      </section>

      <FaqSection />

      <section className="bg-pitch-dark text-white" aria-labelledby="start-heading">
        <div className="container-page flex flex-col items-start justify-between gap-6 py-10 sm:py-12 md:flex-row md:items-center">
          <div className="border-l-4 border-sun pl-4 sm:pl-6">
            <h2 id="start-heading" className={styles.sectionTitle}>
              Start your athlete profile
            </h2>
            <p className="mt-2 max-w-lg text-pitch-soft">
              Create a profile for yourself or an athlete you support. It is published when you finish.
            </p>
          </div>
          <HomeProfileLink className={`${styles.heroAction} shrink-0`} label="Start a profile" />
        </div>
      </section>
    </div>
  );
}
