import Link from 'next/link';
import { Building2, CalendarDays, Home, LayoutDashboard, Swords, Trophy } from 'lucide-react';
import { BackButton, FocusHeading, PathHint } from './ErrorActions';
import { ErrorScene, OutOfBoundsArt } from './ErrorScene';

const PLACES = [
  { href: '/dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { href: '/matches', label: 'Matches', icon: Swords },
  { href: '/events', label: 'Events & tryouts', icon: CalendarDays },
  { href: '/orgs', label: 'Clubs & academies', icon: Building2 },
  { href: '/rankings', label: 'Rankings', icon: Trophy },
];

/** The 404 page: for mistyped addresses, and for records that no longer exist. */
export function NotFoundScreen({ overlay = false }: { overlay?: boolean }) {
  return (
    <ErrorScene
      overlay={overlay}
      titleId="not-found-title"
      eyebrow={<>Error 404 · Out of bounds</>}
      title={<>That shot was an <span className="text-orange-400">airball</span>.</>}
      art={<OutOfBoundsArt />}
    >
      {overlay && <FocusHeading id="not-found-title" />}
      <p>The page you were looking for isn&apos;t on this court. The address may have a typo, or the page may have moved or been removed.</p>
      <PathHint />
      <div className="mt-8 flex flex-wrap gap-3">
        <Link href="/" className="inline-flex min-h-12 items-center gap-2 rounded-xl bg-white px-5 text-sm font-bold text-ink shadow-lg transition hover:bg-sun">
          <Home className="size-4" aria-hidden="true" />Back to tip-off
        </Link>
        <BackButton className="inline-flex min-h-12 items-center gap-2 rounded-xl border border-white/20 px-5 text-sm font-bold text-white transition hover:border-white/40 hover:bg-white/5" />
      </div>
      <nav aria-label="Popular pages" className="mt-10">
        <p className="text-xs font-bold uppercase tracking-[0.18em] text-white/40">Or head to</p>
        <ul className="mt-3 flex flex-wrap gap-2">
          {PLACES.map(({ href, label, icon: Icon }) => (
            <li key={href}>
              <Link href={href} className="inline-flex min-h-10 items-center gap-2 rounded-full bg-white/[0.06] px-3.5 text-sm font-semibold text-white/80 ring-1 ring-white/10 transition hover:bg-white/10 hover:text-white">
                <Icon className="size-4 text-emerald-300" aria-hidden="true" />{label}
              </Link>
            </li>
          ))}
        </ul>
      </nav>
    </ErrorScene>
  );
}
