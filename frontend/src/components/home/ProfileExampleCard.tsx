import Link from 'next/link';
import { ArrowRight, MapPin, ShieldCheck, Trophy } from 'lucide-react';

/**
 * An illustration of what a portfolio contains. The content is invented and labelled as such:
 * real athletes, many of them children, are never shown on public pages.
 */
const EXAMPLE = {
  initials: 'AB',
  name: 'Athlete name',
  sport: 'Football · Winger',
  age: 'Age 16',
  location: 'District, province',
  bio: 'A short bio in the athlete’s own words: position, strengths and goals.',
  stats: [
    { label: 'Years playing', value: '5' },
    { label: 'Dominant side', value: 'Left' },
    { label: 'Main sport', value: 'Football' },
  ],
  milestone: 'District cup winner',
};

export function ProfileExampleCard() {
  return (
    <article
      className="rounded-2xl border border-pitch/20 bg-white p-5 shadow-sm sm:p-6"
      aria-labelledby="example-athlete"
    >
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line pb-3.5">
        <span className="text-xs font-bold uppercase tracking-wider text-pitch-dark">
          Illustrative example
        </span>
        <span className="text-xs text-mute">Not a real athlete</span>
      </div>

      <div className="mt-4 flex items-center gap-3.5">
        <span
          className="grid size-12 shrink-0 place-items-center rounded-full bg-sun-soft font-display text-lg font-extrabold text-ink ring-1 ring-sun/50"
          aria-hidden="true"
        >
          {EXAMPLE.initials}
        </span>
        <div>
          <h3 id="example-athlete" className="text-xl font-extrabold leading-tight text-ink">
            {EXAMPLE.name}
          </h3>
          <p className="mt-0.5 text-sm font-medium text-mute">
            {EXAMPLE.sport} · {EXAMPLE.age}
          </p>
        </div>
      </div>

      <p className="mt-3 text-sm leading-relaxed text-ink/85">{EXAMPLE.bio}</p>

      <p className="mt-3 inline-flex items-center gap-1.5 text-xs font-medium text-mute">
        <MapPin size={14} className="shrink-0 text-pitch" aria-hidden="true" />
        {EXAMPLE.location}
      </p>

      <dl className="mt-4 grid grid-cols-3 gap-2 rounded-xl bg-chalk p-3 ring-1 ring-line/80">
        {EXAMPLE.stats.map(({ label, value }) => (
          <div key={label} className="min-w-0">
            <dt className="truncate text-[11px] font-medium text-mute">{label}</dt>
            <dd className="mt-0.5 truncate font-display text-base font-extrabold text-ink">{value}</dd>
          </div>
        ))}
      </dl>

      <div className="mt-4 flex items-start gap-2.5 border-t border-line pt-3.5 text-sm">
        <Trophy size={16} className="mt-0.5 shrink-0 text-pitch" aria-hidden="true" />
        <div className="min-w-0 flex-1">
          <p className="font-semibold text-ink">{EXAMPLE.milestone}</p>
          <p className="mt-0.5 inline-flex items-center gap-1 text-xs text-mute">
            <ShieldCheck size={12} aria-hidden="true" />
            Milestones show whether they are confirmed or self-reported
          </p>
        </div>
      </div>

      <p className="mt-4 border-t border-line pt-3 text-xs leading-relaxed text-mute">
        Scouts see an athlete’s age and district, never their date of birth or home village. Under-18s show only the
        initial of their last name.
      </p>

      <div className="mt-3">
        <Link
          href="/athletes/new"
          className="inline-flex min-h-10 items-center gap-2 text-sm font-bold text-pitch-dark underline-offset-4 hover:underline"
        >
          Start a profile <ArrowRight size={15} aria-hidden="true" />
        </Link>
      </div>
    </article>
  );
}
