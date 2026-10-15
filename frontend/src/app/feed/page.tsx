import type { Metadata } from 'next';
import { getFeed } from '@/lib/api';
import { FeedClient } from '@/components/feed/FeedClient';

export const metadata: Metadata = { title: 'Feed' };

export default async function FeedPage() {
  return (
    <div className="container-page py-6">
      <h1 className="mb-4 text-3xl font-extrabold">Feed</h1>
      <FeedClient initial={await getFeed()} />
    </div>
  );
}
