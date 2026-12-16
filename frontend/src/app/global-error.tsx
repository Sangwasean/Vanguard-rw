'use client';

import './globals.css';
import { fontVariables } from './fonts';
import { CrashScreen } from '@/components/errors/CrashScreen';

/** The last line of defence: the root layout itself failed, so this renders the whole document. */
export default function GlobalError({ error, retry }: { error: unknown; retry: () => void }) {
  return (
    <html lang="en" className={fontVariables}>
      <body>
        <CrashScreen error={error} retry={retry} />
      </body>
    </html>
  );
}
