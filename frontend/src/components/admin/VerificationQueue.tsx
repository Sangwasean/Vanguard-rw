'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { AlertTriangle, Check, FileText, X } from 'lucide-react';
import { formatDate } from '@/lib/utils';
import { buttonClass } from '@/lib/ui';
import { apiRole, useSession } from '@/lib/session';
import {
  DOCUMENT_TYPE_LABEL,
  decideVerification,
  getVerificationQueue,
  openVerificationDocument,
  type QueuedVerification,
} from '@/lib/api-verifications';

type Decision = 'APPROVED' | 'REJECTED';

/** The ID-document queue. Only platform admins see it; everyone else gets a notice. */
export function VerificationQueue() {
  const { apiUser, accessToken, ready } = useSession();

  if (!ready) return <p className="text-sm text-mute" role="status">Loading…</p>;

  if (apiUser && accessToken && apiRole(apiUser) === 'SUPER_ADMIN') {
    return <LiveQueue token={accessToken} />;
  }

  return (
    <div className="panel p-6">
      <p className="font-semibold">Only platform admins can review ID documents.</p>
      {accessToken ? (
        <Link href="/dashboard" className={buttonClass('primary', 'md', 'mt-4')}>Back to dashboard</Link>
      ) : (
        <Link href="/login" className={buttonClass('primary', 'md', 'mt-4')}>Sign in</Link>
      )}
    </div>
  );
}

function LiveQueue({ token }: { token: string }) {
  const [items, setItems] = useState<QueuedVerification[] | null>(null);
  const [loadError, setLoadError] = useState('');
  const [retry, setRetry] = useState(0);
  const [decided, setDecided] = useState<Record<string, Decision>>({});

  useEffect(() => {
    let active = true;
    setLoadError('');
    getVerificationQueue(token)
      .then((queue) => { if (active) setItems(queue); })
      .catch((cause) => { if (active) setLoadError(cause instanceof Error ? cause.message : 'Could not load the queue.'); });
    return () => { active = false; };
  }, [token, retry]);

  const onDecided = useCallback((id: string, decision: Decision) => {
    setDecided((previous) => ({ ...previous, [id]: decision }));
  }, []);

  if (loadError) {
    return (
      <div role="alert" className="panel p-6">
        <p className="font-semibold text-danger">{loadError}</p>
        <button type="button" onClick={() => setRetry((n) => n + 1)} className={buttonClass('primary', 'md', 'mt-4')}>Try again</button>
      </div>
    );
  }
  if (!items) return <p className="text-sm text-mute" role="status">Loading the queue…</p>;

  const waiting = items.filter((item) => !decided[item.id]).length;

  return (
    <div>
      <p className="mb-4 text-sm text-mute" aria-live="polite">{waiting} waiting for review</p>
      {items.length === 0 ? (
        <p className="panel p-6 text-sm text-mute">No documents are waiting for review.</p>
      ) : (
        <ul className="space-y-3">
          {items.map((item) => (
            <LiveItem key={item.id} item={item} token={token} decision={decided[item.id]} onDecided={onDecided} />
          ))}
        </ul>
      )}
    </div>
  );
}

