'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { MessageSquare } from 'lucide-react';
import { getConversations, type ConversationSummary } from '@/lib/api-messaging';
import { Avatar } from '@/components/ui/Avatar';
import { CardLink, Empty, Section } from './parts';

/** The latest conversations, with unread counts, for anyone who can message. */
export function MessagesCard({ token }: { token: string }) {
  const [conversations, setConversations] = useState<ConversationSummary[] | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let active = true;
    getConversations(token)
      .then((list) => { if (active) setConversations(list); })
      .catch(() => { if (active) setFailed(true); });
    return () => { active = false; };
  }, [token]);

  const unread = conversations?.reduce((sum, conversation) => sum + conversation.unread, 0) ?? 0;

  return (
    <Section
      id="messages-card"
      title="Messages"
      icon={MessageSquare}
      description={unread ? `${unread} unread` : 'Conversations families have approved'}
      action={<CardLink href="/inbox">Inbox</CardLink>}
    >
      {failed ? (
        <Empty>Could not load your messages.</Empty>
      ) : conversations === null ? (
        <p className="text-sm text-mute" role="status">Loading messages…</p>
      ) : conversations.length === 0 ? (
        <Empty>No conversations yet. A conversation opens when a family approves a contact request.</Empty>
      ) : (
        <ul className="-mx-2 divide-y divide-line/70">
          {conversations.slice(0, 4).map((conversation) => (
            <li key={conversation.id}>
              <Link href="/inbox" className="flex items-center gap-3 rounded-xl px-2 py-2.5 hover:bg-chalk">
                <Avatar name={conversation.with.name} size="sm" />
                <span className="min-w-0 flex-1">
                  <span className="flex items-center justify-between gap-2">
                    <span className="truncate text-sm font-semibold">{conversation.with.name}</span>
                    {conversation.unread > 0 && (
                      <span className="rounded-full bg-pitch px-2 text-[11px] font-bold leading-5 text-white">{conversation.unread}</span>
                    )}
                  </span>
                  <span className="block truncate text-xs text-mute">
                    About {conversation.athlete.name}
                    {conversation.lastMessage?.body ? ` · ${conversation.lastMessage.body}` : ''}
                  </span>
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </Section>
  );
}
