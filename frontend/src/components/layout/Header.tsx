'use client';

import Link from 'next/link';
import { buttonClass } from '@/lib/ui';
import { useSession } from '@/lib/session';
import { VanguardMark } from './VanguardMark';

const links = [
  { href: '/scout', label: 'Find athletes' },
  { href: '/events', label: 'Events' },
  { href: '/orgs', label: 'Clubs & academies' },
  { href: '/contact', label: 'Contact' },
];

export function Header() {
  const { authenticated, signOut, ready } = useSession();

  return (
    <header className="border-b border-line bg-white">
      <div className="container-page grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-2 py-2 md:min-h-[4.5rem] md:grid-cols-[1fr_auto_1fr] md:gap-x-4">
        <div className="text-pitch-dark"><VanguardMark /></div>
        <nav aria-label="Main" className="order-last col-span-2 flex flex-wrap gap-x-5 border-t border-line md:order-none md:col-span-1 md:gap-x-4 md:border-0 lg:gap-x-7">
          {links.map(({ href, label }) => (
            <Link key={href} href={href} className="inline-flex min-h-11 items-center text-sm font-semibold underline-offset-4 hover:text-pitch-dark hover:underline">{label}</Link>
          ))}
        </nav>
        <div className="flex shrink-0 items-center justify-self-end gap-1 sm:gap-2">
          {ready && authenticated ? (
            <>
              <button type="button" onClick={() => void signOut()} className={buttonClass('ghost', 'sm')}>Sign out</button>
              <Link href="/dashboard" className={buttonClass('primary', 'sm')}>Dashboard</Link>
            </>
          ) : (
            <>
              <Link href="/login" className={buttonClass('ghost', 'sm')}>Sign in</Link>
              <Link href="/register" className={buttonClass('primary', 'sm', 'hidden min-[360px]:inline-flex')}>Join Vanguard</Link>
            </>
          )}
        </div>
      </div>
    </header>
  );
}
