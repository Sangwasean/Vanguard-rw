import type { Metadata } from 'next';
import './globals.css';
import { fontVariables } from './fonts';
import { NotFoundScreen } from '@/components/errors/NotFoundScreen';

export const metadata: Metadata = {
  title: 'Page not found | Vanguard',
  description: 'This page is not on Vanguard. Head back to your dashboard, matches, events or rankings.',
};

/** Addresses that match no page at all get this full-screen 404, without the app's sidebar and header. */
export default function GlobalNotFound() {
  return (
    <html lang="en" className={fontVariables}>
      <body>
        <NotFoundScreen />
      </body>
    </html>
  );
}
