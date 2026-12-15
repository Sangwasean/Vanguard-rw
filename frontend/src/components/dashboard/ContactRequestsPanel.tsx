'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { CalendarDays, Check, Inbox, X } from 'lucide-react';
import { decideContactRequest, getContactRequests, type ContactRequestItem } from '@/lib/api-messaging';
import { buttonClass } from '@/lib/ui';
import { formatDate, fullName } from '@/lib/utils';
import { Avatar } from '@/components/ui/Avatar';
import { VerifiedBadge } from '@/components/ui/VerifiedBadge';
import { MessageBody } from '@/components/chat/MessageBody';
import { Empty, Section } from './parts';

const STATUS_TEXT: Record<ContactRequestItem['status'], string> = {
  PENDING: 'Waiting for you',
  APPROVED: 'Approved',
  DENIED: 'Declined',
};

/** Requests from scouts, coaches and clubs to contact the signed-in guardian's athletes. */
export function ContactRequestsPanel({ token }: { token: string }) {
  const [items, setItems] = useState<ContactRequestItem[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    getContactRequests(token, 'received')
      .then((list) => {
        if (active) setItems(list);
      })
      .catch(() => {
        if (active) setFailed(true);
      });
    return () => {
      active = false;
    };
  }, [token]);

  async function decide(id: string, decision: 'approve' | 'deny') {
    setBusyId(id);
    setError('');
    try {
      const updated = await decideContactRequest(token, id, decision);
      setItems((current) => current?.map((item) => (item.id === id ? updated : item)) ?? current);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not save your answer. Try again.');
    } finally {
      setBusyId(null);
    }
  }

  const pending = items?.filter((item) => item.status === 'PENDING').length ?? 0;

  return (
    <Section icon={Inbox} id="contact-requests-h" title={pending ? `Requests to contact your athletes (${pending})` : 'Requests to contact your athletes'}>
      <p className="mb-3 text-sm text-mute">Nobody can message you about your athlete until you approve. You can read every message and close a conversation at any time.</p>
      {error && <p role="alert" className="mb-3 rounded-lg bg-red-50 p-2 text-sm text-danger">{error}</p>}
      {failed ? (
        <Empty>Could not load contact requests. Refresh the page to try again.</Empty>
      ) : items === null ? (
        <p className="text-sm text-mute" role="status">Loading requests…</p>
      ) : items.length === 0 ? (
        <Empty>No requests yet.</Empty>
      ) : (
        <ul className="divide-y divide-line">
          {items.map((item) => (
            <li key={item.id} className="py-3 first:pt-0 last:pb-0">
              <div className="flex flex-wrap items-center gap-2">
                <Avatar name={item.requester.name} src={item.requester.avatarUrl} size="xs" />
                {item.requester.role === 'SCOUT' || item.requester.role === 'COACH' ? (
                  <Link
                    href={`/${item.requester.role === 'SCOUT' ? 'scouts' : 'coaches'}/${item.requester.id}`}
                    className="font-semibold text-pitch-dark underline-offset-2 hover:underline"
                  >
                    {item.requester.name}
                    <span className="font-normal text-mute"> · {item.requester.role === 'SCOUT' ? 'Scout' : 'Coach'}</span>
                  </Link>
                ) : (
                  <p className="font-semibold">{item.requester.name}</p>
                )}
                {item.requester.verified && <VerifiedBadge compact />}
                <span className="text-sm text-mute">{item.recipientIsAthlete ? 'wants to contact you' : `about ${fullName(item.athlete)}`}</span>
                <span className="ml-auto text-xs font-semibold text-mute">{STATUS_TEXT[item.status]}</span>
              </div>
              <p className="mt-1 whitespace-pre-line break-words text-sm"><MessageBody body={item.message} /></p>
              {item.trial && (
                <p className="mt-2 flex items-start gap-2 rounded-lg bg-chalk p-2 text-sm">
                  <CalendarDays className="mt-0.5 h-4 w-4 shrink-0 text-pitch" aria-hidden="true" />
                  <span>Trial invite: <span className="font-semibold">{item.trial.eventTitle}</span>, {formatDate(item.trial.startsAt, true)}, {item.trial.venue}</span>
                </p>
              )}
              <p className="mt-1 text-xs text-mute">Sent {formatDate(item.sentAt)}</p>
              {item.status === 'PENDING' ? (
                <div className="mt-2 flex gap-2">
                  <button type="button" disabled={busyId === item.id} onClick={() => void decide(item.id, 'approve')} className={buttonClass('primary', 'sm')}>
                    <Check className="h-4 w-4" aria-hidden="true" />Approve
                  </button>
                  <button type="button" disabled={busyId === item.id} onClick={() => void decide(item.id, 'deny')} className={buttonClass('outline', 'sm')}>
                    <X className="h-4 w-4" aria-hidden="true" />Decline
                  </button>
                </div>
              ) : item.status === 'APPROVED' && item.conversationId ? (
                <Link href="/inbox" className={buttonClass('ghost', 'sm', 'mt-2')}>Open conversation</Link>
              ) : null}
            </li>
          ))}
        </ul>
      )}
    </Section>
  );
}
