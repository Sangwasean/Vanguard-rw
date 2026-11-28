'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { useSession } from '@/lib/session';
import { buttonClass } from '@/lib/ui';
import { Field } from '@/components/wizard/Field';
import { PasswordField } from '@/components/ui/PasswordField';
import { changePassword, meetsPasswordPolicy } from '@/lib/auth';

/** The signed-in account's details from the API, password change and signing out of every device. */
export function AccountSection() {
  const router = useRouter();
  const { apiUser, accessToken, clearSession, signOut } = useSession();
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [passwordError, setPasswordError] = useState('');
  const [passwordBusy, setPasswordBusy] = useState(false);

  if (!apiUser) return null;

  async function savePassword(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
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

  const details = [
    ['Name', [apiUser.first_name, apiUser.last_name].filter(Boolean).join(' ')],
    ['Email', apiUser.email],
    ['Mobile number', apiUser.phone],
  ].filter(([, value]) => value);

  return (
    <section id="account" aria-labelledby="account-h" className="panel scroll-mt-20 p-4">
      <h2 id="account-h" className="text-xl font-bold">Account</h2>
      <dl className="mt-3 divide-y divide-line">
        {details.map(([label, value]) => (
          <div key={label} className="grid gap-1 py-3 text-sm sm:grid-cols-[8rem_minmax(0,1fr)]">
            <dt className="text-mute">{label}</dt><dd className="break-words font-semibold">{value}</dd>
          </div>
        ))}
      </dl>

      <form onSubmit={(event) => void savePassword(event)} className="mt-6 border-t border-line pt-5">
        <h3 className="text-lg font-bold">Change password</h3>
        <p className="mt-1 text-sm text-mute">Changing your password signs you out on all devices.</p>
        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          <Field id="current-password" label="Current password">
            <PasswordField placeholder="Your current password" id="current-password" autoComplete="current-password" value={currentPassword} onChange={(event) => setCurrentPassword(event.target.value)} required />
          </Field>
          <Field id="new-password" label="New password">
            <PasswordField placeholder="Create a new password" id="new-password" autoComplete="new-password" value={newPassword} onChange={(event) => setNewPassword(event.target.value)} required />
            <p className="mt-1 text-xs text-mute">At least 6 characters, uppercase and lowercase letters, a number, and a symbol.</p>
          </Field>
          <Field id="confirm-new-password" label="Confirm new password">
            <PasswordField placeholder="Type the new password again" id="confirm-new-password" autoComplete="new-password" value={confirmPassword} onChange={(event) => setConfirmPassword(event.target.value)} required />
          </Field>
        </div>
        {passwordError && <p role="alert" className="mt-3 rounded-lg bg-red-50 p-3 text-sm text-danger">{passwordError}</p>}
        <button type="submit" disabled={passwordBusy} className={`${buttonClass('primary', 'md')} mt-4`}>
          {passwordBusy ? 'Changing password…' : 'Change password'}
        </button>
      </form>

      <div className="mt-5 border-t border-line pt-4">
        <h3 className="font-bold">Sign out everywhere</h3>
        <p className="mt-1 text-sm text-mute">Revoke all Vanguard sessions currently signed in with this account.</p>
        <button type="button" onClick={() => void signOut(true)} className={`${buttonClass('outline', 'md')} mt-3`}>
          Sign out all devices
        </button>
      </div>
    </section>
  );
}
