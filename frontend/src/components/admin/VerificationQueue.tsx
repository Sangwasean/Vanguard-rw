'use client';

import { useState } from 'react';
import { AlertTriangle, Check, X } from 'lucide-react';
import type { VerificationItem } from '@/lib/types';
import { formatDate } from '@/lib/utils';

type Decision = 'APPROVED' | 'REJECTED';

export function VerificationQueue({ items }: { items: VerificationItem[] }) {
  const [decisions, setDecisions] = useState<Record<string, Decision>>({});
  const pending = items.filter((i) => !decisions[i.id]);

  return (
    <div>
      <p className="mb-4 text-sm text-mute" aria-live="polite">{pending.length} waiting for review</p>
      <ul className="space-y-3">
        {items.map((i) => {
          const mismatch = i.claimedDob !== i.documentDob;
          const d = decisions[i.id];
          return (
            <li key={i.id} className="panel p-4">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <p className="font-semibold">{i.athleteName}</p>
                  <p className="text-sm text-mute">Guardian: {i.guardianName}. {i.docType}, sent {formatDate(i.submittedAt)}</p>
                </div>
                {d ? (
                  <span className={`rounded-full px-3 py-1 text-sm font-semibold ${d === 'APPROVED' ? 'bg-pitch-soft text-pitch-dark' : 'bg-red-50 text-danger'}`}>
                    {d === 'APPROVED' ? 'Approved' : 'Rejected'}
                  </span>
                ) : (
                  <div className="flex gap-2">
                    {/* POST /admin/verifications/:id/decision */}
                    <button type="button" onClick={() => setDecisions((x) => ({ ...x, [i.id]: 'APPROVED' }))} disabled={mismatch} className="inline-flex min-h-[44px] items-center gap-1 rounded-lg bg-pitch px-3 text-sm font-semibold text-white hover:bg-pitch-dark disabled:opacity-40">
                      <Check className="h-4 w-4" aria-hidden="true" />Approve
                    </button>
                    <button type="button" onClick={() => setDecisions((x) => ({ ...x, [i.id]: 'REJECTED' }))} className="inline-flex min-h-[44px] items-center gap-1 rounded-lg px-3 text-sm font-semibold text-danger ring-1 ring-danger/40 hover:bg-red-50">
                      <X className="h-4 w-4" aria-hidden="true" />Reject
                    </button>
                  </div>
                )}
              </div>
              <dl className="mt-3 grid gap-2 text-sm sm:grid-cols-2">
                <div className="rounded-lg bg-chalk p-2"><dt className="text-xs text-mute">Date of birth on profile</dt><dd className="font-semibold">{formatDate(i.claimedDob)}</dd></div>
                <div className={`rounded-lg p-2 ${mismatch ? 'bg-red-50 ring-1 ring-danger/40' : 'bg-chalk'}`}><dt className="text-xs text-mute">Date of birth on document</dt><dd className="font-semibold">{formatDate(i.documentDob)}</dd></div>
              </dl>
              {mismatch && (
                <p className="mt-2 flex items-center gap-2 text-sm font-medium text-danger">
                  <AlertTriangle className="h-4 w-4" aria-hidden="true" />
                  The dates differ by a year. Ask the guardian to correct the profile before approving.
                </p>
              )}
            </li>
          );
        })}
      </ul>
    </div>
  );
}
