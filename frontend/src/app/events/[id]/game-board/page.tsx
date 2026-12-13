import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { isLiveEventId } from '@/lib/api-events';
import { BasketballGameBoardPage } from '@/components/events/BasketballGameBoardPage';

type Props = { params: Promise<{ id: string }> };

export const metadata: Metadata = { title: 'Basketball game board' };

export default async function GameBoardRoute({ params }: Props) {
  const { id } = await params;
  if (!isLiveEventId(id)) notFound();
  return <BasketballGameBoardPage eventId={id} />;
}
