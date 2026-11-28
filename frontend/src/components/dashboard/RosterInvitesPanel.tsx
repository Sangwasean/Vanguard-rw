'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { Building2, Check, X } from 'lucide-react';
import { getMyRosterInvites, respondToRosterInvite, type RosterEntry } from '@/lib/api-orgs';
import { buttonClass } from '@/lib/ui';
import { fullName } from '@/lib/utils';
import { Chip } from '@/components/ui/Chip';
import { VerifiedBadge } from '@/components/ui/VerifiedBadge';
import { Section } from './parts';

/**
 * Academies and clubs that invited the guardian's athletes, and the rosters they are on.
 * Hidden when there is nothing to show.
 */
export function RosterInvitesPanel({ token }: { token: string }) {
  const [entries, setEntries] = useState<RosterEntry[] | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    getMyRosterInvites(token)
      .then((list) => {
        if (active) setEntries(list);
      })
      .catch(() => {
        if (active) setEntries([]);
      });
    return () => {
      active = false;
    };
  }, [token]);

  async function respond(entry: RosterEntry, action: 'confirm' | 'decline' | 'leave') {
    if (busyId) return;
    setBusyId(entry.id);
    setError('');
    try {
      const updated = await respondToRosterInvite(token, entry.id, action);
      setEntries((current) => (current ?? [])
        .map((e) => (e.id === updated.id ? { ...e, ...updated } : e))
        .filter((e) => e.status === 'PENDING' || e.status === 'CONFIRMED'));
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not save your answer. Try again.');
    } finally {
      setBusyId(null);
    }
  }

  if (!entries || entries.length === 0) return null;

  return (
    <Section icon={Building2} id="roster-invites-h" title="Academies and clubs">
      {error && <p role="alert" className="mb-3 text-sm text-danger">{error}</p>}
      <ul className="divide-y divide-line">
        {entries.map((entry) => {
          const org = entry.organization;
          const athleteName = fullName(entry.athlete);
          return (
            <li key={entry.id} className="flex flex-wrap items-center gap-3 py-3 first:pt-0 last:pb-0">
              <div className="min-w-0 flex-1">
                <p className="font-semibold">
                  {org ? <Link href={`/orgs/${org.slug}`} className="hover:underline">{org.name}</Link> : 'An organisation'}
                  {org?.verified && <span className="ml-2 align-middle"><VerifiedBadge compact /></span>}
                </p>
                <p className="text-sm text-mute">
                  {entry.status === 'CONFIRMED'
                    ? `${athleteName} is listed on the public roster.`
                    : entry.initiatedBy === 'GUARDIAN'
                      ? `You asked for ${athleteName} to join. Waiting for the organisation.`
                      : `Wants to list ${athleteName} on its public roster.`}
                </p>
              </div>
              {entry.status === 'PENDING' && entry.initiatedBy === 'GUARDIAN' ? (
                <button type="button" disabled={busyId !== null} onClick={() => void respond(entry, 'decline')} className={buttonClass('ghost', 'sm')}>
                  Withdraw request
                </button>
              ) : entry.status === 'PENDING' ? (
                <div className="flex gap-2">
                  <button type="button" disabled={busyId !== null} onClick={() => void respond(entry, 'confirm')} className={buttonClass('primary', 'sm')}>
                    <Check className="h-4 w-4" aria-hidden="true" />Accept
                  </button>
                  <button type="button" disabled={busyId !== null} onClick={() => void respond(entry, 'decline')} className={buttonClass('outline', 'sm')}>
                    <X className="h-4 w-4" aria-hidden="true" />Decline
                  </button>
                </div>
              ) : (
                <div className="flex items-center gap-2">
                  <Chip tone="green">On roster</Chip>
                  <button type="button" disabled={busyId !== null} onClick={() => void respond(entry, 'leave')} className={buttonClass('ghost', 'sm')}>
                    Leave
                  </button>
                </div>
              )}
            </li>
          );
        })}
      </ul>
      <p className="mt-3 text-xs text-mute">Rosters show first name, last initial for under-18s, age and sports. You can leave a roster at any time.</p>
    </Section>
  );
}
