'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { getMilestonePost, type MilestonePost } from '@/lib/api-public';
import { useSession } from '@/lib/session';
import { MilestonePostCard } from './MilestonePostCard';

export function MilestonePostView({ id }: { id: string }) {
  const { accessToken, ready } = useSession();
  const [item, setItem] = useState<MilestonePost | null>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!accessToken) return;
    let active = true;
    getMilestonePost(accessToken, id).then(({ data }) => { if (active) setItem(data); })
      .catch((cause) => { if (active) setError(cause instanceof Error ? cause.message : 'Could not load this milestone.'); });
    return () => { active = false; };
  }, [accessToken, id]);

  return (
    <div className="container-page space-y-4 py-6">
      <Link href="/feed" className="text-sm font-semibold text-pitch-dark underline">Back to feed</Link>
      <div className="max-w-3xl">
        {!ready ? <p role="status">Loading…</p>
          : !accessToken ? <p><Link href="/login" className="font-semibold underline">Sign in</Link> to see this milestone.</p>
            : error ? <p role="alert" className="text-danger">{error}</p>
              : item ? <MilestonePostCard item={item} token={accessToken} /> : <p role="status">Loading milestone…</p>}
      </div>
    </div>
  );
}
