'use client';

import { useEffect, useState, type FormEvent } from 'react';
import { UserPlus, X } from 'lucide-react';
import { appointRegistrar, getOrganizationRegistrars, removeRegistrar, type Registrar } from '@/lib/api-registrars';
import { AuthApiError } from '@/lib/auth';
import { buttonClass } from '@/lib/ui';
import { formatDate } from '@/lib/utils';

/**
 * Club admins appoint the registrars who enter athletes for the club. The person needs a verified Vanguard account
 * that does not manage athlete profiles or hold another admin role.
 */
export function RegistrarsSection({ token, orgSlug, orgName }: { token: string; orgSlug: string; orgName: string }) {
  const [registrars, setRegistrars] = useState<Registrar[] | null>(null);
  const [email, setEmail] = useState('');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ tone: 'ok' | 'error'; text: string } | null>(null);

  useEffect(() => {
    let active = true;
    getOrganizationRegistrars(token, orgSlug)
      .then((list) => { if (active) setRegistrars(list); })
      .catch(() => { if (active) setRegistrars([]); });
    return () => { active = false; };
  }, [token, orgSlug]);

  async function appoint(event: FormEvent) {
    event.preventDefault();
    if (!email.trim() || busy) return;
    setBusy(true);
    setMessage(null);
    try {
      const registrar = await appointRegistrar(token, orgSlug, email.trim());
      setRegistrars((list) => [...(list ?? []), registrar]);
      setEmail('');
      setMessage({ tone: 'ok', text: `${registrar.name} can now register athletes for ${orgName}.` });
    } catch (cause) {
      setMessage({ tone: 'error', text: cause instanceof AuthApiError ? cause.message : 'Could not appoint this registrar.' });
    } finally {
      setBusy(false);
    }
  }

  async function remove(registrar: Registrar) {
    if (!window.confirm(`Remove ${registrar.name} as a registrar for ${orgName}?`)) return;
    try {
      await removeRegistrar(token, orgSlug, registrar.id);
      setRegistrars((list) => (list ?? []).filter((item) => item.id !== registrar.id));
    } catch {
      setMessage({ tone: 'error', text: 'Could not remove this registrar.' });
    }
  }

  return (
    <div>
      <h3 className="font-bold">Registrars</h3>
      <p className="mt-0.5 text-sm text-mute">
        Registrars enter athletes’ checked details, milestones and statistics for {orgName}. Athletes or their guardians confirm each profile.
      </p>
      <form onSubmit={(event) => void appoint(event)} className="mt-3 flex flex-wrap gap-2">
        <label htmlFor={`registrar-email-${orgSlug}`} className="sr-only">Registrar email</label>
        <input
          id={`registrar-email-${orgSlug}`}
          type="email"
          className="field min-w-[220px] flex-1"
          placeholder="Their Vanguard account email"
          value={email}
          onChange={(event) => setEmail(event.target.value)}
        />
        <button type="submit" disabled={busy || !email.trim()} className={buttonClass('primary', 'md')}>
          <UserPlus className="size-4" aria-hidden="true" />{busy ? 'Appointing…' : 'Appoint'}
        </button>
      </form>
      {message && (
        <p role={message.tone === 'error' ? 'alert' : 'status'} className={message.tone === 'error' ? 'mt-2 text-sm text-danger' : 'mt-2 text-sm text-pitch-dark'}>
          {message.text}
        </p>
      )}
      {registrars === null ? (
        <p className="mt-3 text-sm text-mute" role="status">Loading registrars…</p>
      ) : registrars.length === 0 ? (
        <p className="mt-3 text-sm text-mute">No registrars yet.</p>
      ) : (
        <ul className="mt-3 divide-y divide-line/70">
          {registrars.map((registrar) => (
            <li key={registrar.id} className="flex items-center justify-between gap-3 py-2.5">
              <span className="min-w-0">
                <span className="block truncate font-semibold">{registrar.name}</span>
                <span className="block truncate text-xs text-mute">
                  {registrar.email}{registrar.appointedAt ? ` · since ${formatDate(registrar.appointedAt)}` : ''}
                </span>
              </span>
              <button type="button" onClick={() => void remove(registrar)} className={buttonClass('ghost', 'sm')}>
                <X className="size-4" aria-hidden="true" />Remove
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
