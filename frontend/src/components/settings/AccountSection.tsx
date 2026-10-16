'use client';

import { useEffect, useState } from 'react';
import { useSession } from '@/lib/session';
import { useStoredState } from '@/lib/use-stored-state';
import { buttonClass } from '@/lib/ui';
import { Field, ariaErr } from '@/components/wizard/Field';

interface Account { fullName: string; phone: string; email: string; locale: 'en' | 'rw' | 'fr' }

const RW_PHONE = /^(\+?250|0)7[2389]\d{7}$/;
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function AccountSection() {
  const { user } = useSession();
  const [saved, setSaved] = useStoredState<Account>(`impano:settings:account:${user.id}`, { fullName: user.name, phone: '', email: '', locale: 'en' });
  const [draft, setDraft] = useState<Account>(saved);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [status, setStatus] = useState('');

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
    </section>
  );
}