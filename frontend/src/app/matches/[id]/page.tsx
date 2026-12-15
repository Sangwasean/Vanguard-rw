import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { isLiveEventId } from '@/lib/api-events';
import { MatchDetailClient } from '@/components/matches/MatchDetailClient';

type Props = { params: Promise<{ id: string }> };

// Line-ups can include minors: keep match pages out of search and their details out of metadata.
export const metadata: Metadata = { title: 'Match centre', robots: { index: false } };

export default async function MatchPage({ params }: Props) {
  const { id } = await params;
  if (!isLiveEventId(id)) notFound();

  return (
    <div className="container-page py-8">
      <MatchDetailClient id={id} />
    </div>
  );
}
