import type { Metadata } from 'next';
import { FeedClient } from '@/components/feed/FeedClient';
import { PageHeader } from '@/components/layout/PageHeader';
import { Newspaper } from 'lucide-react';

export const metadata: Metadata = { title: 'Feed' };

export default function FeedPage() {
  return (
    <div className="container-page py-8">
      <PageHeader icon={Newspaper} title="Feed" description="Athlete milestones, club announcements and new events across Rwanda." />
      <FeedClient />
    </div>
  );
}
