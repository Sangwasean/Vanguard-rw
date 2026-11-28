'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { Check, X } from 'lucide-react';
import {
  SCOUT_ROLE_LABEL,
  approveScoutApplication,
  listScoutApplications,
  rejectScoutApplication,
  type ScoutApplication,
  type ScoutApplicationStatus,
} from '@/lib/api-scouts';
import { apiRole, useSession } from '@/lib/session';
import { buttonClass } from '@/lib/ui';
import { cn, formatDate } from '@/lib/utils';

const TABS: { value: ScoutApplicationStatus; label: string }[] = [
  { value: 'pending', label: 'Pending' },
  { value: 'approved', label: 'Approved' },
  { value: 'rejected', label: 'Rejected' },
];

/** The platform admin queue for vetting scouts and coaches before they can see athletes. */
export function ScoutApprovals() {
  const { apiUser, accessToken, ready } = useSession();
  const [tab, setTab] = useState<ScoutApplicationStatus>('pending');
  const [applications, setApplications] = useState<ScoutApplication[] | null>(null);
  const [total, setTotal] = useState(0);
  const [failed, setFailed] = useState('');
  const [reload, setReload] = useState(0);
  const isAdmin = apiRole(apiUser) === 'SUPER_ADMIN';

  useEffect(() => {
    if (!accessToken || !isAdmin) return;
    let active = true;
    setApplications(null);
    setFailed('');
    listScoutApplications(accessToken, tab)
      .then((page) => {
        if (!active) return;
        setApplications(page.data);
        setTotal(page.meta.total);
      })
      .catch((cause) => {
        if (active) setFailed(cause instanceof Error ? cause.message : 'Could not load applications.');
      });
    return () => {
      active = false;
    };
  }, [accessToken, isAdmin, tab, reload]);

  if (!ready) return <p role="status" className="text-mute">Loading your account…</p>;

  if (!accessToken || !isAdmin) {
    return (
      <div className="panel p-6">
        <h2 className="text-xl font-bold">Platform admins only</h2>
        <p className="mt-1 text-sm text-mute">Sign in with a platform admin account to review scout applications.</p>
        <Link href="/dashboard" className={buttonClass('primary', 'md', 'mt-4')}>Back to dashboard</Link>
      </div>
    );
  }

  const removeFromList = (id: number) => {
    setApplications((current) => current?.filter((a) => a.id !== id) ?? null);
    setTotal((count) => Math.max(0, count - 1));
  };

  return (
    <div>
      <div className="mb-4 flex gap-1" role="tablist" aria-label="Application status">
        {TABS.map(({ value, label }) => (
          <button
            key={value}
            type="button"
            role="tab"
            aria-selected={tab === value}
            onClick={() => setTab(value)}
            className={cn('min-h-11 rounded-lg px-4 text-sm font-semibold', tab === value ? 'bg-ink text-white' : 'ring-1 ring-line hover:bg-pitch-soft')}
          >
            {label}
          </button>
        ))}
      </div>

      {failed ? (
        <div role="alert" className="panel p-6">
          <p className="font-semibold text-danger">{failed}</p>
          <button type="button" className={buttonClass('primary', 'md', 'mt-4')} onClick={() => setReload((n) => n + 1)}>Try again</button>
        </div>
      ) : applications === null ? (
        <p role="status" className="text-mute">Loading applications…</p>
      ) : applications.length === 0 ? (
        <p className="panel p-6 text-sm text-mute">No {tab} applications.</p>
      ) : (
        <>
          <p className="mb-3 text-sm text-mute" aria-live="polite">{total} {tab} {total === 1 ? 'application' : 'applications'}</p>
          <ul className="space-y-3">
            {applications.map((application) => (
              <ApplicationCard
                key={application.id}
                application={application}
                token={accessToken}
                onDecided={tab === 'pending' ? removeFromList : undefined}
              />
            ))}
          </ul>
        </>
      )}
    </div>
  );
}

