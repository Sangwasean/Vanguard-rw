import Link from 'next/link';
import { ArrowRight, BadgeCheck, MapPinned, ShieldCheck, WifiOff } from 'lucide-react';
import { getAthletes, getEvents } from '@/lib/api';
import { SPORT_CONFIG, SPORT_KEYS } from '@/lib/sports';
import { EVENT_TYPE_LABEL } from '@/lib/events';
import { buttonClass } from '@/lib/ui';
import { formatDate, formatRwf } from '@/lib/utils';
import { PitchLines } from '@/components/ui/PitchLines';

export default async function HomePage() {
  const [athletes, events] = await Promise.all([getAthletes(), getEvents()]);
  const upcoming = [...events].sort((a, b) => a.startsAt.localeCompare(b.startsAt)).slice(0, 4);

  return (
    <>
      <section className="relative overflow-hidden bg-ink text-white">
        <PitchLines className="pointer-events-none absolute inset-0 h-full w-full text-white/[0.07]" />
        <div className="container-page relative grid gap-10 py-12 md:py-20 lg:grid-cols-[1.1fr_0.9fr] lg:items-center">
          <div>
            <h1 className="text-4xl font-extrabold leading-[1.05] sm:text-5xl lg:text-6xl">
              The next great Rwandan athlete is playing on a pitch no scout has visited yet.
            </h1>
            <p className="mt-5 max-w-xl text-lg text-white/80">
              Vanguard puts young players, coaches and tryouts on one national map, from Gisenyi to Kirehe, with ID-checked ages and guardians in control.
            </p>
            <div className="mt-7 flex flex-wrap gap-3">
              <Link href="/register" className={buttonClass('sun', 'lg')}>Build an athlete portfolio</Link>
              <Link href="/scout" className={buttonClass('light', 'lg')}>Find talent <ArrowRight className="h-4 w-4" aria-hidden="true" /></Link>
            </div>
          </div>

          <div className="rounded-2xl bg-white p-4 text-ink shadow-xl">
            <div className="mb-3 flex items-center justify-between">
              <h2 className="text-lg font-bold">Coming up near you</h2>
              <Link href="/events" className="text-sm font-semibold text-pitch-dark hover:underline">All events</Link>
            </div>
            <ul className="divide-y divide-line">
              {upcoming.map((e) => (
                <li key={e.id}>
                  <Link href={`/events/${e.id}`} className="flex items-start gap-3 py-3 hover:bg-pitch-soft">
                    <span className="flex h-12 w-12 shrink-0 flex-col items-center justify-center rounded-lg bg-pitch text-white">
                      <span className="font-display text-lg font-bold leading-none">{new Intl.DateTimeFormat('en-GB', { timeZone: 'Africa/Kigali', day: 'numeric' }).format(new Date(e.startsAt))}</span>
                      <span className="text-[11px] leading-none">{new Intl.DateTimeFormat('en-GB', { timeZone: 'Africa/Kigali', month: 'short' }).format(new Date(e.startsAt))}</span>
                    </span>
                    <span className="min-w-0">
                      <span className="block font-semibold leading-snug">{e.title}</span>
                      <span className="block text-sm text-mute">{SPORT_CONFIG[e.sport].label} {EVENT_TYPE_LABEL[e.type].toLowerCase()}, {e.district}</span>
                      <span className="block text-sm text-mute">{formatRwf(e.feeRwf)}, {formatDate(e.startsAt)}</span>
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </section>

      <section className="container-page py-12" aria-labelledby="sports-heading">
        <h2 id="sports-heading" className="text-2xl font-bold">Seven sports, one national database</h2>
        <ul className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-7">
          {SPORT_KEYS.map((k) => {
            const n = athletes.filter((a) => a.sports.some((s) => s.sport === k)).length;
            return (
              <li key={k}>
                <Link href={`/scout?sport=${k}`} className="panel flex h-full min-h-[88px] flex-col justify-between p-3 hover:border-pitch hover:bg-pitch-soft">
                  <span className="font-display text-lg font-bold">{SPORT_CONFIG[k].label}</span>
                  <span className="text-xs text-mute">{n} {n === 1 ? 'athlete' : 'athletes'} listed</span>
                </Link>
              </li>
            );
          })}
        </ul>
      </section>

      <section className="border-y border-line bg-white py-12" aria-labelledby="audience-heading">
        <div className="container-page">
          <h2 id="audience-heading" className="text-2xl font-bold">Built for everyone around a young athlete</h2>
          <div className="mt-6 grid gap-8 md:grid-cols-3">
            {[
              { t: 'Athletes and guardians', d: 'Show stats, highlight videos and milestones for your sport. Register for a tryout from your phone and get a QR pass for the gate.', href: '/register', cta: 'Create a portfolio' },
              { t: 'Coaches and scouts', d: 'Filter by sport, age, district, position and physical profile. Save a shortlist, keep private notes and invite players to a trial.', href: '/scout', cta: 'Start searching' },
              { t: 'Academies and organisers', d: 'Publish tryouts, camps and tournaments on the map, manage your roster and scan passes, even when the signal drops.', href: '/events', cta: 'See events' },
            ].map((c) => (
              <div key={c.t} className="border-t-4 border-pitch pt-4">
                <h3 className="text-lg font-bold">{c.t}</h3>
                <p className="mt-2 text-sm leading-relaxed text-mute">{c.d}</p>
                <Link href={c.href} className="mt-3 inline-flex min-h-[44px] items-center gap-1 font-semibold text-pitch-dark hover:underline">{c.cta} <ArrowRight className="h-4 w-4" aria-hidden="true" /></Link>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="container-page py-12" aria-labelledby="trust-heading">
        <h2 id="trust-heading" className="text-2xl font-bold">Safe for children, fair for everyone</h2>
        <ul className="mt-6 grid gap-6 md:grid-cols-2 lg:grid-cols-4">
          {[
            { i: BadgeCheck, t: 'Ages that can be trusted', d: 'A National ID, birth certificate or school ID check earns the verified badge and stops age cheating in youth categories.' },
            { i: ShieldCheck, t: 'Guardians stay in control', d: 'Under-18 profiles belong to a guardian, who approves every contact request and can read every message.' },
            { i: MapPinned, t: 'Mapped to Rwanda', d: 'Province, district, sector and cell, with exact pitch and court locations on an OpenStreetMap map.' },
            { i: WifiOff, t: 'Works on weak networks', d: 'Light pages, video that starts only when tapped, and passes that open offline.' },
          ].map(({ i: Icon, t, d }) => (
            <li key={t}>
              <Icon className="h-6 w-6 text-pitch" aria-hidden="true" />
              <h3 className="mt-2 font-bold">{t}</h3>
              <p className="mt-1 text-sm leading-relaxed text-mute">{d}</p>
            </li>
          ))}
        </ul>
      </section>
    </>
  );
}
