'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { AuthApiError, meetsPasswordPolicy, OTP_REQUESTED_AT_KEY, PENDING_EMAIL_KEY, register } from '@/lib/auth';
import { buttonClass } from '@/lib/ui';

export default function RegisterPage() {
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError('');
    if (password !== confirmPassword) {
      setError('The passwords do not match.');
      return;
    }
    if (!meetsPasswordPolicy(password)) {
      setError('Use at least 6 characters with uppercase and lowercase letters, a number, and a symbol.');
      return;
    }

    setBusy(true);
    try {
      const normalizedEmail = email.trim();
      await register(normalizedEmail, password);
      try {
        sessionStorage.setItem(PENDING_EMAIL_KEY, normalizedEmail);
        sessionStorage.setItem(OTP_REQUESTED_AT_KEY, String(Date.now()));
      } catch { /* the address can be entered again on the verification screen */ }
      router.push(`/verify-email?email=${encodeURIComponent(normalizedEmail)}`);
    } catch (cause) {
      setError(cause instanceof AuthApiError ? cause.message : 'Account creation failed. Please try again.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="container-page max-w-md py-10">
      <h1 className="text-3xl font-extrabold">Create your account</h1>
      <p className="mt-1 text-sm text-mute">Already registered? <Link href="/login" className="font-semibold text-lake hover:underline">Sign in</Link></p>
      <p className="mt-4 rounded-lg bg-pitch-soft p-3 text-sm">We’ll email you a 6-digit verification code. It expires after 30 minutes.</p>

      <form className="panel mt-4 space-y-4 p-4" onSubmit={submit}>
        <div>
          <label htmlFor="email" className="label">Email</label>
          <input id="email" className="field" type="email" autoComplete="email" value={email} onChange={(event) => setEmail(event.target.value)} required />
        </div>
        <div>
          <label htmlFor="password" className="label">Password</label>
          <input id="password" className="field" type="password" autoComplete="new-password" value={password} onChange={(event) => setPassword(event.target.value)} required />
          <p className="mt-1 text-xs text-mute">At least 6 characters, including uppercase and lowercase letters, a number, and a symbol.</p>
        </div>
        <div>
          <label htmlFor="confirm-password" className="label">Confirm password</label>
          <input id="confirm-password" className="field" type="password" autoComplete="new-password" value={confirmPassword} onChange={(event) => setConfirmPassword(event.target.value)} required />
        </div>
        {error && <p role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-danger">{error}</p>}
        <button type="submit" disabled={busy} className={buttonClass('primary', 'lg', 'w-full')}>
          {busy ? 'Creating account…' : 'Create account'}
        </button>
      </form>
    </div>
  );
}
