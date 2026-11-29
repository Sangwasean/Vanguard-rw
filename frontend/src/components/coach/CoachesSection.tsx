'use client';

import { useEffect, useState, type FormEvent } from 'react';
import { UserPlus, X } from 'lucide-react';
import { addCoach, getOrganizationCoaches, removeCoach, type Coach } from '@/lib/api-coaches';
import { AuthApiError } from '@/lib/auth';
import { buttonClass } from '@/lib/ui';
import { formatDate } from '@/lib/utils';

/**
 * Club admins add coaches to the club's staff. The person signs up with “Coach a team” first; coaches can then follow
 * the club's athletes and keep notes their families can read.
 */
export function CoachesSection({ token, orgSlug, orgName }: { token: string; orgSlug: string; orgName: string }) {
  const [coaches, setCoaches] = useState<Coach[] | null>(null);
  const [email, setEmail] = useState('');
  const [title, setTitle] = useState('');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ tone: 'ok' | 'error'; text: string } | null>(null);

  useEffect(() => {
    let active = true;
    getOrganizationCoaches(token, orgSlug)
      .then((list) => { if (active) setCoaches(list); })
      .catch(() => { if (active) setCoaches([]); });
    return () => { active = false; };
  }, [token, orgSlug]);

  async function appoint(event: FormEvent) {
    event.preventDefault();
    if (!email.trim() || busy) return;
    setBusy(true);
    setMessage(null);
    try {
      const coach = await addCoach(token, orgSlug, email.trim(), title.trim());
      setCoaches((list) => [...(list ?? []), coach]);
      setEmail('');
      setTitle('');
      setMessage({ tone: 'ok', text: `${coach.name} is now a coach at ${orgName}.` });
    } catch (cause) {
      setMessage({ tone: 'error', text: cause instanceof AuthApiError ? cause.message : 'Could not add this coach.' });
    } finally {
      setBusy(false);
    }
  }

  async function remove(coach: Coach) {
    if (!window.confirm(`Remove ${coach.name} from ${orgName}’s coaches? They will lose access to the club’s athletes.`)) return;
    try {
      await removeCoach(token, orgSlug, coach.id);
      setCoaches((list) => (list ?? []).filter((item) => item.id !== coach.id));
    } catch {
      setMessage({ tone: 'error', text: 'Could not remove this coach.' });
    }
  }

  return (
    <div>
      <h3 className="font-bold">Coaches</h3>
      <p className="mt-0.5 text-sm text-mute">
        Coaches follow {orgName}’s athletes and keep notes their families can read. Ask them to sign up with “Coach a team” first.
      </p>
      <form onSubmit={(event) => void appoint(event)} className="mt-3 flex flex-wrap gap-2">
        <label htmlFor={`coach-email-${orgSlug}`} className="sr-only">Coach email</label>
        <input
          id={`coach-email-${orgSlug}`}
          type="email"
          className="field min-w-[220px] flex-1"
          placeholder="Their Vanguard account email"
          value={email}
          onChange={(event) => setEmail(event.target.value)}
        />
        <label htmlFor={`coach-title-${orgSlug}`} className="sr-only">Coach title (optional)</label>
        <input
          id={`coach-title-${orgSlug}`}
          type="text"
          maxLength={60}
          className="field min-w-[200px] flex-1"
          placeholder="Title (optional), e.g. U16 coach"
          value={title}
          onChange={(event) => setTitle(event.target.value)}
        />
        <button type="submit" disabled={busy || !email.trim()} className={buttonClass('primary', 'md')}>
          <UserPlus className="size-4" aria-hidden="true" />{busy ? 'Adding…' : 'Add coach'}
        </button>
      </form>
      {message && (
        <p role={message.tone === 'error' ? 'alert' : 'status'} className={message.tone === 'error' ? 'mt-2 text-sm text-danger' : 'mt-2 text-sm text-pitch-dark'}>
          {message.text}
        </p>
      )}
      {coaches === null ? (
        <p className="mt-3 text-sm text-mute" role="status">Loading coaches…</p>
      ) : coaches.length === 0 ? (
        <p className="mt-3 text-sm text-mute">No coaches yet.</p>
      ) : (
        <ul className="mt-3 divide-y divide-line/70">
          {coaches.map((coach) => (
            <li key={coach.id} className="flex items-center justify-between gap-3 py-2.5">
              <span className="min-w-0">
                <span className="block truncate font-semibold">{coach.name}{coach.title ? <span className="font-normal text-mute"> · {coach.title}</span> : null}</span>
                <span className="block truncate text-xs text-mute">
                  {coach.email}{coach.appointedAt ? ` · since ${formatDate(coach.appointedAt)}` : ''}
                </span>
              </span>
              <button type="button" onClick={() => void remove(coach)} className={buttonClass('ghost', 'sm')}>
                <X className="size-4" aria-hidden="true" />Remove
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
