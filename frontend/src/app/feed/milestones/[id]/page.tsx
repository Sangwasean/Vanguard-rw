import type { Metadata } from 'next';
import { MilestonePostView } from '@/components/feed/MilestonePostView';

export const metadata: Metadata = { title: 'Milestone' };

export default async function MilestonePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <MilestonePostView key={id} id={id} />;
}
