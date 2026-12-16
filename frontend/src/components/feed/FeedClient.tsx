'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { CalendarDays, Megaphone } from 'lucide-react';
import { getFeed, type FeedItem } from '@/lib/api-public';
import { EVENT_TYPE_LABEL } from '@/lib/events';
import { apiRole, PROFILE_OWNER_ROLES, useSession } from '@/lib/session';
import { SPORT_CONFIG } from '@/lib/sports';
import { buttonClass } from '@/lib/ui';
import { formatDate, formatRwf } from '@/lib/utils';
import { VerifiedBadge } from '@/components/ui/VerifiedBadge';
import { MilestoneComposer } from './MilestoneComposer';
import { MatchResultPostCard } from './MatchResultPostCard';
import { MilestonePostCard } from './MilestonePostCard';

interface FeedState {
  items: FeedItem[];
  page: number;
  lastPage: number;
}

export function FeedClient() {
  const { accessToken, apiUser, ready } = useSession();
  const role = apiRole(apiUser);
  const [feed, setFeed] = useState<FeedState | null>(null);
  const [page, setPage] = useState(1);
  // Starts true: the first page is requested as soon as the session has a token.
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [retry, setRetry] = useState(0);

  useEffect(() => {
    if (!accessToken) return;
    let active = true;
    getFeed(accessToken, page)
      .then((response) => {
        if (!active) return;
        setFeed((previous) => ({
          items: page > 1 && previous
            ? [...new Map([...previous.items, ...response.data].map((item) => [item.id, item])).values()]
            : response.data,
          page: response.meta.current_page,
          lastPage: response.meta.last_page,
        }));
      })
      .catch((cause) => {
        if (active) setError(cause instanceof Error ? cause.message : 'The feed could not be loaded.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [accessToken, page, retry]);

  if (!ready) {
    return <p className="text-mute" role="status">Loading…</p>;
  }

  if (!accessToken) {
    return (
      <div className="panel max-w-3xl p-6">
        <h2 className="text-xl font-extrabold">Sign in to see your feed</h2>
        <p className="mt-2 text-sm text-mute">
          The feed shows athlete milestones, match results, club announcements and new events.
        </p>
        <div className="mt-5 flex flex-wrap gap-3">
          <Link href="/login" className={buttonClass('primary', 'md')}>Sign in</Link>
          <Link href="/events" className={buttonClass('outline', 'md')}>Browse events</Link>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-3xl space-y-4" aria-busy={loading}>
      {role && PROFILE_OWNER_ROLES.includes(role) && (
        <MilestoneComposer token={accessToken} onPublished={(item) => {
          setFeed((previous) => ({ items: [item, ...(previous?.items.filter((post) => post.id !== item.id) ?? [])], page: 1, lastPage: previous?.lastPage ?? 1 }));
          setError('');
          setPage(1);
          setRetry((value) => value + 1);
        }} />
      )}
      {error && (
        <div role="alert" className="panel p-6 text-center">
          <p className="font-semibold text-danger">{error}</p>
          <button type="button" onClick={() => { setLoading(true); setError(''); setRetry((n) => n + 1); }} className={buttonClass('primary', 'md', 'mt-4')}>
            Try again
          </button>
        </div>
      )}

      {!feed && loading && <p className="text-mute" role="status">Loading the feed…</p>}

      {feed && feed.items.length === 0 && (
        <div className="panel p-6 text-center">
          <p className="font-semibold">Nothing here yet</p>
          <p className="mt-1 text-sm text-mute">Milestones, match results, club announcements and new events will appear here as they are published.</p>
          <Link href="/orgs" className={buttonClass('outline', 'md', 'mt-4')}>Explore clubs</Link>
        </div>
      )}

      {feed?.items.map((item) => <FeedCard key={item.id} item={item} token={accessToken} />)}

      {feed && feed.page < feed.lastPage && (
        <div className="text-center">
          <button type="button" disabled={loading} onClick={() => { setLoading(true); setError(''); setPage(feed.page + 1); }} className={buttonClass('outline', 'md')}>
            {loading ? 'Loading…' : 'Show more'}
          </button>
        </div>
      )}
    </div>
  );
}

function FeedCard({ item, token }: { item: FeedItem; token: string }) {
  if (item.kind === 'MILESTONE') return <MilestonePostCard item={item} token={token} />;
  if (item.kind === 'MATCH_RESULT') return <MatchResultPostCard item={item} token={token} />;
  if (item.kind === 'EVENT') {
    const { event } = item;
    return (
      <article className="panel p-4">
        <p className="flex items-center gap-2 text-xs font-bold text-pitch-dark">
          <CalendarDays className="h-4 w-4" aria-hidden="true" />
          New {EVENT_TYPE_LABEL[event.type].toLowerCase()} · {SPORT_CONFIG[event.sport].label}
        </p>
        <h2 className="mt-2 text-lg font-extrabold leading-tight">
          <Link href={`/events/${event.id}`} className="hover:underline">{event.title}</Link>
        </h2>
        <p className="mt-1 text-sm text-mute">
          {event.host} · {formatDate(event.startsAt, true)} · {event.venue}, {event.district}
        </p>
        <p className="mt-1 text-sm font-semibold text-pitch-dark">
          Ages {event.minAge}–{event.maxAge} · {formatRwf(event.feeRwf)}
        </p>
        <p className="mt-3 text-xs text-mute">Published {formatDate(item.occurredAt)}</p>
      </article>
    );
  }

  if (item.kind !== 'ANNOUNCEMENT' || !item.organization?.slug) return null;

  return (
    <article className="panel p-4">
      <p className="flex flex-wrap items-center gap-2 text-xs font-bold text-pitch-dark">
        <Megaphone className="h-4 w-4" aria-hidden="true" />
        <Link href={`/orgs/${item.organization.slug}`} className="hover:underline">{item.organization.name}</Link>
        {item.organization.verified && <VerifiedBadge compact />}
      </p>
      <p className="mt-2 whitespace-pre-line text-sm leading-relaxed">{item.body}</p>
      <p className="mt-3 text-xs text-mute">{formatDate(item.occurredAt, true)}</p>
    </article>
  );
}
