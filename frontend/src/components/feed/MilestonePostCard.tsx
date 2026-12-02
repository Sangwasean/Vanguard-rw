import Link from 'next/link';
import { Award } from 'lucide-react';
import type { MilestonePost } from '@/lib/api-public';
import { SPORT_CONFIG } from '@/lib/sports';
import { formatDate } from '@/lib/utils';
import { MilestoneActions } from './MilestoneActions';

export function MilestonePostCard({ item, token }: { item: MilestonePost; token: string }) {
  const { milestone } = item;
  const { coverUrl, videoUrl, links } = milestone.attachments;

  return (
    <article className="panel space-y-3 p-4">
      <div>
        <p className="flex items-center gap-2 text-xs font-bold text-pitch-dark">
          <Award className="h-4 w-4" aria-hidden="true" />{milestone.athleteName} · {SPORT_CONFIG[milestone.sport].label}
        </p>
        <h2 className="mt-1 text-lg font-extrabold">
          <Link href={`/feed/milestones/${milestone.id}`} className="hover:underline">{milestone.title}</Link>
        </h2>
        <p className="text-sm text-mute">Achieved {formatDate(milestone.achievedOn)}</p>
      </div>
      {milestone.body && <p className="whitespace-pre-wrap break-words text-sm">{milestone.body}</p>}
      {coverUrl && (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={coverUrl} alt={`Cover for ${milestone.title}`} loading="lazy" referrerPolicy="no-referrer"
          className="max-h-96 w-full rounded-lg object-contain bg-chalk" />
      )}
      {videoUrl && (
        <div className="space-y-1">
          <video src={videoUrl} controls preload="none" poster={coverUrl ?? undefined} className="max-h-96 w-full rounded-lg bg-ink" aria-label={`Video for ${milestone.title}`} />
          <a href={videoUrl} target="_blank" rel="noreferrer" className="text-sm font-semibold text-lake underline">Open video</a>
        </div>
      )}
      {links.length > 0 && (
        <ul className="space-y-1 break-all text-sm">
          {links.map((url) => <li key={url}><a href={url} target="_blank" rel="noreferrer" className="text-lake underline">{url}</a></li>)}
        </ul>
      )}
      {milestone.mentions.length > 0 && (
        <ul className="flex flex-wrap gap-2 text-sm font-medium text-pitch-dark">
          {milestone.mentions.map((tag, index) => (
            <li key={index} className="rounded-full bg-pitch-soft px-2 py-1">
              {tag.href ? <Link href={tag.href} className="hover:underline">@{tag.name}</Link> : `@${tag.name}`}
            </li>
          ))}
        </ul>
      )}
      <p className="text-xs text-mute">Posted {formatDate(item.occurredAt, true)}</p>
      <MilestoneActions milestone={milestone} token={token} />
    </article>
  );
}
