'use client';

import { useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { BadgeCheck, CircleAlert, LoaderCircle, Mail, RefreshCw } from 'lucide-react';
import { AuthApiError, PENDING_EMAIL_KEY, resendVerificationLink, VERIFICATION_COMPLETED_KEY, VERIFICATION_LINK_REQUESTED_AT_KEY, verifyEmail } from '@/lib/auth';
import { buttonClass } from '@/lib/ui';

const RESEND_COOLDOWN_SECONDS = 60;
type VerificationState = 'checking' | 'pending' | 'verifying' | 'verified' | 'error';

export default function VerifyEmailPage() {
  const router = useRouter();
  const tokenStarted = useRef(false);
  const [email, setEmail] = useState('');
  const [status, setStatus] = useState<VerificationState>('checking');
  const [secondsLeft, setSecondsLeft] = useState(0);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [resending, setResending] = useState(false);

  useEffect(() => {
    let savedEmail = '';
    let requestedAt = 0;
    let verificationWasCompleted = false;
    try {
      savedEmail = sessionStorage.getItem(PENDING_EMAIL_KEY) ?? '';
      requestedAt = Number(sessionStorage.getItem(VERIFICATION_LINK_REQUESTED_AT_KEY) ?? 0);
      verificationWasCompleted = sessionStorage.getItem(VERIFICATION_COMPLETED_KEY) === 'true';
    } catch { /* email can be entered again when browser storage is unavailable */ }
    setEmail(savedEmail);
    if (requestedAt) {
      setSecondsLeft(Math.max(0, RESEND_COOLDOWN_SECONDS - Math.floor((Date.now() - requestedAt) / 1000)));
    }

    const token = new URLSearchParams(window.location.hash.slice(1)).get('token');
    window.history.replaceState(null, '', `${window.location.pathname}${window.location.search}`);

    if (!token) {
      setStatus(verificationWasCompleted ? 'verified' : 'pending');
      return;
    }
    if (tokenStarted.current) return;
    tokenStarted.current = true;
    setStatus('verifying');
    void verifyEmail(token)
      .then(() => {
        setError('');
        setStatus('verified');
        try {
          sessionStorage.setItem(VERIFICATION_COMPLETED_KEY, 'true');
          sessionStorage.removeItem(PENDING_EMAIL_KEY);
          sessionStorage.removeItem(VERIFICATION_LINK_REQUESTED_AT_KEY);
        } catch { /* verification is complete even if storage is unavailable */ }
      })
      .catch((cause: unknown) => {
        setError(cause instanceof AuthApiError
          ? cause.message
          : 'We could not verify this link. Request a new one and try again.');
        setStatus('error');
      });
  }, []);

  useEffect(() => {
    if (secondsLeft <= 0) return;
    const timer = window.setTimeout(() => setSecondsLeft((value) => Math.max(0, value - 1)), 1000);
    return () => window.clearTimeout(timer);
  }, [secondsLeft]);

  async function resend(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError('');
    setNotice('');
    const normalizedEmail = email.trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail)) {
      setError('Enter a valid email address to receive a new link.');
      return;
    }

    setResending(true);
    try {
      await resendVerificationLink(normalizedEmail);
      const requestedAt = Date.now();
      try {
        sessionStorage.setItem(PENDING_EMAIL_KEY, normalizedEmail);
        sessionStorage.setItem(VERIFICATION_LINK_REQUESTED_AT_KEY, String(requestedAt));
      } catch { /* the request was accepted even if browser storage is unavailable */ }
      setSecondsLeft(RESEND_COOLDOWN_SECONDS);
      setNotice('If an unverified account exists for this address, a new link will arrive shortly.');
      setStatus('pending');
    } catch (cause) {
      setError(cause instanceof AuthApiError ? cause.message : 'We could not send a new link. Please try again.');
    } finally {
      setResending(false);
    }
  }

  if (status === 'checking' || status === 'verifying') {
    return (
      <section className="w-full" aria-live="polite" aria-busy="true">
        <div className="mb-6 grid size-14 place-items-center rounded-full bg-pitch-soft text-pitch-dark">
          <LoaderCircle className="size-7 animate-spin" aria-hidden="true" />
        </div>
        <h1 className="text-4xl font-extrabold sm:text-5xl">Verifying your email</h1>
        <p className="mt-3 text-base text-mute">This will only take a moment.</p>
      </section>
    );
  }

  if (status === 'verified') {
    return (
      <section className="w-full">
        <div className="mb-6 grid size-14 place-items-center rounded-full bg-pitch-soft text-pitch-dark">
          <BadgeCheck className="size-7" aria-hidden="true" />
        </div>
        <h1 className="text-4xl font-extrabold sm:text-5xl">Email verified</h1>
        <p className="mt-3 text-base leading-7 text-mute">Your account is ready. Sign in to continue to Vanguard.</p>
        <button type="button" onClick={() => router.replace('/login')} className={`${buttonClass('primary', 'lg', 'mt-8 w-full')} gap-2`}>
          Proceed to login
          <span aria-hidden="true">→</span>
        </button>
      </section>
    );
  }

  return (
    <section className="w-full">
      <div className="mb-6 grid size-14 place-items-center rounded-full bg-pitch-soft text-pitch-dark">
        {status === 'error'
          ? <CircleAlert className="size-7" aria-hidden="true" />
          : <Mail className="size-7" aria-hidden="true" />}
      </div>
      <h1 className="text-4xl font-extrabold sm:text-5xl">{status === 'error' ? 'Link not verified' : 'Check your email'}</h1>
      <p className="mt-3 text-base leading-7 text-mute">
        {status === 'error'
          ? 'This link may have expired or already been used. You can request a fresh verification link below.'
          : 'We sent a secure verification link to your email. Open it to finish setting up your account.'}
      </p>

      <form className="mt-8 space-y-4" onSubmit={resend} noValidate>
        <div>
          <label htmlFor="verification-email" className="label">Email address</label>
          <input placeholder="you@example.com"
            id="verification-email"
            className="field"
            type="email"
            autoComplete="email"
            value={email}
            onChange={(event) => { setEmail(event.target.value); setError(''); setNotice(''); }}
            required
            aria-invalid={Boolean(error)}
            aria-describedby={error ? 'verification-error' : undefined}
          />
        </div>
        {error && <p id="verification-error" role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-danger">{error}</p>}
        {notice && <p role="status" className="rounded-lg bg-pitch-soft p-3 text-sm text-pitch-dark">{notice}</p>}
        <button type="submit" disabled={resending || secondsLeft > 0} className={`${buttonClass('primary', 'lg', 'w-full')} gap-2`}>
          {resending
            ? <><LoaderCircle className="size-4 animate-spin" aria-hidden="true" /> Sending link…</>
            : secondsLeft > 0
              ? `Send another link in ${secondsLeft}s`
              : <><RefreshCw className="size-4" aria-hidden="true" /> Send a new verification link</>}
        </button>
      </form>
      <button type="button" onClick={() => router.replace('/login')} className="mt-5 w-full rounded-lg px-3 py-2 text-sm font-semibold text-pitch-dark underline-offset-4 hover:underline">
        Back to login
      </button>
    </section>
  );
}
