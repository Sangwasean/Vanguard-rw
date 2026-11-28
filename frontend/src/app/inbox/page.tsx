import type { Metadata } from 'next';
import { InboxClient } from '@/components/chat/InboxClient';
import { PageHeader } from '@/components/layout/PageHeader';
import { MessageSquare } from 'lucide-react';

export const metadata: Metadata = { title: 'Messages' };

export default function InboxPage() {
  return (
    <div className="container-page py-8">
      <PageHeader icon={MessageSquare} title="Messages" description="Conversations open after a family approves a contact request." />
      <InboxClient />
    </div>
  );
}
