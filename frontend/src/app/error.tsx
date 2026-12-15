'use client';

import { CrashScreen } from '@/components/errors/CrashScreen';

/** Shown when a page throws while loading or rendering. It covers the app frame, which may be what broke. */
export default function Error({ error, retry }: { error: unknown; retry: () => void }) {
  return <CrashScreen error={error} retry={retry} overlay />;
}
