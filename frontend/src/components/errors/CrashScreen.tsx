'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { Home, Loader2, RotateCw } from 'lucide-react';
import { CopyReference, FocusHeading } from './ErrorActions';
import { ErrorScene, TimeoutArt } from './ErrorScene';

/** The page shown when something breaks while loading or showing a page. */
export function CrashScreen({ error, retry, overlay = false }: { error: unknown; retry: () => void; overlay?: boolean }) {
  const [retrying, setRetrying] = useState(false);
  const digest = typeof error === 'object' && error !== null && 'digest' in error && typeof error.digest === 'string' ? error.digest : null;

  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <ErrorScene
      overlay={overlay}
      titleId="crash-title"
      eyebrow={<>Something went wrong</>}
      title={<>We&apos;ve called a <span className="text-sun">timeout</span>.</>}
      art={<TimeoutArt />}
    >
      <title>Something went wrong | Vanguard</title>
      <FocusHeading id="crash-title" />
      <p>Something broke on our side while loading this page. It isn&apos;t anything you did. Try again; if it keeps happening, send us the reference below and we&apos;ll look into it.</p>
      <div className="mt-8 flex flex-wrap gap-3">
        <button type="button" disabled={retrying} onClick={() => { setRetrying(true); retry(); window.setTimeout(() => setRetrying(false), 1500); }}
          className="inline-flex min-h-12 items-center gap-2 rounded-xl bg-white px-5 text-sm font-bold text-ink shadow-lg transition hover:bg-sun disabled:opacity-70">
          {retrying ? <Loader2 className="size-4 animate-spin" aria-hidden="true" /> : <RotateCw className="size-4" aria-hidden="true" />}
          {retrying ? 'Trying again…' : 'Try again'}
        </button>
        <Link href="/dashboard" className="inline-flex min-h-12 items-center gap-2 rounded-xl border border-white/20 px-5 text-sm font-bold text-white transition hover:border-white/40 hover:bg-white/5">
          <Home className="size-4" aria-hidden="true" />Go to my dashboard
        </Link>
        <Link href="/contact" className="inline-flex min-h-12 items-center rounded-xl px-3 text-sm font-semibold text-white/70 underline-offset-4 hover:text-white hover:underline">
          Contact support
        </Link>
      </div>
      {digest && <CopyReference code={digest} />}
    </ErrorScene>
  );
}
