import { BadgeCheck } from 'lucide-react';

/** `organisation` badges say "Verified" and explain that Vanguard checked the club, not an ID document. */
export function VerifiedBadge({ compact = false, organisation = false }: { compact?: boolean; organisation?: boolean }) {
  return (
    <span
      title={organisation ? 'Checked by the Vanguard team' : 'Date of birth confirmed from a National ID, birth certificate, passport or school ID'}
      className="inline-flex items-center gap-1 rounded-full bg-sun-soft px-2 py-0.5 text-xs font-semibold text-ink ring-1 ring-sun"
    >
      <BadgeCheck className="h-3.5 w-3.5 text-[#8a6500]" aria-hidden="true" />
      {compact || organisation ? 'Verified' : 'ID verified'}
    </span>
  );
}
