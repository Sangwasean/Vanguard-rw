'use client';

import { usePathname } from 'next/navigation';
import { Header } from './Header';
import { Footer } from './Footer';

export function HomeChrome({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const showPublicChrome = pathname === '/' || pathname === '/contact';

  return (
    <>
      {showPublicChrome && <Header />}
      <main id="main" className={showPublicChrome ? 'min-h-[70vh]' : 'min-h-dvh'}>{children}</main>
      {showPublicChrome && <Footer />}
    </>
  );
}