function LiveItem({ item, token, decision, onDecided }: {
  item: QueuedVerification;
  token: string;
  decision?: Decision;
  onDecided: (id: string, decision: Decision) => void;
}) {
  const [documentDob, setDocumentDob] = useState('');
  const [rejecting, setRejecting] = useState(false);
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [documentUrl, setDocumentUrl] = useState<string | null>(null);

  useEffect(() => () => { if (documentUrl) URL.revokeObjectURL(documentUrl); }, [documentUrl]);

  const mismatch = documentDob !== '' && documentDob !== item.claimedDob;
  const idPrefix = `verification-${item.id}`;

  async function viewDocument() {
    setError('');
    try {
      const url = await openVerificationDocument(token, item.id);
      setDocumentUrl(url);
      window.open(url, '_blank', 'noopener');
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'The document could not be opened.');
    }
  }

  async function decide(kind: 'approve' | 'reject') {
    setBusy(true);
    setError('');
    try {
      await decideVerification(token, item.id, kind === 'approve'
        ? { decision: 'approve', documentDob }
        : { decision: 'reject', documentDob, reason: reason.trim() });
      if (documentUrl) URL.revokeObjectURL(documentUrl);
      setDocumentUrl(null);
      onDecided(item.id, kind === 'approve' ? 'APPROVED' : 'REJECTED');
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'The decision could not be saved.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <li className="panel p-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="font-semibold">{item.athleteName}</p>
          <p className="text-sm text-mute">
            Guardian: {item.guardianName}. {DOCUMENT_TYPE_LABEL[item.documentType]}, sent {formatDate(item.submittedAt)}
          </p>
        </div>
        {decision ? (
          <span className={`rounded-full px-3 py-1 text-sm font-semibold ${decision === 'APPROVED' ? 'bg-pitch-soft text-pitch-dark' : 'bg-red-50 text-danger'}`}>
            {decision === 'APPROVED' ? 'Approved' : 'Rejected'}
          </span>
        ) : (
          <button type="button" onClick={() => void viewDocument()} disabled={!item.documentAvailable} className={buttonClass('outline', 'sm')}>
            <FileText className="h-4 w-4" aria-hidden="true" />
            View document
          </button>
        )}
      </div>

      {!decision && (
        <>
          <dl className="mt-3 grid gap-2 text-sm sm:grid-cols-2">
            <div className="rounded-lg bg-chalk p-2">
              <dt className="text-xs text-mute">Date of birth on profile</dt>
              <dd className="font-semibold">{formatDate(item.claimedDob)}</dd>
            </div>
            <div className={`rounded-lg p-2 ${mismatch ? 'bg-red-50 ring-1 ring-danger/40' : 'bg-chalk'}`}>
              <dt><label htmlFor={`${idPrefix}-dob`} className="text-xs text-mute">Date of birth on document</label></dt>
              <dd>
                <input
                  id={`${idPrefix}-dob`}
                  type="date"
                  className="field mt-1"
                  value={documentDob}
                  max={new Date().toISOString().slice(0, 10)}
                  onChange={(event) => setDocumentDob(event.target.value)}
                />
              </dd>
            </div>
          </dl>
          {mismatch && (
            <p className="mt-2 flex items-center gap-2 text-sm font-medium text-danger">
              <AlertTriangle className="h-4 w-4" aria-hidden="true" />
              The dates differ. Reject and ask the guardian to correct the profile before approving.
            </p>
          )}

          {rejecting && (
            <div className="mt-3">
              <label htmlFor={`${idPrefix}-reason`} className="label">Reason the guardian will see</label>
              <textarea placeholder="e.g. The photo is blurred. Please upload a clearer copy."
                id={`${idPrefix}-reason`}
                className="field"
                rows={2}
                maxLength={300}
                value={reason}
                onChange={(event) => setReason(event.target.value)}
              />
            </div>
          )}

          {error && <p role="alert" className="mt-3 rounded-lg bg-red-50 p-3 text-sm text-danger">{error}</p>}

          <div className="mt-3 flex flex-wrap gap-2">
            {rejecting ? (
              <>
                <button type="button" disabled={busy || !reason.trim()} onClick={() => void decide('reject')} className="inline-flex min-h-[44px] items-center gap-1 rounded-lg bg-danger px-3 text-sm font-semibold text-white disabled:opacity-40">
                  <X className="h-4 w-4" aria-hidden="true" />{busy ? 'Saving…' : 'Confirm rejection'}
                </button>
                <button type="button" disabled={busy} onClick={() => setRejecting(false)} className={buttonClass('ghost', 'md')}>Cancel</button>
              </>
            ) : (
              <>
                <button type="button" onClick={() => void decide('approve')} disabled={busy || !documentDob || mismatch} className="inline-flex min-h-[44px] items-center gap-1 rounded-lg bg-pitch px-3 text-sm font-semibold text-white hover:bg-pitch-dark disabled:opacity-40">
                  <Check className="h-4 w-4" aria-hidden="true" />{busy ? 'Saving…' : 'Approve'}
                </button>
                <button type="button" disabled={busy} onClick={() => setRejecting(true)} className="inline-flex min-h-[44px] items-center gap-1 rounded-lg px-3 text-sm font-semibold text-danger ring-1 ring-danger/40 hover:bg-red-50">
                  <X className="h-4 w-4" aria-hidden="true" />Reject
                </button>
              </>
            )}
          </div>
        </>
      )}
    </li>
  );
}
