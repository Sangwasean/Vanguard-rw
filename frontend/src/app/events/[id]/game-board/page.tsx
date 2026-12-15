import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { isLiveEventId } from '@/lib/api-events';
import { MatchGameBoardRouter } from '@/components/events/MatchGameBoardRouter';

type Props = { params: Promise<{ id: string }> };

export const metadata: Metadata = { title: 'Match game board' };

export default async function GameBoardRoute({ params }: Props) {
  const { id } = await params;
  if (!isLiveEventId(id)) notFound();
  return <MatchGameBoardRouter eventId={id} />;
}
