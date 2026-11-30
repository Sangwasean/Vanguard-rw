'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { getMyCoachRequests, withdrawCoachRequest, type CoachJoinRequest } from '@/lib/api-coaches';
import { buttonClass } from '@/lib/ui';
import { formatDate } from '@/lib/utils';
import { Chip } from '@/components/ui/Chip';

const STATUS_LABEL: Record<CoachJoinRequest['status'], string> = {
  PENDING: 'Waiting for the club',
  ACCEPTED: 'Accepted',
  DECLINED: 'Declined',
};

/** The clubs a coach asked to join, with requests still waiting first. Hidden when there are none. */
export function MyCoachRequests({ token }: { token: string }) {
  const [requests, setRequests] = useState<CoachJoinRequest[] | null>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    getMyCoachRequests(token)
      .then((list) => { if (active) setRequests(list.filter((item) => item.status !== 'ACCEPTED')); })
      .catch(() => { if (active) setRequests([]); });
    return () => { active = false; };
  }, [token]);

  async function withdraw(request: CoachJoinRequest) {
    setError('');
    try {
      await withdrawCoachRequest(token, request.id);
      setRequests((list) => (list ?? []).filter((item) => item.id !== request.id));
    } catch {
      setError('Could not withdraw this request. Try again.');
    }
  }

  if (!requests || requests.length === 0) return null;

  const sorted = [...requests].sort((a, b) => Number(b.status === 'PENDING') - Number(a.status === 'PENDING'));

  return (
    <section className="panel p-5" aria-labelledby="my-coach-requests-h">
      <h2 id="my-coach-requests-h" className="font-bold">My club requests</h2>
      <ul className="mt-3 divide-y divide-line/70">
        {sorted.map((request) => (
          <li key={request.id} className="flex flex-wrap items-center justify-between gap-3 py-2.5">
            <span className="min-w-0">
              {request.organization ? (
                <Link href={`/orgs/${request.organization.slug}`} className="block truncate font-semibold hover:underline">{request.organization.name}</Link>
              ) : null}
              <span className="block text-xs text-mute">
                {request.status === 'PENDING' && request.createdAt ? `Sent ${formatDate(request.createdAt)}` : null}
                {request.status === 'DECLINED' && request.respondedAt ? `Declined ${formatDate(request.respondedAt)}` : null}
              </span>
            </span>
            <span className="flex items-center gap-2">
              <Chip>{STATUS_LABEL[request.status]}</Chip>
              {request.status === 'PENDING' && (
                <button type="button" onClick={() => void withdraw(request)} className={buttonClass('ghost', 'sm')}>Withdraw</button>
              )}
            </span>
          </li>
        ))}
      </ul>
      {error && <p role="alert" className="mt-2 text-sm text-danger">{error}</p>}
    </section>
  );
}
