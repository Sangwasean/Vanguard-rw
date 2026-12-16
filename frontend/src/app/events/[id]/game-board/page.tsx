import { notFound } from 'next/navigation';
import { eventPageMetadata, isLiveEventId } from '@/lib/api-events';
import { GameBoardPage } from '@/components/events/GameBoardPage';

type Props = { params: Promise<{ id: string }> };

export const generateMetadata = eventPageMetadata({ title: 'Match game board' });

export default async function GameBoardRoute({ params }: Props) {
  const { id } = await params;
  if (!isLiveEventId(id)) notFound();
  return <GameBoardPage eventId={id} />;
}
