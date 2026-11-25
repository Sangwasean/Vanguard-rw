'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { AuthApiError, OTP_REQUESTED_AT_KEY, PENDING_EMAIL_KEY, resendOtp, verifyEmail } from '@/lib/auth';
import { useSession } from '@/lib/session';
import { buttonClass } from '@/lib/ui';

const RESEND_COOLDOWN_SECONDS = 60;

export default function VerifyEmailPage() {
  const router = useRouter();
  const { setAccessToken } = useSession();
  const [email, setEmail] = useState('');
  const [otp, setOtp] = useState('');
  const [secondsLeft, setSecondsLeft] = useState(0);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState(false);
  const [resending, setResending] = useState(false);

  useEffect(() => {
    const queryEmail = new URLSearchParams(window.location.search).get('email');
    let savedEmail = '';
    let requestedAt = 0;
    try {
      savedEmail = sessionStorage.getItem(PENDING_EMAIL_KEY) ?? '';
      requestedAt = Number(sessionStorage.getItem(OTP_REQUESTED_AT_KEY) ?? 0);
    } catch { /* query string is enough to continue */ }
    setEmail(queryEmail || savedEmail);
    if (requestedAt) setSecondsLeft(Math.max(0, RESEND_COOLDOWN_SECONDS - Math.floor((Date.now() - requestedAt) / 1000)));
  }, []);

  useEffect(() => {
    if (secondsLeft <= 0) return;
    const timer = window.setTimeout(() => setSecondsLeft((value) => Math.max(0, value - 1)), 1000);
    return () => window.clearTimeout(timer);
  }, [secondsLeft]);

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError('');
    setNotice('');
    setBusy(true);
    try {
      const token = await verifyEmail(email.trim(), otp);
      await setAccessToken(token);
      try {
        sessionStorage.removeItem(PENDING_EMAIL_KEY);
        sessionStorage.removeItem(OTP_REQUESTED_AT_KEY);
      } catch { /* ignore */ }
      router.replace('/dashboard');
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Verification failed. Please try again.');
    } finally {
      setBusy(false);
    }
  }

  async function resend() {
    setError('');
    setNotice('');
    setResending(true);
    try {
      await resendOtp(email.trim());
      const requestedAt = Date.now();
      try { sessionStorage.setItem(OTP_REQUESTED_AT_KEY, String(requestedAt)); } catch { /* in-memory countdown remains */ }
      setSecondsLeft(RESEND_COOLDOWN_SECONDS);
      setNotice('If the address is registered, a new code will arrive shortly.');
    } catch (cause) {
      setError(cause instanceof AuthApiError ? cause.message : 'We could not send a new code. Please try again.');
    } finally {
      setResending(false);
    }
  }

  return (
    <div className="container-page max-w-md py-10">
      <h1 className="text-3xl font-extrabold">Verify your email</h1>
      <p className="mt-1 text-sm text-mute">Enter the 6-digit code sent to {email || 'your email address'}.</p>
      <form className="panel mt-6 space-y-4 p-4" onSubmit={submit}>
        <div>
          <label htmlFor="verify-email" className="label">Email</label>
          <input id="verify-email" className="field" type="email" autoComplete="email" value={email} onChange={(event) => setEmail(event.target.value)} required />
        </div>
        <div>
          <label htmlFor="otp" className="label">Verification code</label>
          <input id="otp" className="field tracking-[0.35em]" type="text" inputMode="numeric" autoComplete="one-time-code" pattern="[0-9]{6}" maxLength={6} value={otp} onChange={(event) => setOtp(event.target.value.replace(/\D/g, '').slice(0, 6))} required />
        </div>
        {error && <p role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-danger">{error}</p>}
        {notice && <p role="status" className="rounded-lg bg-pitch-soft p-3 text-sm">{notice}</p>}
        <button type="submit" disabled={busy} className={buttonClass('primary', 'lg', 'w-full')}>
          {busy ? 'Verifying…' : 'Verify email'}
        </button>
        <button type="button" onClick={() => void resend()} disabled={resending || secondsLeft > 0 || !email} className={buttonClass('outline', 'md', 'w-full')}>
          {resending ? 'Sending…' : secondsLeft > 0 ? `Resend code in ${secondsLeft}s` : 'Resend code'}
        </button>
      </form>
    </div>
  );
}
