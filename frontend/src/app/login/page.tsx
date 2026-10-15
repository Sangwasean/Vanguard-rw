'use client';

import { useState } from 'react';
import Link from 'next/link';
import { buttonClass } from '@/lib/ui';

export default function LoginPage() {
  const [mode, setMode] = useState<'phone' | 'email'>('phone');
  const [sent, setSent] = useState(false);

  return (
    <div className="container-page max-w-md py-10">
      <h1 className="text-3xl font-extrabold">Sign in</h1>
      <p className="mt-1 text-sm text-mute">New here? <Link href="/register" className="font-semibold text-lake hover:underline">Create an account</Link></p>

      <div className="mt-6 flex gap-2" role="group" aria-label="Sign in method">
        {(['phone', 'email'] as const).map((m) => (
          <button key={m} type="button" aria-pressed={mode === m} onClick={() => { setMode(m); setSent(false); }} className={buttonClass(mode === m ? 'primary' : 'outline', 'sm', 'flex-1')}>
            {m === 'phone' ? 'Phone number' : 'Email'}
          </button>
        ))}
      </div>

      <form
        className="panel mt-4 space-y-4 p-4"
        onSubmit={(e) => { e.preventDefault(); setSent(true); /* supabase.auth.signInWithOtp(...) */ }}
      >
        {mode === 'phone' ? (
          <div>
            <label htmlFor="phone" className="label">Phone number</label>
            <input id="phone" className="field" type="tel" inputMode="tel" autoComplete="tel" placeholder="+250 78X XXX XXX" required />
            <p className="mt-1 text-xs text-mute">We will text you a 6-digit code.</p>
          </div>
        ) : (
          <>
            <div>
              <label htmlFor="email" className="label">Email</label>
              <input id="email" className="field" type="email" autoComplete="email" required />
            </div>
            <div>
              <label htmlFor="password" className="label">Password</label>
              <input id="password" className="field" type="password" autoComplete="current-password" required />
            </div>
          </>
        )}
        <button type="submit" className={buttonClass('primary', 'lg', 'w-full')}>{mode === 'phone' ? 'Send code' : 'Sign in'}</button>
        {sent && <p role="status" className="rounded-lg bg-sun-soft p-3 text-sm">Sign-in is not connected yet. Connect Supabase Auth in <code>lib/auth.ts</code> to enable it.</p>}
      </form>
    </div>
  );
}
