import type { Metadata } from 'next';
import { Contact } from 'lucide-react';
import { PageHeader } from '@/components/layout/PageHeader';
import { CoachProfileEditor } from '@/components/coach/CoachProfileEditor';

export const metadata: Metadata = { title: 'My coach profile' };

export default function CoachProfileEditPage() {
  return (
    <div className="container-page max-w-3xl py-8">
      <PageHeader
        icon={Contact}
        eyebrow="Coach"
        title="My coach profile"
        description="Families and clubs see this on your profile page. Your coach notes and club page link to it."
      />
      <CoachProfileEditor />
    </div>
  );
}
