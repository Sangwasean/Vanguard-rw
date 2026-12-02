'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { getContactRequests, type ContactRequestItem, type ContactRequestStatus } from '@/lib/api-messaging';
import { formatDate, fullName } from '@/lib/utils';
import { Chip } from '@/components/ui/Chip';

const STATUS_LABEL: Record<ContactRequestStatus, string> = {
  PENDING: 'Waiting for a response',
  APPROVED: 'Approved',
  DENIED: 'Declined',
};

const STATUS_TONE: Record<ContactRequestStatus, 'green' | 'neutral' | 'sun'> = {
  PENDING: 'sun',
  APPROVED: 'green',
  DENIED: 'neutral',
};

/**
 * Contact requests the signed-in scout, coach or club has sent, newest first.
 * `limit` shows only the most recent few (used on the dashboard).
 */
export function SentRequestsList({ token, limit }: { token: string; limit?: number }) {
  const [requests, setRequests] = useState<ContactRequestItem[] | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let active = true;
    getContactRequests(token, 'sent')
      .then((items) => {
        if (active) setRequests(items);
      })
      .catch(() => {
        if (active) setFailed(true);
      });
    return () => {
      active = false;
    };
  }, [token]);

  if (failed) {
    return <p className="rounded-lg bg-chalk p-4 text-sm text-mute">Could not load your requests. Refresh the page to try again.</p>;
  }
  if (requests === null) {
    return <p className="text-sm text-mute" role="status">Loading your requests…</p>;
  }
  if (requests.length === 0) {
    return (
      <p className="rounded-lg bg-chalk p-4 text-sm text-mute">
        You have not contacted any athletes yet. <Link href="/scout" className="font-semibold text-lake underline">Discover athletes</Link>
      </p>
    );
  }

  const shown = limit ? requests.slice(0, limit) : requests;

  return (
    <ul className="divide-y divide-line">
      {shown.map((request) => (
        <li key={request.id} className="flex flex-wrap items-start gap-3 py-3 first:pt-0 last:pb-0">
          <div className="min-w-0 flex-1">
            <Link href={`/athletes/${request.athlete.slug}`} className="font-semibold hover:underline">
              {fullName(request.athlete)}
            </Link>
            <p className="text-sm text-mute">
              Age {request.athlete.age}, {request.athlete.district} · sent {formatDate(request.sentAt)}
              {request.trial ? ` · trial: ${request.trial.eventTitle}` : ''}
            </p>
            {!limit && <p className="mt-1 line-clamp-2 text-sm">{request.message}</p>}
          </div>
          <div className="flex shrink-0 items-center gap-2">
            <Chip tone={STATUS_TONE[request.status]}>
              {request.status === 'PENDING' && request.recipientIsAthlete === true ? 'Waiting for athlete' : STATUS_LABEL[request.status]}
            </Chip>
            {request.status === 'APPROVED' && request.conversationId && (
              <Link href="/inbox" className="text-sm font-semibold text-pitch-dark hover:underline">Open chat</Link>
            )}
          </div>
        </li>
      ))}
    </ul>
  );
}
