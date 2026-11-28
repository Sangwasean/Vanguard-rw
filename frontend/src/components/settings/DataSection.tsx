'use client';

import { useState } from 'react';
import { Download, Trash2 } from 'lucide-react';
import type { ChildOption } from '@/lib/types';
import { useSession } from '@/lib/session';
import { deleteAthleteProfile, deleteMyAccount, downloadMyData } from '@/lib/api-account';
import { buttonClass } from '@/lib/ui';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { PasswordField } from '@/components/ui/PasswordField';
import { Field } from '@/components/wizard/Field';

/** Data export and permanent deletion, all handled by the API. `kids` use the profile slug as `id`. */
export function DataSection({ kids }: { kids: ChildOption[] }) {
  const { accessToken, clearSession } = useSession();
  const [deleted, setDeleted] = useState<string[]>([]);
  const [target, setTarget] = useState<ChildOption | null>(null);
  const [status, setStatus] = useState('');
  const [failure, setFailure] = useState('');
  const [exporting, setExporting] = useState(false);
  const [accountOpen, setAccountOpen] = useState(false);
  const [password, setPassword] = useState('');
  const [accountError, setAccountError] = useState('');
  const [accountBusy, setAccountBusy] = useState(false);

  if (!accessToken) return null;
  const token = accessToken;
  const athletes = kids.filter((kid) => !deleted.includes(kid.id));

  async function download() {
    setExporting(true);
    setFailure('');
    try {
      await downloadMyData(token);
    } catch (cause) {
      setFailure(cause instanceof Error ? cause.message : 'Could not download your data. Try again.');
    } finally {
      setExporting(false);
    }
  }

  async function deleteAthlete(athlete: ChildOption) {
    setFailure('');
    try {
      await deleteAthleteProfile(token, athlete.id);
      setDeleted((list) => [...list, athlete.id]);
      setStatus(`${athlete.name}'s profile was deleted.`);
    } catch (cause) {
      setFailure(cause instanceof Error ? cause.message : 'Could not delete the profile. Try again.');
    }
  }

  async function deleteAccount(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!password) {
      setAccountError('Enter your password to confirm.');
      return;
    }
    setAccountBusy(true);
    setAccountError('');
    try {
      await deleteMyAccount(token, password);
      clearSession();
      window.location.assign('/');
    } catch (cause) {
      setAccountError(cause instanceof Error ? cause.message : 'Could not delete your account. Try again.');
      setAccountBusy(false);
    }
  }

  return (
    <section id="data" aria-labelledby="data-h" className="panel scroll-mt-20 p-4">
      <h2 id="data-h" className="text-xl font-bold">Your data</h2>
      {status && <p role="status" className="mt-3 rounded-lg bg-pitch-soft p-3 text-sm">{status}</p>}
      {failure && <p role="alert" className="mt-3 rounded-lg bg-red-50 p-3 text-sm text-danger">{failure}</p>}

      <div className="mt-3 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-line p-4">
        <div>
          <p className="font-semibold">Download your data</p>
          <p className="text-sm text-mute">A file with your account, athletes, requests, messages, registrations and notifications.</p>
        </div>
        <button type="button" onClick={() => void download()} disabled={exporting} className={buttonClass('outline', 'md')}>
          <Download className="h-4 w-4" aria-hidden="true" />{exporting ? 'Preparing…' : 'Download'}
        </button>
      </div>

      <div className="mt-5 rounded-xl border border-danger/40 p-4">
        <h3 className="font-bold text-danger">Danger zone</h3>

        {athletes.map((athlete) => (
          <div key={athlete.id} className="mt-3 flex flex-wrap items-center justify-between gap-3 border-t border-line pt-3">
            <div>
              <p className="font-semibold">Delete {athlete.name}&apos;s profile</p>
              <p className="text-sm text-mute">Permanently removes the portfolio, milestones, ID checks, registrations and conversations about this athlete.</p>
            </div>
            <button type="button" onClick={() => setTarget(athlete)} className={buttonClass('danger', 'md')}>
              <Trash2 className="h-4 w-4" aria-hidden="true" />Delete profile
            </button>
          </div>
        ))}

        <div className="mt-3 border-t border-line pt-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="font-semibold">Delete my account</p>
              <p className="text-sm text-mute">Permanently removes your account and every athlete profile you manage. This cannot be undone.</p>
            </div>
            {!accountOpen && (
              <button type="button" onClick={() => setAccountOpen(true)} className={buttonClass('danger', 'md')}>Delete account</button>
            )}
          </div>
          {accountOpen && (
            <form onSubmit={(event) => void deleteAccount(event)} className="mt-4 rounded-lg bg-red-50 p-4">
              <Field id="delete-password" label="Enter your password to confirm">
                <PasswordField placeholder="Your password" id="delete-password" autoComplete="current-password" value={password} onChange={(event) => setPassword(event.target.value)} required />
              </Field>
              {accountError && <p role="alert" className="mt-3 text-sm text-danger">{accountError}</p>}
              <div className="mt-4 flex flex-wrap gap-3">
                <button type="submit" disabled={accountBusy} className={buttonClass('danger', 'md')}>
                  {accountBusy ? 'Deleting…' : 'Delete my account permanently'}
                </button>
                <button type="button" onClick={() => { setAccountOpen(false); setPassword(''); setAccountError(''); }} className={buttonClass('outline', 'md')}>
                  Cancel
                </button>
              </div>
            </form>
          )}
        </div>
      </div>

      <ConfirmDialog
        open={target !== null}
        onClose={() => setTarget(null)}
        onConfirm={() => { if (target) void deleteAthlete(target); }}
        title={`Delete ${target?.name ?? ''}'s profile?`}
        confirmWord={target?.name.split(' ')[0] ?? 'delete'}
        confirmLabel="Delete profile"
      >
        This permanently removes the portfolio, milestones, ID checks, event registrations and conversations about this athlete. It cannot be undone.
      </ConfirmDialog>
    </section>
  );
}
