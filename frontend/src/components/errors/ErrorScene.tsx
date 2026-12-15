import Link from 'next/link';
import { LifeBuoy } from 'lucide-react';
import { PitchLines } from '@/components/ui/PitchLines';
import { cn } from '@/lib/utils';

/**
 * The full-screen frame shared by the not-found, error and offline pages: a night pitch with the Vanguard mark, the
 * message on one side and the artwork on the other. It never shows the app's sidebar or header. Inside the app
 * layout, `overlay` lays it over the whole window so the app frame underneath stays out of sight. Pages already inside
 * the app's <main> (such as offline) pass `insideMain` so the landmark is not repeated.
 */
export function ErrorScene({ overlay = false, insideMain = false, eyebrow, title, titleId, children, art }: {
  overlay?: boolean;
  insideMain?: boolean;
  eyebrow: React.ReactNode;
  title: React.ReactNode;
  titleId?: string;
  children: React.ReactNode;
  art: React.ReactNode;
}) {
  const ownsMain = !overlay && !insideMain;
  const Body = ownsMain ? 'main' : 'div';
  return (
    <div className={cn('isolate flex min-h-dvh flex-col overflow-hidden bg-[#08170f] text-white', overlay ? 'fixed inset-0 z-[80] overflow-y-auto' : 'relative')}>
      <div className="pointer-events-none absolute inset-0 -z-10" aria-hidden="true">
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_top,rgba(29,107,69,0.55),transparent_60%)]" />
        <div className="absolute -bottom-40 -left-24 size-[34rem] rounded-full bg-emerald-500/10 blur-3xl" />
        <div className="absolute -right-24 top-24 size-80 rounded-full bg-sun/10 blur-3xl" />
        <PitchLines className="absolute left-1/2 top-1/2 h-[140%] w-[140%] -translate-x-1/2 -translate-y-1/2 -rotate-6 text-white/[0.05]" />
        {/* Mowing stripes, like a real pitch. */}
        <div className="absolute inset-0 bg-[repeating-linear-gradient(90deg,rgba(255,255,255,0.018)_0,rgba(255,255,255,0.018)_80px,transparent_80px,transparent_160px)]" />
      </div>

      <header className="flex items-center justify-between gap-4 px-5 py-5 sm:px-10">
        <Link href="/" className="inline-flex min-h-11 items-center gap-3 font-display text-xl font-extrabold">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/logo.svg" width={32} height={32} alt="" />
          Vanguard
        </Link>
        <Link href="/contact" className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-white/15 px-4 text-sm font-semibold text-white/80 transition-colors hover:border-white/30 hover:bg-white/5 hover:text-white">
          <LifeBuoy className="size-4" aria-hidden="true" />Help
        </Link>
      </header>

      <Body id={ownsMain ? 'main' : undefined} className="flex flex-1 items-center">
        <div className="mx-auto grid w-full max-w-6xl items-center gap-12 px-5 pb-16 pt-4 sm:px-10 lg:grid-cols-[1.05fr_1fr] lg:gap-16">
          <div className="order-2 lg:order-1">
            <p className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/5 px-3 py-1 text-xs font-bold uppercase tracking-[0.18em] text-emerald-200">{eyebrow}</p>
            <h1 id={titleId} tabIndex={-1} className="mt-5 font-display text-4xl font-extrabold leading-[1.05] outline-none sm:text-6xl">{title}</h1>
            <div className="mt-5 max-w-xl text-base leading-relaxed text-white/70 sm:text-lg">{children}</div>
          </div>
          <div className="order-1 lg:order-2">{art}</div>
        </div>
      </Body>
    </div>
  );
}

