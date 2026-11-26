import Link from 'next/link';
import { Mail, MapPin } from 'lucide-react';
import { VanguardMark } from './VanguardMark';

const FOOTER_COLUMNS = [
  {
    heading: 'Explore',
    links: [
      { href: '/scout', label: 'Find athletes' },
      { href: '/events', label: 'Events & tryouts' },
      { href: '/orgs', label: 'Clubs & academies' },
      { href: '/#profile-heading', label: 'Profile example' },
    ],
  },
  {
    heading: 'Athletes & families',
    links: [
      { href: '/register', label: 'Start a profile' },
      { href: '/login', label: 'Sign in' },
      { href: '/#faq', label: 'FAQ' },
      { href: '/contact?topic=safeguarding', label: 'Under-18 safeguarding' },
    ],
  },
  {
    heading: 'Support',
    links: [
      { href: '/contact', label: 'Contact us' },
      { href: '/contact?topic=club', label: 'Club onboarding' },
      { href: '/contact?topic=event', label: 'List a tryout or camp' },
      { href: '/contact?topic=support', label: 'Report an issue' },
    ],
  },
];

export function Footer() {
  return (
    <footer className="border-t border-line bg-white">
      <div className="container-page grid gap-10 py-12 md:grid-cols-[1.35fr_repeat(3,minmax(0,1fr))]">
        <div>
          <div className="text-pitch-dark">
            <VanguardMark />
          </div>
          <p className="mt-3 max-w-xs text-sm leading-relaxed text-mute">
            Youth sports talent, tryouts, and verified athlete profiles across Rwanda.
          </p>
          <div className="mt-4 space-y-1.5 text-sm text-mute">
            <p className="flex items-center gap-2">
              <MapPin size={15} className="shrink-0 text-pitch" aria-hidden="true" />
              <span>Kigali, Rwanda</span>
            </p>
            <p className="flex items-center gap-2">
              <Mail size={15} className="shrink-0 text-pitch" aria-hidden="true" />
              <Link href="/contact" className="font-semibold text-pitch-dark hover:underline">
                support@vanguard.rw
              </Link>
            </p>
          </div>
        </div>

        {FOOTER_COLUMNS.map((col) => (
          <div key={col.heading}>
            <h2 className="font-display text-sm font-extrabold uppercase tracking-wider text-ink">
              {col.heading}
            </h2>
            <ul className="mt-3 space-y-1.5">
              {col.links.map(({ href, label }) => (
                <li key={href + label}>
                  <Link
                    href={href}
                    className="inline-flex min-h-9 items-center text-sm font-medium text-mute transition-colors hover:text-pitch-dark hover:underline"
                  >
                    {label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>

      <div className="border-t border-line bg-chalk">
        <div className="container-page flex flex-col items-start justify-between gap-2 py-4 text-xs text-mute sm:flex-row sm:items-center">
          <p>© {new Date().getFullYear()} Vanguard Rwanda. All rights reserved.</p>
          <p>Athletes under 18 require parent or legal guardian consent.</p>
        </div>
      </div>
    </footer>
  );
}
