import Link from 'next/link';
import { LifeBuoy } from 'lucide-react';
import { SportCourt } from '@/components/matches/SportCourt';
import { cn } from '@/lib/utils';

/**
 * The full-screen frame shared by the not-found, error and offline pages: a basketball court at night with the Vanguard mark, the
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
        {/* Arena lights over the centre circle. */}
        <div className="absolute left-1/2 top-1/3 size-[42rem] -translate-x-1/2 -translate-y-1/2 rounded-full bg-orange-400/[0.07] blur-3xl" />
        <SportCourt sport="BASKETBALL" className="absolute left-1/2 top-1/2 h-[140%] w-[140%] -translate-x-1/2 -translate-y-1/2 -rotate-6 text-white/[0.06]" />
        {/* Hardwood floorboards. */}
        <div className="absolute inset-0 bg-[repeating-linear-gradient(90deg,rgba(255,214,150,0.025)_0,rgba(255,214,150,0.025)_1px,transparent_1px,transparent_56px)]" />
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

/** A basketball with its black seams, drawn so it can spin. */
export function Ball({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 100 100" className={className} aria-hidden="true">
      <defs>
        <radialGradient id="vg-ball-shade" cx="35%" cy="30%" r="80%">
          <stop offset="0%" stopColor="#ffb35c" />
          <stop offset="55%" stopColor="#f07a1a" />
          <stop offset="100%" stopColor="#a8470a" />
        </radialGradient>
        <pattern id="vg-ball-grain" width="4" height="4" patternUnits="userSpaceOnUse">
          <circle cx="1" cy="1" r="0.6" fill="#000" fillOpacity="0.12" />
        </pattern>
        <clipPath id="vg-ball-clip"><circle cx="50" cy="50" r="47" /></clipPath>
      </defs>
      <circle cx="50" cy="50" r="47" fill="url(#vg-ball-shade)" />
      <circle cx="50" cy="50" r="47" fill="url(#vg-ball-grain)" />
      <g clipPath="url(#vg-ball-clip)" fill="none" stroke="#1c0f06" strokeWidth="3" strokeLinecap="round">
        <path d="M50 3v94" />
        <path d="M3 50h94" />
        <path d="M17 13c13 10 20 23 20 37s-7 27-20 37" />
        <path d="M83 13C70 23 63 36 63 50s7 27 20 37" />
      </g>
      <circle cx="50" cy="50" r="47" fill="none" stroke="#1c0f06" strokeOpacity="0.45" strokeWidth="1.5" />
      <ellipse cx="34" cy="26" rx="13" ry="7" fill="#fff" fillOpacity="0.18" transform="rotate(-30 34 26)" />
    </svg>
  );
}

/** 404: the ball is dribbled straight over the baseline and the referee has blown for out of bounds. */
export function OutOfBoundsArt() {
  return (
    <div className="relative mx-auto w-full max-w-lg select-none" aria-hidden="true">
      <div className="flex items-end justify-center gap-1 font-display font-black leading-none sm:gap-3">
        <span className="bg-gradient-to-b from-white to-white/30 bg-clip-text text-[8.5rem] text-transparent sm:text-[11rem]">4</span>
        <span className="relative mb-3 inline-flex flex-col items-center sm:mb-5">
          <span className="vg-ball-bounce block">
            <Ball className="vg-ball-spin size-[6.5rem] drop-shadow-[0_18px_30px_rgba(0,0,0,0.5)] sm:size-[8.5rem]" />
          </span>
          <span className="vg-ball-shadow mt-1 block h-3 w-20 rounded-[50%] bg-black/50 blur-[3px] sm:w-24" />
        </span>
        <span className="bg-gradient-to-b from-white to-white/30 bg-clip-text text-[8.5rem] text-transparent sm:text-[11rem]">4</span>
      </div>
      {/* The baseline, with the ball already over it. */}
      <div className="relative mt-6 flex items-center gap-3">
        <span className="h-1 flex-1 rounded-full bg-white/80 shadow-[0_0_12px_rgba(255,255,255,0.4)]" />
        <span className="inline-flex items-center gap-2 rounded-full bg-sun px-3 py-1 text-xs font-black uppercase tracking-[0.2em] text-ink">
          <svg viewBox="0 0 48 48" className="vg-whistle size-4" fill="currentColor">
            <path d="M18 14h22a4 4 0 0 1 4 4v4a4 4 0 0 1-4 4h-6.5A13 13 0 1 1 18 14Zm0 6a7 7 0 1 0 0 14 7 7 0 0 0 0-14Z" />
            <rect x="14" y="8" width="10" height="5" rx="2" />
          </svg>
          Out
        </span>
        <span className="h-1 flex-1 rounded-full bg-white/80 shadow-[0_0_12px_rgba(255,255,255,0.4)]" />
      </div>
      <p className="mt-3 text-center text-[11px] font-bold uppercase tracking-[0.3em] text-white/35">Baseline</p>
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
          <span className="font-mono text-white/40">Q2 · Shot clock off</span>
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
