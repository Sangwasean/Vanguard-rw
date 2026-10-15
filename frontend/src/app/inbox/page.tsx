import type { Metadata } from 'next';
import { getConversations } from '@/lib/api';
import { ChatShell } from '@/components/chat/ChatShell';

export const metadata: Metadata = { title: 'Messages' };

export default async function InboxPage() {
  return (
    <div className="container-page py-6">
      <h1 className="mb-4 text-3xl font-extrabold">Messages</h1>
      <ChatShell initial={await getConversations()} />
    </div>
  );
}
