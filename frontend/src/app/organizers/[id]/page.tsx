import type { Metadata } from 'next';
import { OrganizerProfileView } from '@/components/organizer/OrganizerProfileView';

type Props = { params: Promise<{ id: string }> };

export const metadata: Metadata = { title: 'Event organiser' };

/** Public, like the events themselves: anyone can see who runs a camp or tryout. */
export default async function OrganizerProfilePage({ params }: Props) {
  const { id } = await params;
  return (
    <div className="container-page py-8">
      <OrganizerProfileView organizerId={id} />
    </div>
  );
}
