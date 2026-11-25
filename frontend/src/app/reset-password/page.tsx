'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { resetPassword } from '@/lib/auth';
import { buttonClass } from '@/lib/ui';

export default function ResetPasswordPage() {
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [token, setToken] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [linkReady, setLinkReady] = useState(false);

  useEffect(() => {
    const params = new URLSearchParams(window.location.hash.slice(1));
    setToken(params.get('token') ?? '');
    setEmail(params.get('email') ?? '');
    setLinkReady(true);
    if (window.location.hash) {
      window.history.replaceState(null, '', `${window.location.pathname}${window.location.search}`);
    }
  }, []);

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError('');
    if (password !== confirmPassword) {
      setError('The passwords do not match.');
      return;
    }
    setBusy(true);
    try {
      await resetPassword(email, token, password);
      router.replace('/login');
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Password reset failed. Request a new reset link and try again.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="container-page max-w-md py-10">
      <h1 className="text-3xl font-extrabold">Choose a new password</h1>
      {!linkReady ? <p className="mt-4 text-sm text-mute">Loading reset link…</p> : !token || !email ? (
        <div className="panel mt-6 space-y-3 p-4">
          <p className="text-sm">This reset link is missing information or has expired. Request a new one to continue.</p>
          <Link href="/forgot-password" className={buttonClass('primary', 'md')}>Request a new link</Link>
        </div>
      ) : (
        <form className="panel mt-6 space-y-4 p-4" onSubmit={submit}>
          <div>
            <label htmlFor="password" className="label">New password</label>
            <input id="password" className="field" type="password" autoComplete="new-password" value={password} onChange={(event) => setPassword(event.target.value)} required />
          </div>
          <div>
            <label htmlFor="confirm-password" className="label">Confirm new password</label>
            <input id="confirm-password" className="field" type="password" autoComplete="new-password" value={confirmPassword} onChange={(event) => setConfirmPassword(event.target.value)} required />
          </div>
          {error && <p role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-danger">{error}</p>}
          <button type="submit" disabled={busy} className={buttonClass('primary', 'lg', 'w-full')}>
            {busy ? 'Saving…' : 'Set new password'}
          </button>
        </form>
      )}
    </div>
  );
}
