'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import {
  closeConversation,
  getConversations,
  getMessages,
  markConversationRead,
  respondToTrial,
  sendMessage,
  toShellConversation,
  type ApiMessage,
  type ConversationSummary,
} from '@/lib/api-messaging';
import { useSession } from '@/lib/session';
import { buttonClass } from '@/lib/ui';
import { ChatShell, type LiveChatHandlers } from './ChatShell';

const POLL_MS = 15_000;
const MESSAGE_LIMIT = 200;

function mergeMessages(current: ApiMessage[], incoming: ApiMessage[]): ApiMessage[] {
  const byId = new Map(current.map((message) => [message.id, message]));
  for (const message of incoming) {
    const previous = byId.get(message.id);
    // A poll that started before a reply to a trial invite may return its old status.
    if (previous?.trial?.response && !message.trial?.response) continue;
    byId.set(message.id, message);
  }

  return Array.from(byId.values())
    .sort((a, b) => Date.parse(a.sentAt) - Date.parse(b.sentAt) || a.id.length - b.id.length || a.id.localeCompare(b.id))
    .slice(-MESSAGE_LIMIT);
}

/**
 * The signed-in user's guardian-approved conversations.
 */
export function InboxClient() {
  const { accessToken, ready } = useSession();

  if (!ready) return <p className="text-mute" role="status">Loading your messages…</p>;

  if (!accessToken) {
    return (
      <div className="panel mx-auto max-w-xl p-6">
        <h2 className="text-2xl font-extrabold">Sign in to see your messages</h2>
        <p className="mt-2 text-sm text-mute">
          Conversations open after the athlete or their parent or guardian approves a contact request.
        </p>
        <Link href="/login" className={buttonClass('primary', 'md', 'mt-5')}>Sign in</Link>
      </div>
    );
  }

  return <LiveInbox token={accessToken} />;
}

function LiveInbox({ token }: { token: string }) {
  const [summaries, setSummaries] = useState<ConversationSummary[] | null>(null);
  const [messages, setMessages] = useState<Record<string, ApiMessage[]>>({});
  const [failed, setFailed] = useState(false);
  const openRef = useRef<string | null>(null);

  const refreshList = useCallback(
    () => getConversations(token).then(
      (list) => {
        setSummaries(list);
        setFailed(false);
      },
      () => setFailed(true),
    ),
    [token],
  );

  const refreshMessages = useCallback(async (conversationId: string) => {
    const list = await getMessages(token, conversationId);
    setMessages((current) => ({ ...current, [conversationId]: mergeMessages(current[conversationId] ?? [], list) }));
    await markConversationRead(token, conversationId);
    setSummaries((current) => current?.map((s) => (s.id === conversationId ? { ...s, unread: 0 } : s)) ?? current);
  }, [token]);

  useEffect(() => {
    void refreshList();
    const timer = window.setInterval(() => {
      if (document.visibilityState !== 'visible') return;
      void refreshList();
      if (openRef.current) void refreshMessages(openRef.current).catch(() => {});
    }, POLL_MS);
    return () => window.clearInterval(timer);
  }, [refreshList, refreshMessages]);

  const handlers: LiveChatHandlers = useMemo(() => ({
    onOpen: (conversationId) => {
      openRef.current = conversationId;
      void refreshMessages(conversationId).catch(() => {});
    },
    onSend: async (conversationId, payload) => {
      const message = await sendMessage(token, conversationId, payload);
      setMessages((current) => ({ ...current, [conversationId]: mergeMessages(current[conversationId] ?? [], [message]) }));
      void refreshList();
    },
    onAnswerTrial: async (conversationId, messageId, accepted) => {
      const updated = await respondToTrial(token, conversationId, messageId, accepted);
      setMessages((current) => ({
        ...current,
        [conversationId]: mergeMessages(current[conversationId] ?? [], [updated]),
      }));
    },
    onClose: async (conversationId) => {
      await closeConversation(token, conversationId);
      await refreshList();
    },
  }), [token, refreshList, refreshMessages]);

  const conversations = useMemo(
    () => (summaries ?? []).map((summary) => toShellConversation(summary, messages[summary.id] ?? [])),
    [summaries, messages],
  );

  if (failed && summaries === null) {
    return (
      <div role="alert" className="panel p-6 text-center">
        <p className="font-semibold text-danger">Could not load your messages.</p>
        <button type="button" onClick={() => void refreshList()} className={buttonClass('primary', 'md', 'mt-4')}>Try again</button>
      </div>
    );
  }

  if (summaries === null) return <p className="text-mute" role="status">Loading your messages…</p>;

  return (
    <>
      {failed && <p role="alert" className="mb-3 rounded-lg bg-red-50 p-2 text-sm text-danger">Connection lost. Retrying…</p>}
      <ChatShell initial={conversations} live={handlers} />
    </>
  );
}
