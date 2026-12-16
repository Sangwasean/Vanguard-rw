import { notFound } from 'next/navigation';
import { eventPageMetadata, isLiveEventId } from '@/lib/api-events';
import { LiveEventPage } from '@/components/events/LiveEventPage';

type Props = { params: Promise<{ id: string }> };

export const generateMetadata = eventPageMetadata({ title: 'Event' });

/** Events load in the browser so organisers also see their unpublished events and owner tools. */
export default async function EventPage({ params }: Props) {
  const { id } = await params;
  if (!isLiveEventId(id)) notFound();
  return <LiveEventPage id={id} />;
}