/** A classic black-and-white ball, drawn so it can spin. */
export function Ball({ className }: { className?: string }) {
  const patch = (cx: number, cy: number, radius: number, rotation: number) =>
    Array.from({ length: 5 }, (_, index) => {
      const angle = ((rotation + index * 72) * Math.PI) / 180;
      return `${(cx + radius * Math.cos(angle)).toFixed(1)},${(cy + radius * Math.sin(angle)).toFixed(1)}`;
    }).join(' ');
  const rim = [-90, -18, 54, 126, 198].map((degrees) => {
    const angle = (degrees * Math.PI) / 180;
    return { x: 50 + 50 * Math.cos(angle), y: 50 + 50 * Math.sin(angle), rotation: degrees };
  });

  return (
    <svg viewBox="0 0 100 100" className={className} aria-hidden="true">
      <defs>
        <clipPath id="vg-ball-clip"><circle cx="50" cy="50" r="47" /></clipPath>
        <radialGradient id="vg-ball-shade" cx="35%" cy="30%" r="75%">
          <stop offset="0%" stopColor="#ffffff" />
          <stop offset="70%" stopColor="#e7ece9" />
          <stop offset="100%" stopColor="#aab5ae" />
        </radialGradient>
      </defs>
      <circle cx="50" cy="50" r="47" fill="url(#vg-ball-shade)" />
      <g clipPath="url(#vg-ball-clip)" fill="#0d2118" stroke="#0d2118" strokeWidth="2" strokeLinejoin="round">
        <polygon points={patch(50, 50, 16, -90)} />
        {rim.map(({ x, y, rotation }) => <polygon key={rotation} points={patch(x, y, 15, rotation + 180)} />)}
        {[-90, -18, 54, 126, 198].map((degrees) => {
          const angle = (degrees * Math.PI) / 180;
          return <line key={degrees} x1={50 + 16 * Math.cos(angle)} y1={50 + 16 * Math.sin(angle)} x2={50 + 36 * Math.cos(angle)} y2={50 + 36 * Math.sin(angle)} fill="none" />;
        })}
      </g>
      <circle cx="50" cy="50" r="47" fill="none" stroke="#0d2118" strokeOpacity="0.35" strokeWidth="1.5" />
    </svg>
  );
}

/** 404: the ball has rolled past the touchline and the assistant referee's flag is up. */
export function OutOfBoundsArt() {
  return (
    <div className="relative mx-auto w-full max-w-lg select-none" aria-hidden="true">
      <div className="flex items-end justify-center gap-1 font-display font-black leading-none sm:gap-3">
        <span className="bg-gradient-to-b from-white to-white/30 bg-clip-text text-[8.5rem] text-transparent sm:text-[11rem]">4</span>
        <span className="relative mb-3 inline-flex flex-col items-center sm:mb-5">
          <span className="vg-ball-bounce block">
            <Ball className="vg-ball-spin size-[6.5rem] drop-shadow-[0_18px_30px_rgba(0,0,0,0.45)] sm:size-[8.5rem]" />
          </span>
          <span className="vg-ball-shadow mt-1 block h-3 w-20 rounded-[50%] bg-black/50 blur-[3px] sm:w-24" />
        </span>
        <span className="bg-gradient-to-b from-white to-white/30 bg-clip-text text-[8.5rem] text-transparent sm:text-[11rem]">4</span>
      </div>
      {/* The touchline, with the ball already past it. */}
      <div className="relative mt-6 flex items-center gap-3">
        <span className="h-1 flex-1 rounded-full bg-white/80 shadow-[0_0_12px_rgba(255,255,255,0.4)]" />
        <span className="inline-flex items-center gap-2 rounded-full bg-sun px-3 py-1 text-xs font-black uppercase tracking-[0.2em] text-ink">
          <svg viewBox="0 0 24 24" className="size-4" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round">
            <path d="M5 21V3" />
            <path className="vg-flag-wave" d="M5 4h12l-3 4 3 4H5" fill="#E0322B" stroke="#7a1410" strokeWidth="1.2" />
          </svg>
          Out
        </span>
        <span className="h-1 flex-1 rounded-full bg-white/80 shadow-[0_0_12px_rgba(255,255,255,0.4)]" />
      </div>
    </div>
  );
}

