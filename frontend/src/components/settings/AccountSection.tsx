'use client';

import { useEffect, useState } from 'react';
import { useSession } from '@/lib/session';
import { useStoredState } from '@/lib/use-stored-state';
import { buttonClass } from '@/lib/ui';
import { Field, ariaErr } from '@/components/wizard/Field';
import { changePassword, meetsPasswordPolicy } from '@/lib/auth';
import { useRouter } from 'next/navigation';

interface Account { fullName: string; phone: string; email: string; locale: 'en' | 'rw' | 'fr' }

const RW_PHONE = /^(\+?250|0)7[2389]\d{7}$/;
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function AccountSection() {
  const router = useRouter();
  const { user, authenticated, accessToken, clearSession, signOut } = useSession();
  const [saved, setSaved] = useStoredState<Account>(`vanguard:settings:account:${user.id}`, { fullName: user.name, phone: '', email: '', locale: 'en' });
  const [draft, setDraft] = useState<Account>(saved);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [status, setStatus] = useState('');
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [passwordError, setPasswordError] = useState('');
  const [passwordBusy, setPasswordBusy] = useState(false);

  useEffect(() => { setDraft(saved); }, [saved]);

  const edit = <K extends keyof Account>(k: K, v: Account[K]) => { setDraft((d) => ({ ...d, [k]: v })); setStatus(''); };

  function save(e: React.FormEvent) {
    e.preventDefault();
    const errs: Record<string, string> = {};
    if (draft.fullName.trim().length < 2) errs.fullName = 'Enter your full name.';
    if (draft.phone && !RW_PHONE.test(draft.phone.replace(/\s|-/g, ''))) errs.phone = 'Enter a Rwandan mobile number, like 0788 123 456.';
    if (draft.email && !EMAIL.test(draft.email)) errs.email = 'Enter a valid email address.';
    setErrors(errs);
    if (Object.keys(errs).length) return;
    setSaved({ ...draft, fullName: draft.fullName.trim() }); // PATCH /me
    setStatus('Saved');
  }

  async function savePassword(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setPasswordError('');
    if (newPassword !== confirmPassword) {
      setPasswordError('The new passwords do not match.');
      return;
    }
    if (!meetsPasswordPolicy(newPassword)) {
      setPasswordError('Use at least 6 characters with uppercase and lowercase letters, a number, and a symbol.');
      return;
    }
    if (!accessToken) return;

    setPasswordBusy(true);
    try {
      await changePassword(accessToken, currentPassword, newPassword);
      clearSession();
      router.replace('/login');
    } catch (cause) {
      setPasswordError(cause instanceof Error ? cause.message : 'Password change failed. Please try again.');
    } finally {
      setPasswordBusy(false);
    }
  }

  return (
    <section id="account" aria-labelledby="account-h" className="panel p-4">
      <h2 id="account-h" className="text-xl font-bold">Account</h2>
      <form noValidate onSubmit={save} className="mt-3 grid gap-4 sm:grid-cols-2">
        <Field id="acc-name" label="Full name" error={errors.fullName}>
          <input id="acc-name" className="field" autoComplete="name" value={draft.fullName} onChange={(e) => edit('fullName', e.target.value)} {...ariaErr('acc-name', errors.fullName)} />
        </Field>
        <Field id="acc-phone" label="Mobile number" error={errors.phone} hint="Used for sign-in codes and SMS alerts.">
          <input id="acc-phone" className="field" type="tel" inputMode="tel" autoComplete="tel" placeholder="0788 123 456" value={draft.phone} onChange={(e) => edit('phone', e.target.value)} {...ariaErr('acc-phone', errors.phone)} />
        </Field>
        <Field id="acc-email" label="Email (optional)" error={errors.email}>
          <input id="acc-email" className="field" type="email" autoComplete="email" value={draft.email} onChange={(e) => edit('email', e.target.value)} {...ariaErr('acc-email', errors.email)} />
        </Field>
        <Field id="acc-lang" label="Language" hint="Translations are coming soon. Your choice is saved for when they arrive.">
          <select id="acc-lang" className="field" value={draft.locale} onChange={(e) => edit('locale', e.target.value as Account['locale'])}>
            <option value="en">English</option>
            <option value="rw">Kinyarwanda</option>
            <option value="fr">Français</option>
          </select>
        </Field>
        <div className="flex items-center gap-3 sm:col-span-2">
          <button type="submit" className={buttonClass('primary', 'md')}>Save account</button>
          <span role="status" className="text-sm font-medium text-pitch-dark">{status}</span>
        </div>
      </form>
      {authenticated && (
        <form onSubmit={savePassword} className="mt-6 border-t border-line pt-5">
          <h3 className="text-lg font-bold">Change password</h3>
          <p className="mt-1 text-sm text-mute">Changing your password signs you out on all devices.</p>
          <div className="mt-4 grid gap-4 sm:grid-cols-2">
            <Field id="current-password" label="Current password">
              <input id="current-password" className="field" type="password" autoComplete="current-password" value={currentPassword} onChange={(e) => setCurrentPassword(e.target.value)} required />
            </Field>
            <Field id="new-password" label="New password">
              <input id="new-password" className="field" type="password" autoComplete="new-password" value={newPassword} onChange={(e) => setNewPassword(e.target.value)} required />
              <p className="mt-1 text-xs text-mute">At least 6 characters, uppercase and lowercase letters, a number, and a symbol.</p>
            </Field>
            <Field id="confirm-new-password" label="Confirm new password">
              <input id="confirm-new-password" className="field" type="password" autoComplete="new-password" value={confirmPassword} onChange={(e) => setConfirmPassword(e.target.value)} required />
            </Field>
          </div>
          {passwordError && <p role="alert" className="mt-3 rounded-lg bg-red-50 p-3 text-sm text-danger">{passwordError}</p>}
          <button type="submit" disabled={passwordBusy} className={`${buttonClass('primary', 'md')} mt-4`}>
            {passwordBusy ? 'Changing password…' : 'Change password'}
          </button>
          <div className="mt-5 border-t border-line pt-4">
            <h3 className="font-bold">Sign out everywhere</h3>
            <p className="mt-1 text-sm text-mute">Revoke all Vanguard sessions currently signed in with this account.</p>
            <button type="button" onClick={() => void signOut(true)} className={`${buttonClass('outline', 'md')} mt-3`}>
              Sign out all devices
            </button>
          </div>
        </form>
      )}
    </section>
  );
}
