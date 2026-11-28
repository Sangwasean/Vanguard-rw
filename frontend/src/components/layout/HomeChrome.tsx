'use client';

import { usePathname } from 'next/navigation';
import { Header } from './Header';
import { Footer } from './Footer';
import { AppShell } from './AppShell';

/** Marketing pages with the public header and footer. */
const PUBLIC_PAGES = ['/', '/contact'];

/** Full-screen flows that draw their own frame (sign-in, onboarding, the profile wizard, offline). */
const STANDALONE_PREFIXES = ['/login', '/register', '/forgot-password', '/reset-password', '/verify-email', '/onboarding', '/athletes/new', '/offline'];

export function HomeChrome({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();

  if (PUBLIC_PAGES.includes(pathname)) {
    return (
      <>
        <Header />
        <main id="main" className="min-h-[70vh]">{children}</main>
        <Footer />
      </>
    );
  }

  if (STANDALONE_PREFIXES.some((prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`))) {
    return <main id="main" className="min-h-dvh">{children}</main>;
  }

  return <AppShell>{children}</AppShell>;
}