/** Errors: play is stopped and the scoreboard shows who is winning, for now. */
export function TimeoutArt() {
  return (
    <div className="relative mx-auto w-full max-w-lg select-none" aria-hidden="true">
      <div className="rounded-[2rem] border border-white/10 bg-gradient-to-b from-[#111a16] to-black p-5 shadow-[0_30px_80px_rgba(0,0,0,0.55)] ring-1 ring-black sm:p-7">
        <div className="flex items-center justify-between text-[11px] font-bold uppercase tracking-[0.22em]">
          <span className="inline-flex items-center gap-2 text-amber-300"><span className="vg-blink size-2 rounded-full bg-amber-400 shadow-[0_0_10px_#fbbf24]" />Timeout</span>
          <span className="font-mono text-white/40">Period 2</span>
        </div>
        <div className="mt-6 grid grid-cols-[1fr_auto_1fr] items-center gap-3">
          <ScoreTeam name="Vanguard" score="0" />
          <span className="font-mono text-4xl font-black text-white/25 sm:text-5xl">:</span>
          <ScoreTeam name="Glitch" score="1" />
        </div>
        <div className="mt-6 flex items-center justify-center gap-3 rounded-2xl bg-white/[0.04] py-3 font-mono text-3xl font-black tracking-widest text-amber-300 [text-shadow:0_0_18px_rgba(251,191,36,0.55)] sm:text-4xl">
          <span className="vg-blink">00</span>:<span className="vg-blink">00</span>
        </div>
        <p className="mt-4 text-center text-xs font-semibold uppercase tracking-[0.2em] text-white/40">Play suspended · back shortly</p>
      </div>
      {/* The whistle that stopped play. */}
      <div className="absolute -bottom-6 -right-2 grid size-20 rotate-12 place-items-center rounded-full bg-sun text-ink shadow-xl sm:-right-6 sm:size-24">
        <svg viewBox="0 0 48 48" className="size-11 sm:size-12" fill="currentColor">
          <path d="M18 14h22a4 4 0 0 1 4 4v4a4 4 0 0 1-4 4h-6.5A13 13 0 1 1 18 14Zm0 6a7 7 0 1 0 0 14 7 7 0 0 0 0-14Z" />
          <rect x="14" y="8" width="10" height="5" rx="2" />
        </svg>
      </div>
    </div>
  );
}

function ScoreTeam({ name, score }: { name: string; score: string }) {
  return (
    <div className="text-center">
      <p className="truncate text-xs font-bold uppercase tracking-[0.2em] text-white/55 sm:text-sm">{name}</p>
      <p className="mt-2 rounded-2xl bg-black/60 py-3 font-mono text-6xl font-black text-amber-300 ring-1 ring-white/5 [text-shadow:0_0_22px_rgba(251,191,36,0.6)] sm:text-7xl">{score}</p>
    </div>
  );
}

/** Offline: the stadium has lost its signal. */
export function NoSignalArt() {
  return (
    <div className="relative mx-auto grid aspect-square w-full max-w-sm place-items-center select-none" aria-hidden="true">
      {[0, 1, 2].map((ring) => (
        <span key={ring} className="vg-ripple absolute inset-0 rounded-full border-2 border-emerald-300/30" style={{ animationDelay: `${ring * 0.9}s` }} />
      ))}
      <div className="relative grid size-40 place-items-center rounded-full bg-gradient-to-b from-[#123826] to-[#0a1f15] shadow-2xl ring-1 ring-white/10 sm:size-48">
        <svg viewBox="0 0 48 48" className="size-20 text-white/85 sm:size-24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round">
          <path d="M8 18a24 24 0 0 1 32 0" opacity="0.35" />
          <path d="M14 25a15 15 0 0 1 20 0" opacity="0.6" />
          <path d="M20 32a6 6 0 0 1 8 0" />
          <circle cx="24" cy="38" r="2" fill="currentColor" />
          <path d="M8 8l32 32" stroke="#F5B700" />
        </svg>
      </div>
    </div>
  );
}
