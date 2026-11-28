import { BadgeCheck } from 'lucide-react';

export function VerifiedBadge({ compact = false }: { compact?: boolean }) {
  return (
    <span
      title="Date of birth confirmed from a National ID, birth certificate, passport or school ID"
      className="inline-flex items-center gap-1 rounded-full bg-sun-soft px-2 py-0.5 text-xs font-semibold text-ink ring-1 ring-sun"
    >
      <BadgeCheck className="h-3.5 w-3.5 text-[#8a6500]" aria-hidden="true" />
      {compact ? 'Verified' : 'ID verified'}
    </span>
  );
}
