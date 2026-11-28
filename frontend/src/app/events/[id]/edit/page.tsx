import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { isLiveEventId } from '@/lib/api-events';
import { EditEventClient } from '@/components/events/EditEventClient';

export const metadata: Metadata = { title: 'Edit event', robots: { index: false } };

export default async function EditEventPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!isLiveEventId(id)) notFound();

  return (
    <div className="container-page py-6 pb-10">
      <EditEventClient id={id} />
    </div>
  );
}
