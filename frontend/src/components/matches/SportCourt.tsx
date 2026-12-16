import type { SportKey } from '@/lib/types';

/**
 * Decorative court or pitch markings for a sport, drawn in the current text colour. Purely visual: match banners use
 * it as their artwork, so every result has a picture without anyone uploading one.
 */
export function SportCourt({ sport, className = '' }: { sport: SportKey; className?: string }) {
  return (
    <svg aria-hidden="true" viewBox="0 0 400 240" preserveAspectRatio="xMidYMid slice" className={className} fill="none" stroke="currentColor" strokeWidth="2">
      <rect x="8" y="8" width="384" height="224" rx="4" />
      {MARKINGS[sport] ?? MARKINGS.SOCCER}
    </svg>
  );
}

const MARKINGS: Partial<Record<SportKey, React.ReactNode>> = {
  SOCCER: (
    <>
      <path d="M200 8v224" />
      <circle cx="200" cy="120" r="34" />
      <circle cx="200" cy="120" r="3" fill="currentColor" />
      <rect x="8" y="64" width="62" height="112" />
      <rect x="8" y="94" width="24" height="52" />
      <rect x="330" y="64" width="62" height="112" />
      <rect x="368" y="94" width="24" height="52" />
      <path d="M70 100a34 34 0 0 1 0 40M330 100a34 34 0 0 0 0 40" />
    </>
  ),
  BASKETBALL: (
    <>
      <path d="M200 8v224" />
      <circle cx="200" cy="120" r="30" />
      <rect x="8" y="88" width="74" height="64" />
      <rect x="318" y="88" width="74" height="64" />
      <circle cx="82" cy="120" r="22" />
      <circle cx="318" cy="120" r="22" />
      <path d="M8 30h40a96 96 0 0 1 0 180H8M392 30h-40a96 96 0 0 0 0 180h40" />
      <circle cx="24" cy="120" r="5" />
      <circle cx="376" cy="120" r="5" />
    </>
  ),
  VOLLEYBALL: (
    <>
      <path d="M200 8v224" strokeWidth="4" />
      <path d="M140 8v224M260 8v224" />
      <path d="M192 4v232M208 4v232" strokeDasharray="4 6" />
      <circle cx="200" cy="120" r="14" />
      <path d="M190 112c8 2 14 8 18 16M196 106c-2 8 0 16 6 26" />
    </>
  ),
  HANDBALL: (
    <>
      <path d="M200 8v224" />
      <circle cx="200" cy="120" r="10" />
      <path d="M8 40a80 80 0 0 1 0 160M392 40a80 80 0 0 0 0 160" />
      <path d="M8 18a104 104 0 0 1 0 204M392 18a104 104 0 0 0 0 204" strokeDasharray="8 8" />
      <path d="M8 104h8v32H8M392 104h-8v32h8" />
    </>
  ),
  NETBALL: (
    <>
      <path d="M136 8v224M264 8v224" />
      <circle cx="200" cy="120" r="14" />
      <path d="M8 66a54 54 0 0 1 0 108M392 66a54 54 0 0 0 0 108" />
      <circle cx="18" cy="120" r="5" />
      <circle cx="382" cy="120" r="5" />
    </>
  ),
};