function ApplicationCard({
  application, token, onDecided,
}: {
  application: ScoutApplication;
  token: string;
  onDecided?: (id: number) => void;
}) {
  const [rejecting, setRejecting] = useState(false);
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [outcome, setOutcome] = useState<ScoutApplicationStatus | null>(null);
  const applicant = application.applicant;
  const name = applicant?.name || applicant?.email || 'Unknown applicant';
  const reasonId = `reject-reason-${application.id}`;

  async function decide(kind: 'approve' | 'reject') {
    if (busy) return;
    if (kind === 'reject' && reason.trim().length < 5) {
      setError('Give the scout a reason (at least 5 characters).');
      return;
    }
    setBusy(true);
    setError('');
    try {
      const updated = kind === 'approve'
        ? await approveScoutApplication(token, application.id)
        : await rejectScoutApplication(token, application.id, reason.trim());
      setOutcome(updated.status);
      if (onDecided) window.setTimeout(() => onDecided(application.id), 1200);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not save the decision.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <li className="panel p-4">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="truncate font-bold">{name}</p>
          {applicant?.name && <p className="truncate text-sm text-mute">{applicant.email}</p>}
        </div>
        <p className="text-xs text-mute">Submitted {formatDate(application.submitted_at)}</p>
      </div>

      <dl className="mt-3 grid gap-2 text-sm sm:grid-cols-2">
        <div><dt className="text-mute">Organisation</dt><dd className="font-semibold">{application.organisation}</dd></div>
        <div><dt className="text-mute">Role</dt><dd className="font-semibold">{SCOUT_ROLE_LABEL[application.scout_role]}</dd></div>
        <div><dt className="text-mute">Phone</dt><dd className="font-semibold">{application.phone}</dd></div>
        <div><dt className="text-mute">Reference</dt><dd className="font-semibold">{application.reference || 'Not provided'}</dd></div>
        <div className="sm:col-span-2"><dt className="text-mute">Reason</dt><dd className="break-words">{application.reason}</dd></div>
        {application.rejection_reason && (
          <div className="sm:col-span-2"><dt className="text-mute">Rejection reason</dt><dd className="break-words">{application.rejection_reason}</dd></div>
        )}
      </dl>

      {outcome ? (
        <p role="status" className="mt-4 rounded-lg bg-pitch-soft p-3 text-sm font-semibold">
          {outcome === 'approved' ? `${name} is now a verified scout.` : `${name}’s application was rejected.`}
        </p>
      ) : application.status === 'pending' && (
        <div className="mt-4 border-t border-line pt-4">
          {rejecting && (
            <div className="mb-3">
              <label htmlFor={reasonId} className="label">Reason shown to the scout</label>
              <textarea placeholder="e.g. We could not confirm your role with the club." id={reasonId} className="field min-h-20" maxLength={300} value={reason} onChange={(e) => setReason(e.target.value)} />
            </div>
          )}
          {error && <p role="alert" className="mb-3 text-sm font-medium text-danger">{error}</p>}
          <div className="flex flex-wrap gap-2">
            {rejecting ? (
              <>
                <button type="button" disabled={busy} className={buttonClass('primary', 'sm')} onClick={() => void decide('reject')}>
                  <X className="h-4 w-4" aria-hidden="true" />
                  {busy ? 'Saving…' : 'Confirm rejection'}
                </button>
                <button type="button" disabled={busy} className={buttonClass('outline', 'sm')} onClick={() => { setRejecting(false); setError(''); }}>Cancel</button>
              </>
            ) : (
              <>
                <button type="button" disabled={busy} className={buttonClass('primary', 'sm')} onClick={() => void decide('approve')}>
                  <Check className="h-4 w-4" aria-hidden="true" />
                  {busy ? 'Saving…' : 'Approve'}
                </button>
                <button type="button" disabled={busy} className={buttonClass('outline', 'sm')} onClick={() => setRejecting(true)}>
                  <X className="h-4 w-4" aria-hidden="true" />
                  Reject
                </button>
              </>
            )}
          </div>
        </div>
      )}
    </li>
  );
}
