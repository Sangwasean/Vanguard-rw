'use client';

import { useState } from 'react';
import { Download, Trash2 } from 'lucide-react';
import type { ChildOption } from '@/lib/types';
import { useSession } from '@/lib/session';
import { useStoredState } from '@/lib/use-stored-state';
import { buttonClass } from '@/lib/ui';
import { formatDate } from '@/lib/utils';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';

const GRACE_DAYS = 14;

export function DataSection({ kids }: { kids: ChildOption[] }) {
  const { user } = useSession();
  const [deletions, setDeletions] = useStoredState<Record<string, string>>(`vanguard:settings:deletions:${user.id}`, {});
  const [accountRequested, setAccountRequested] = useState(false);
  const [target, setTarget] = useState<ChildOption | 'account' | null>(null);

  function download() {
    // Real flow: GET /me/export returns everything stored on the server about this person.
    const data: Record<string, unknown> = { exportedAt: new Date().toISOString(), role: user.role };
    for (const k of Object.keys(localStorage)) {
      if (!k.startsWith('vanguard:')) continue;
      try { data[k] = JSON.parse(localStorage.getItem(k) ?? 'null'); } catch { /* skip unreadable */ }
    }
    const url = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' }));
    const a = document.createElement('a');
    a.href = url;
    a.download = 'vanguard-my-data.json';
    a.click();
    URL.revokeObjectURL(url);
  }

  function confirmDelete() {
    if (target === 'account') setAccountRequested(true); // DELETE /me
    else if (target) setDeletions((d) => ({ ...d, [target.id]: new Date(Date.now() + GRACE_DAYS * 86400000).toISOString() })); // DELETE /athletes/:id
  }

  return (
    <section id="data" aria-labelledby="data-h" className="panel p-4">
      <h2 id="data-h" className="text-xl font-bold">Your data</h2>

      <div className="mt-3 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-line p-4">
        <div>
          <p className="font-semibold">Download your data</p>
          <p className="text-sm text-mute">A file with everything saved about you.</p>
        </div>
        <button type="button" onClick={download} className={buttonClass('outline', 'md')}><Download className="h-4 w-4" aria-hidden="true" />Download</button>
      </div>

      <div className="mt-5 rounded-xl border border-danger/40 p-4">
        <h3 className="font-bold text-danger">Danger zone</h3>

        {user.role === 'GUARDIAN' && kids.map((k) => {
          const when = deletions[k.id];
          return (
            <div key={k.id} className="mt-3 flex flex-wrap items-center justify-between gap-3 border-t border-line pt-3">
              <div>
                <p className="font-semibold">Delete {k.name}&apos;s profile</p>
                <p className="text-sm text-mute">
                  {when ? `Scheduled for deletion on ${formatDate(when)}. Until then you can undo.` : `Removes the portfolio, videos and milestones after ${GRACE_DAYS} days.`}
                </p>
              </div>
              {when ? (
                <button type="button" onClick={() => setDeletions((d) => { const n = { ...d }; delete n[k.id]; return n; })} className={buttonClass('outline', 'md')}>Undo deletion</button>
              ) : (
                <button type="button" onClick={() => setTarget(k)} className={buttonClass('danger', 'md')}><Trash2 className="h-4 w-4" aria-hidden="true" />Delete profile</button>
              )}
            </div>
          );
        })}

        <div className="mt-3 flex flex-wrap items-center justify-between gap-3 border-t border-line pt-3">
          <div>
            <p className="font-semibold">Delete my account</p>
            <p className="text-sm text-mute">{accountRequested ? 'Request received. We would email you to confirm. (Demo: nothing was deleted.)' : 'Removes your account and every profile you manage.'}</p>
          </div>
          <button type="button" onClick={() => setTarget('account')} disabled={accountRequested} className={buttonClass('danger', 'md')}>Delete account</button>
        </div>
      </div>

      <ConfirmDialog
        open={target !== null}
        onClose={() => setTarget(null)}
        onConfirm={confirmDelete}
        title={target === 'account' ? 'Delete your account?' : `Delete ${target?.name ?? ''}'s profile?`}
        confirmWord={target === 'account' ? 'delete' : target?.name.split(' ')[0] ?? 'delete'}
        confirmLabel={target === 'account' ? 'Delete account' : 'Delete profile'}
      >
        {target === 'account'
          ? 'This removes your account and every athlete profile you manage. You will have 14 days to change your mind.'
          : `This removes the portfolio, videos and milestones after ${GRACE_DAYS} days. You can undo it until then.`}
      </ConfirmDialog>
    </section>
  );
}