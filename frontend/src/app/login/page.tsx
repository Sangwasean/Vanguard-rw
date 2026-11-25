'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { buttonClass } from '@/lib/ui';
import { AuthApiError, login, PENDING_EMAIL_KEY, OTP_REQUESTED_AT_KEY, resendOtp } from '@/lib/auth';
import { useSession } from '@/lib/session';

export default function LoginPage() {
  const router = useRouter();
  const { setAccessToken } = useSession();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError('');
    setBusy(true);
    try {
      const token = await login(email.trim(), password);
      await setAccessToken(token);
      router.replace('/dashboard');
    } catch (cause) {
      if (cause instanceof AuthApiError && cause.code === 'EMAIL_NOT_VERIFIED') {
        try {
          await resendOtp(email.trim());
          sessionStorage.setItem(OTP_REQUESTED_AT_KEY, String(Date.now()));
        } catch { /* the verification screen still lets the user enter an existing code */ }
        try { sessionStorage.setItem(PENDING_EMAIL_KEY, email.trim()); } catch { /* email can be re-entered */ }
        router.push(`/verify-email?email=${encodeURIComponent(email.trim())}`);
        return;
      }
      setError(cause instanceof Error ? cause.message : 'Sign-in failed. Please try again.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="container-page max-w-md py-10">
      <h1 className="text-3xl font-extrabold">Sign in</h1>
      <p className="mt-1 text-sm text-mute">New here? <Link href="/register" className="font-semibold text-lake hover:underline">Create an account</Link></p>

      <form className="panel mt-6 space-y-4 p-4" onSubmit={submit}>
        <div>
          <label htmlFor="email" className="label">Email</label>
          <input id="email" className="field" type="email" autoComplete="email" value={email} onChange={(event) => setEmail(event.target.value)} required />
        </div>
        <div>
          <label htmlFor="password" className="label">Password</label>
          <input id="password" className="field" type="password" autoComplete="current-password" value={password} onChange={(event) => setPassword(event.target.value)} required />
          <Link href="/forgot-password" className="mt-2 inline-block text-sm font-semibold text-lake hover:underline">Forgot password?</Link>
        </div>
        {error && <p role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-danger">{error}</p>}
        <button type="submit" disabled={busy} className={buttonClass('primary', 'lg', 'w-full')}>
          {busy ? 'Signing in…' : 'Sign in'}
        </button>
      </form>
    </div>
  );
}
