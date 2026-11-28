'use client';

import { useEffect, useState, type FormEvent } from 'react';
import { ShieldCheck, Upload } from 'lucide-react';
import { buttonClass } from '@/lib/ui';
import { formatDate } from '@/lib/utils';
import { SelectField } from '@/components/ui/SelectField';
import {
  ACCEPTED_DOCUMENT_TYPES,
  DOCUMENT_TYPE_LABEL,
  MAX_DOCUMENT_BYTES,
  getAthleteVerifications,
  submitAthleteVerification,
  type AthleteVerification,
  type VerificationDocumentType,
} from '@/lib/api-verifications';

/**
 * Lets the profile owner send an ID document so an admin can confirm the athlete's date of birth.
 */
export function VerifyAthletePanel({ token, slug, verified }: { token: string; slug: string; verified: boolean }) {
  const [history, setHistory] = useState<AthleteVerification[] | null>(null);
  const [documentType, setDocumentType] = useState<VerificationDocumentType | ''>('');
  const [file, setFile] = useState<File | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    getAthleteVerifications(token, slug)
      .then((items) => { if (active) setHistory(items); })
      .catch(() => { if (active) setHistory([]); });
    return () => { active = false; };
  }, [token, slug]);

  const latest = history?.[0];
  const pending = latest?.status === 'PENDING';

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    if (!documentType) return setError('Choose the type of document.');
    if (!file) return setError('Choose a photo or PDF of the document.');
    if (file.size > MAX_DOCUMENT_BYTES) return setError('The file must be 5 MB or smaller.');

    setBusy(true);
    setError('');
    try {
      const created = await submitAthleteVerification(token, slug, documentType, file);
      setHistory((previous) => [created, ...(previous ?? [])]);
      setFile(null);
      setDocumentType('');
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'The document could not be uploaded.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <section aria-labelledby="verify-heading" className="container-page mt-4">
      <div className="panel p-4">
        <h2 id="verify-heading" className="flex items-center gap-2 text-lg font-bold">
          <ShieldCheck className="h-5 w-5 text-pitch" aria-hidden="true" />
          ID verification
        </h2>

        {history === null ? (
          <p className="mt-2 text-sm text-mute" role="status">Loading verification status…</p>
        ) : verified ? (
          <p className="mt-2 text-sm">This athlete’s date of birth is verified. Changing the date of birth removes the badge.</p>
        ) : pending ? (
          <p className="mt-2 text-sm">
            Your {DOCUMENT_TYPE_LABEL[latest.documentType].toLowerCase()} was sent on {formatDate(latest.submittedAt)} and is waiting for review.
          </p>
        ) : (
          <>
            {latest?.status === 'REJECTED' && (
              <p className="mt-2 rounded-lg bg-red-50 p-3 text-sm text-danger">
                Your last document was not accepted{latest.rejectionReason ? `: ${latest.rejectionReason}` : '.'} Fix the profile if needed, then send a new document.
              </p>
            )}
            <p className="mt-2 text-sm text-mute">
              Send a national ID, birth certificate, school ID or passport. A Vanguard admin compares the date of birth with this profile.
              Scouts never see the document, and it is deleted as soon as the review is done.
            </p>
            <form onSubmit={(event) => void submit(event)} noValidate className="mt-4 grid gap-4 sm:grid-cols-2">
              <SelectField
                id="verify-type"
                label="Document type"
                placeholder="Choose a document"
                value={documentType}
                onValueChange={(value) => setDocumentType(value as VerificationDocumentType)}
                options={(Object.keys(DOCUMENT_TYPE_LABEL) as VerificationDocumentType[]).map((key) => ({ value: key, label: DOCUMENT_TYPE_LABEL[key] }))}
              />
              <div>
                <label htmlFor="verify-file" className="label">Photo or PDF (up to 5 MB)</label>
                <input
                  id="verify-file"
                  type="file"
                  accept={ACCEPTED_DOCUMENT_TYPES}
                  className="field"
                  onChange={(event) => setFile(event.target.files?.[0] ?? null)}
                />
              </div>
              {error && <p role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-danger sm:col-span-2">{error}</p>}
              <div className="sm:col-span-2">
                <button type="submit" disabled={busy} className={buttonClass('primary', 'md')}>
                  <Upload className="h-4 w-4" aria-hidden="true" />
                  {busy ? 'Uploading…' : 'Send for verification'}
                </button>
              </div>
            </form>
          </>
        )}
      </div>
    </section>
  );
}
