'use client';

import { useState } from 'react';
import Link from 'next/link';
import { ArrowRight, CheckCircle2, Film, MapPin, Ruler, ShieldCheck, Trophy } from 'lucide-react';
import { VerifiedBadge } from '@/components/ui/VerifiedBadge';
import { positionLabel, SPORT_CONFIG, topStats } from '@/lib/sports';
import type { Athlete } from '@/lib/types';
import { fullName, initials } from '@/lib/utils';

interface ProfileExampleCardProps {
  athletes: Athlete[];
}

export function ProfileExampleCard({ athletes }: ProfileExampleCardProps) {
  const [selectedIndex, setSelectedIndex] = useState(0);

  if (athletes.length === 0) return null;

  const athlete = athletes[selectedIndex] ?? athletes[0];
  const primarySport = athlete.sports[0];
  const stats = primarySport ? topStats(athlete, primarySport.sport) : [];
  const milestone = athlete.milestones[0];
  const clipCount = athlete.clips.length;
  const location = [athlete.sector, athlete.district].filter(Boolean).join(', ');

  return (
    <article
      className="rounded-2xl border border-pitch/20 bg-white p-5 shadow-sm sm:p-6"
      aria-labelledby="sample-athlete"
    >
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line pb-3.5">
        <span className="text-xs font-bold uppercase tracking-wider text-pitch-dark">
          Profile example
        </span>
        {athletes.length > 1 && (
          <div className="flex flex-wrap gap-1.5" role="tablist" aria-label="Sample athlete sports">
            {athletes.map((item, index) => {
              const sportKey = item.sports[0]?.sport;
              const label = sportKey ? SPORT_CONFIG[sportKey].label : item.firstName;
              const active = index === selectedIndex;

              return (
                <button
                  key={item.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setSelectedIndex(index)}
                  className={`min-h-8 rounded-full px-3 text-xs font-semibold transition-colors ${
                    active
                      ? 'bg-pitch-dark text-white'
                      : 'bg-chalk text-mute hover:bg-pitch-soft hover:text-pitch-dark'
                  }`}
                >
                  {label}
                </button>
              );
            })}
          </div>
        )}
      </div>

      <div className="mt-4 flex items-start justify-between gap-3">
        <div className="flex items-center gap-3.5">
          <span
            className="grid size-12 shrink-0 place-items-center rounded-full bg-sun-soft font-display text-lg font-extrabold text-ink ring-1 ring-sun/50"
            aria-hidden="true"
          >
            {initials(fullName(athlete))}
          </span>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h3 id="sample-athlete" className="text-xl font-extrabold leading-tight text-ink">
                {fullName(athlete)}
              </h3>
              {athlete.verified && <VerifiedBadge compact />}
            </div>
            {primarySport && (
              <p className="mt-0.5 text-sm font-medium text-mute">
                {SPORT_CONFIG[primarySport.sport].label}
                {primarySport.position ? ` · ${positionLabel(primarySport.sport, primarySport.position)}` : ''}
                {` · ${athlete.age} yrs`}
              </p>
            )}
          </div>
        </div>
      </div>

      {athlete.bio && (
        <p className="mt-3 text-sm leading-relaxed text-ink/85">{athlete.bio}</p>
      )}

      <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs font-medium text-mute">
        <span className="inline-flex items-center gap-1.5">
          <MapPin size={14} className="shrink-0 text-pitch" aria-hidden="true" />
          {athlete.affiliations[0] ? `${athlete.affiliations[0]} (${athlete.district})` : location}
        </span>
        {(athlete.heightCm || athlete.weightKg) && (
          <span className="inline-flex items-center gap-1.5">
            <Ruler size={14} className="shrink-0 text-pitch" aria-hidden="true" />
            {[
              athlete.heightCm ? `${athlete.heightCm} cm` : null,
              athlete.weightKg ? `${athlete.weightKg} kg` : null,
            ]
              .filter(Boolean)
              .join(' · ')}
          </span>
        )}
        {clipCount > 0 && (
          <span className="inline-flex items-center gap-1.5">
            <Film size={14} className="shrink-0 text-pitch" aria-hidden="true" />
            {clipCount} {clipCount === 1 ? 'clip' : 'clips'}
          </span>
        )}
      </div>

      {stats.length > 0 && (
        <dl className="mt-4 grid grid-cols-3 gap-2 rounded-xl bg-chalk p-3 ring-1 ring-line/80">
          {stats.map(({ label, text }) => (
            <div key={label} className="min-w-0">
              <dt className="truncate text-[11px] font-medium text-mute">{label}</dt>
              <dd className="mt-0.5 truncate font-display text-base font-extrabold text-ink">
                {text}
              </dd>
            </div>
          ))}
        </dl>
      )}

      {milestone && (
        <div className="mt-4 flex items-start gap-2.5 border-t border-line pt-3.5 text-sm">
          <Trophy size={16} className="mt-0.5 shrink-0 text-pitch" aria-hidden="true" />
          <div className="min-w-0 flex-1">
            <p className="font-semibold text-ink">{milestone.title}</p>
            <p className="mt-0.5 flex flex-wrap items-center gap-1.5 text-xs text-mute">
              {milestone.verified && (
                <span className="inline-flex items-center gap-1 font-semibold text-pitch-dark">
                  <CheckCircle2 size={12} aria-hidden="true" />
                  Confirmed{milestone.source ? ` by ${milestone.source}` : ''}
                </span>
              )}
              {!milestone.verified && (
                <span className="inline-flex items-center gap-1">
                  <ShieldCheck size={12} aria-hidden="true" />
                  Self-reported milestone
                </span>
              )}
            </p>
          </div>
        </div>
      )}

      <div className="mt-4 flex items-center justify-between border-t border-line pt-3">
        <Link
          href={`/athletes/${athlete.slug}`}
          className="inline-flex min-h-10 items-center gap-2 text-sm font-bold text-pitch-dark underline-offset-4 hover:underline"
        >
          Open full profile <ArrowRight size={15} aria-hidden="true" />
        </Link>
        <Link
          href="/scout"
          className="text-xs font-semibold text-mute hover:text-pitch-dark hover:underline"
        >
          Browse directory
        </Link>
      </div>
    </article>
  );
}
