'use client';

import { useEffect, useState, useSyncExternalStore } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ArrowLeft, ArrowRight, Check, Copy } from 'lucide-react';
import { suggestRoute } from '@/lib/route-suggestion';

const subscribeToNothing = () => () => {};

/** The address that was not found, and the page it most likely meant. Shown only in the browser. */
export function PathHint() {
  const path = useSyncExternalStore(subscribeToNothing, () => window.location.pathname, () => null);
  if (!path) return null;
  const suggestion = suggestRoute(path);

  return (
    <div className="mt-6 flex flex-wrap items-center gap-x-3 gap-y-2 text-sm">
      <span className="text-white/50">You tried</span>
      <code className="max-w-full truncate rounded-lg bg-white/10 px-2.5 py-1 font-mono text-white/90 ring-1 ring-white/10">{path}</code>
      {suggestion && (
        <Link href={suggestion} className="inline-flex items-center gap-1.5 rounded-lg bg-sun px-2.5 py-1 font-semibold text-ink transition hover:brightness-95">
          Did you mean <span className="font-mono">{suggestion}</span>?<ArrowRight className="size-3.5" aria-hidden="true" />
        </Link>
      )}
    </div>
  );
}

/** Returns to the previous page, or the home page when this tab has no history. */
export function BackButton({ className }: { className: string }) {
  const router = useRouter();
  return (
    <button type="button" className={className} onClick={() => (window.history.length > 1 ? router.back() : router.push('/'))}>
      <ArrowLeft className="size-4" aria-hidden="true" />Go back
    </button>
  );
}

/** The error's reference, for support to find it in the server logs. */
export function CopyReference({ code }: { code: string }) {
  const [copied, setCopied] = useState(false);
  useEffect(() => {
    if (!copied) return;
    const timer = window.setTimeout(() => setCopied(false), 2000);
    return () => window.clearTimeout(timer);
  }, [copied]);

  return (
    <p className="mt-6 flex flex-wrap items-center gap-2 text-sm text-white/50">
      Reference
      <code className="rounded-lg bg-white/10 px-2.5 py-1 font-mono text-white/85 ring-1 ring-white/10">{code}</code>
      <button type="button" onClick={() => { void navigator.clipboard?.writeText(code).then(() => setCopied(true)); }}
        className="inline-flex min-h-9 items-center gap-1.5 rounded-lg px-2 font-semibold text-white/70 hover:bg-white/10 hover:text-white">
        {copied ? <><Check className="size-4 text-emerald-300" aria-hidden="true" />Copied</> : <><Copy className="size-4" aria-hidden="true" />Copy</>}
      </button>
    </p>
  );
}

/** Moves focus to the page's heading, so keyboard and screen reader users start on the message, not the hidden app. */
export function FocusHeading({ id }: { id: string }) {
  useEffect(() => { document.getElementById(id)?.focus(); }, [id]);
  return null;
}
