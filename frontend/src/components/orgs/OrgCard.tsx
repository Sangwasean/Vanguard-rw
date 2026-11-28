import Link from 'next/link';
import { MapPin } from 'lucide-react';
import { ORG_TYPE_LABEL, type Org } from '@/lib/orgs';
import { SPORT_CONFIG } from '@/lib/sports';
import { Avatar } from '@/components/ui/Avatar';
import { Chip } from '@/components/ui/Chip';
import { VerifiedBadge } from '@/components/ui/VerifiedBadge';

export function OrgCard({ org, athleteCount, eventCount }: { org: Org; athleteCount: number; eventCount: number }) {
  return (
    <article className="panel flex flex-col p-4">
      <div className="flex items-start gap-3">
        <Avatar name={org.name} size="md" />
        <div className="min-w-0 flex-1">
          <h3 className="text-lg font-bold leading-tight"><Link href={`/orgs/${org.slug}`} className="hover:underline">{org.name}</Link></h3>
          <p className="mt-0.5 flex items-center gap-1 text-sm text-mute"><MapPin className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />{org.sector}, {org.district}</p>
        </div>
      </div>
      <div className="mt-3 flex flex-wrap gap-2">
        {org.verified && <VerifiedBadge compact organisation />}
        <Chip>{ORG_TYPE_LABEL[org.type]}</Chip>
        {org.sports.map((s) => <Chip key={s} tone="green">{SPORT_CONFIG[s].label}</Chip>)}
      </div>
      <p className="mt-3 line-clamp-2 text-sm text-mute">{org.description}</p>
      <div className="mt-3 flex items-center justify-between border-t border-line pt-3 text-sm">
        <span className="text-mute">
          {org.type !== 'FEDERATION' && <>{athleteCount} {athleteCount === 1 ? 'athlete' : 'athletes'} listed, </>}
          {eventCount} {eventCount === 1 ? 'event' : 'events'}
        </span>
        <Link href={`/orgs/${org.slug}`} className="font-semibold text-pitch-dark hover:underline">View page</Link>
      </div>
    </article>
  );
}