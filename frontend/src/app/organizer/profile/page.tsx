import type { Metadata } from 'next';
import { Contact } from 'lucide-react';
import { PageHeader } from '@/components/layout/PageHeader';
import { OrganizerProfileEditor } from '@/components/organizer/OrganizerProfileEditor';

export const metadata: Metadata = { title: 'My organiser profile' };

export default function OrganizerProfileEditPage() {
  return (
    <div className="container-page max-w-3xl py-8">
      <PageHeader
        icon={Contact}
        eyebrow="Event organiser"
        title="My organiser profile"
        description="Families see this when they open one of your events. It is public, like your events."
      />
      <OrganizerProfileEditor />
    </div>
  );
}
