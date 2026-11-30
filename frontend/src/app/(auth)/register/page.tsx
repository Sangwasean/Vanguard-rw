'use client';

import { useState, useSyncExternalStore } from 'react';
import { PasswordField } from '@/components/ui/PasswordField';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { AuthApiError, meetsPasswordPolicy, normalizeRwandanMobilePhone, VERIFICATION_COMPLETED_KEY, VERIFICATION_LINK_REQUESTED_AT_KEY, PENDING_EMAIL_KEY, register } from '@/lib/auth';
import { buttonClass } from '@/lib/ui';
import { SelectField } from '@/components/ui/SelectField';

const subscribeToNothing = () => () => {};
const readInvitedEmail = () => new URLSearchParams(window.location.search).get('email') ?? '';
const noInvitedEmailOnServer = () => '';

export default function RegisterPage() {
  const router = useRouter();
  /** A club registrar's invitation links here with ?email=, so the family signs up with the address the club used. */
  const invitedEmail = useSyncExternalStore(subscribeToNothing, readInvitedEmail, noInvitedEmailOnServer);
  const [typedEmail, setEmail] = useState<string | null>(null);
  const email = typedEmail ?? invitedEmail;
  const [gender, setGender] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [error, setError] = useState('');
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);

  function clearFieldError(field: string) {
    setFieldErrors((current) => {
      if (!current[field]) return current;
      const next = { ...current };
      delete next[field];
      return next;
    });
    setError('');
  }

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError('');
    setFieldErrors({});
    const fields = new FormData(event.currentTarget);
    const first_name = String(fields.get('first_name') ?? '').trim();
    const last_name = String(fields.get('last_name') ?? '').trim();
    const normalizedEmail = email.trim();
    const enteredPhone = String(fields.get('phone') ?? '');
    const phone = normalizeRwandanMobilePhone(enteredPhone);
    const errors: Record<string, string> = {};
    if (!first_name) errors.first_name = 'Enter your first name.';
    else if (first_name.length > 80) errors.first_name = 'First name must be 80 characters or fewer.';
    if (!last_name) errors.last_name = 'Enter your last name.';
    else if (last_name.length > 80) errors.last_name = 'Last name must be 80 characters or fewer.';
    if (!normalizedEmail) errors.email = 'Enter your email address.';
    else if (normalizedEmail.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail)) {
      errors.email = 'Enter a valid email address.';
    }
    if (!phone) {
      errors.phone = 'Enter a Rwandan mobile number, such as 0788 123 456 or +250 788 123 456.';
    }
    if (gender && !['man', 'woman', 'another', 'prefer_not_to_say'].includes(gender)) {
      errors.gender = 'Choose one of the listed options.';
    }
    if (!meetsPasswordPolicy(password)) {
      errors.password = 'Use at least 6 characters with uppercase and lowercase letters, a number, and a symbol.';
    }
    if (!confirmPassword) errors.confirm = 'Confirm your password.';
    else if (password !== confirmPassword) errors.confirm = 'The passwords do not match.';
    if (Object.keys(errors).length) {
      setFieldErrors(errors);
      return;
    }
    if (!phone) return;

    setBusy(true);
    try {
      await register({ first_name, last_name, phone, gender, email: normalizedEmail, password });
      try {
        sessionStorage.removeItem(VERIFICATION_COMPLETED_KEY);
        sessionStorage.setItem(PENDING_EMAIL_KEY, normalizedEmail);
        sessionStorage.setItem(VERIFICATION_LINK_REQUESTED_AT_KEY, String(Date.now()));
      } catch { /* the address can be entered again on the verification screen */ }
      router.push('/verify-email');
    } catch (cause) {
      if (cause instanceof AuthApiError && cause.errors && Object.keys(cause.errors).length) {
        const serverErrors = Object.fromEntries(Object.entries(cause.errors).map(([field, messages]) => [field === 'password_confirmation' ? 'confirm' : field, messages?.[0] ?? 'Check this field.']));
        setFieldErrors(serverErrors);
      } else {
        setError(cause instanceof AuthApiError ? cause.message : 'Could not create the account. Try again.');
      }
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="w-full">
      <h1 className="text-4xl font-extrabold sm:text-5xl">Create your account</h1>
      <form className="mt-8 space-y-5" onSubmit={submit} noValidate>
        <div className="grid gap-4 sm:grid-cols-2">
          {(['first_name', 'last_name'] as const).map((name) => (
            <div key={name}>
              <label htmlFor={name} className="label">{name === 'first_name' ? 'First name' : 'Last name'}</label>
              <input id={name} name={name} className={fieldClass(name, fieldErrors)} autoComplete={name === 'first_name' ? 'given-name' : 'family-name'} placeholder={name === 'first_name' ? 'e.g. Aline' : 'e.g. Uwase'} maxLength={80} required onChange={() => clearFieldError(name)} {...errorProps(name, fieldErrors)} />
              <FieldError field={name} errors={fieldErrors} />
            </div>
          ))}
        </div>
        <div>
          <label htmlFor="email" className="label">Email</label>
          <input id="email" className={fieldClass('email', fieldErrors)} type="email" autoComplete="email" placeholder="you@example.com" value={email} onChange={(event) => { setEmail(event.target.value); clearFieldError('email'); }} required {...errorProps('email', fieldErrors)} />
          <FieldError field="email" errors={fieldErrors} />
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="phone" className="label">Mobile number</label>
            <input id="phone" name="phone" className={fieldClass('phone', fieldErrors)} type="tel" autoComplete="tel" placeholder="0788 123 456" required onChange={() => clearFieldError('phone')} {...errorProps('phone', fieldErrors)} />
            <FieldError field="phone" errors={fieldErrors} />
          </div>
          <div>
            <SelectField id="gender" name="gender" label="Gender (optional)"
              options={[
                { value: 'man', label: 'Male' },
                { value: 'woman', label: 'Female' },
              ]}
              value={gender}
              onValueChange={(value) => { setGender(value); clearFieldError('gender'); }}
              placeholder="Select gender"
              error={fieldErrors.gender}
            />
          </div>
        </div>
        <div>
          <label htmlFor="password" className="label">Password</label>
          <PasswordField id="password" autoComplete="new-password" placeholder="Create a password" value={password} onChange={(event) => { setPassword(event.target.value); clearFieldError('password'); clearFieldError('confirm'); }} className={fieldClass('password', fieldErrors)} required {...errorProps('password', fieldErrors)} />
          <FieldError field="password" errors={fieldErrors} />
          {!fieldErrors.password && <p className="mt-1 text-xs text-mute">At least 6 characters, with uppercase and lowercase letters, a number, and a symbol.</p>}
        </div>
        <div>
          <label htmlFor="confirm-password" className="label">Confirm password</label>
          <PasswordField id="confirm-password" autoComplete="new-password" placeholder="Type the password again" value={confirmPassword} onChange={(event) => { setConfirmPassword(event.target.value); clearFieldError('confirm'); }} className={fieldClass('confirm', fieldErrors)} required {...errorProps('confirm', fieldErrors)} />
          <FieldError field="confirm" errors={fieldErrors} />
        </div>
        {error && <p role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-danger">{error}</p>}
        <button type="submit" disabled={busy} className={buttonClass('primary', 'lg', 'w-full')}>
          {busy ? 'Creating account…' : 'Create account'}
        </button>
        <p className="text-center text-sm text-mute">
          Already registered? <Link href="/login" className="font-semibold text-pitch-dark underline-offset-4 hover:underline">Sign in</Link>
        </p>
      </form>
    </div>
  );
}

function errorProps(field: string, errors: Record<string, string>) {
  return errors[field] ? { 'aria-invalid': true, 'aria-describedby': `register-${field}-error` } as const : {};
}

function fieldClass(field: string, errors: Record<string, string>) {
  return errors[field] ? 'field border-danger' : 'field';
}

function FieldError({ field, errors }: { field: string; errors: Record<string, string> }) {
  return errors[field] ? <p id={`register-${field}-error`} role="alert" className="mt-1 text-sm text-danger">{errors[field]}</p> : null;
}
