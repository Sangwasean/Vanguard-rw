import { BadgeCheck } from 'lucide-react';
import Link from 'next/link';
import type { Milestone } from '@/lib/types';
import { SPORT_CONFIG } from '@/lib/sports';
import { formatDate } from '@/lib/utils';

export function MilestoneTimeline({ milestones }: { milestones: Milestone[] }) {
  if (milestones.length === 0) {
    return <p className="panel p-4 text-sm text-mute">No milestones added yet.</p>;
  }
  const sorted = [...milestones].sort((a, b) => b.achievedOn.localeCompare(a.achievedOn));
  return (
    <ol className="relative ml-2 border-l-2 border-line">
      {sorted.map((m) => (
        <li key={m.id} className="relative pb-6 pl-6 last:pb-0">
          <span
            aria-hidden="true"
            className={`absolute -left-[9px] top-1 h-4 w-4 rounded-full border-2 border-white ${m.verified ? 'bg-sun' : 'bg-line'}`}
          />
          <time dateTime={m.achievedOn} className="text-xs font-medium text-mute">{formatDate(m.achievedOn)}</time>
          <p className="font-semibold leading-snug">
            {m.publishedAt ? <Link href={`/feed/milestones/${m.id}`} className="hover:underline">{m.title}</Link> : m.title}
          </p>
          <p className="mt-1 flex flex-wrap items-center gap-x-2 text-xs text-mute">
            <span>{SPORT_CONFIG[m.sport].label}</span>
            {m.verified ? (
              <span className="inline-flex items-center gap-1 font-medium text-[#8a6500]">
                <BadgeCheck className="h-3.5 w-3.5" aria-hidden="true" />
                Confirmed{m.source ? ` by ${m.source}` : ''}
              </span>
            ) : (
              <span>Not yet confirmed</span>
            )}
          </p>
        </li>
      ))}
    </ol>
  );
}
