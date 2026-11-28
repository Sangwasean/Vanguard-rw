'use client';

import { useState } from 'react';
import Link from 'next/link';
import { forgotPassword } from '@/lib/auth';
import { buttonClass } from '@/lib/ui';

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState('');
  const [error, setError] = useState('');
  const [sent, setSent] = useState(false);
  const [busy, setBusy] = useState(false);

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError('');
    setBusy(true);
    try {
      await forgotPassword(email.trim());
      setSent(true);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'We could not start password reset. Please try again.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="w-full">
      <h1 className="text-4xl font-extrabold sm:text-5xl">Reset your password</h1>
      <p className="mt-2 text-base text-mute">Enter the email you use to sign in.</p>
      <form className="mt-8 space-y-5" onSubmit={submit}>
        <div>
          <label htmlFor="email" className="label">Email</label>
          <input placeholder="you@example.com" id="email" className="field" type="email" autoComplete="email" value={email} onChange={(event) => setEmail(event.target.value)} required />
        </div>
        {error && <p role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-danger">{error}</p>}
        {sent && <p role="status" className="rounded-lg bg-pitch-soft p-3 text-sm">If an account exists for this email address, a password reset link will arrive shortly.</p>}
        <button type="submit" disabled={busy} className={buttonClass('primary', 'lg', 'w-full')}>
          {busy ? 'Sending…' : 'Send reset link'}
        </button>
      </form>
      <Link href="/login" className="mt-4 inline-flex min-h-11 items-center text-sm font-semibold text-pitch-dark underline-offset-4 hover:underline">Back to sign in</Link>
    </div>
  );
}
