'use client';

import { PasswordField } from '@/components/ui/PasswordField';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { buttonClass } from '@/lib/ui';
import { AuthApiError, login, PENDING_EMAIL_KEY, VERIFICATION_LINK_REQUESTED_AT_KEY, resendVerificationLink } from '@/lib/auth';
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
      const user = await setAccessToken(token);
      const destination = user.account_type === 'SUPER_ADMIN' ? '/admin' : user.is_onboarded ? '/dashboard' : '/onboarding';
      router.replace(destination);
    } catch (cause) {
      if (cause instanceof AuthApiError && cause.code === 'EMAIL_NOT_VERIFIED') {
        try {
          await resendVerificationLink(email.trim());
          sessionStorage.setItem(VERIFICATION_LINK_REQUESTED_AT_KEY, String(Date.now()));
        } catch { /* the verification screen still lets the user enter an existing code */ }
        try { sessionStorage.setItem(PENDING_EMAIL_KEY, email.trim()); } catch { /* email can be re-entered */ }
        router.push('/verify-email');
        return;
      }
      setError(cause instanceof Error ? cause.message : 'Sign-in failed. Please try again.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="w-full">
      <h1 className="text-4xl font-extrabold sm:text-5xl">Sign in</h1>

      <form className="mt-8 space-y-5" onSubmit={submit}>
        <div>
          <label htmlFor="email" className="label">Email</label>
          <input id="email" className="field" type="email" autoComplete="email" placeholder="you@example.com" value={email} onChange={(event) => setEmail(event.target.value)} required />
        </div>
        <div>
          <label htmlFor="password" className="label">Password</label>
          <PasswordField id="password" autoComplete="current-password" placeholder="Enter your password" value={password} onChange={(event) => setPassword(event.target.value)} required />
          <Link href="/forgot-password" className="mt-2 inline-block text-sm font-semibold text-pitch-dark underline-offset-4 hover:underline">Forgot password?</Link>
        </div>
        {error && <p role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-danger">{error}</p>}
        <button type="submit" disabled={busy} className={buttonClass('primary', 'lg', 'w-full')}>
          {busy ? 'Signing in…' : 'Sign in'}
        </button>
        <p className="text-center text-sm text-mute">
          New here? <Link href="/register" className="font-semibold text-pitch-dark underline-offset-4 hover:underline">Create an account</Link>
        </p>
      </form>
    </div>
  );
}
