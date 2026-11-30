'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { CheckCircle2, Clock, ShieldAlert } from 'lucide-react';
import {
  SCOUT_ROLE_LABEL,
  getMyScoutApplication,
  submitScoutApplication,
  type ScoutApplication,
  type ScoutApplicationInput,
  type ScoutRole,
} from '@/lib/api-scouts';
import { AuthApiError, getCurrentUser, normalizeRwandanMobilePhone } from '@/lib/auth';
import { apiRole, useSession } from '@/lib/session';
import { buttonClass } from '@/lib/ui';
import { formatDate } from '@/lib/utils';
import { Field, ariaErr } from '@/components/wizard/Field';
import { SelectField } from '@/components/ui/SelectField';

interface FormState {
  organisation: string;
  scoutRole: ScoutRole | '';
  phone: string;
  reference: string;
  reason: string;
}

const emptyForm: FormState = { organisation: '', scoutRole: '', phone: '', reference: '', reason: '' };

const ROLE_OPTIONS = (Object.keys(SCOUT_ROLE_LABEL) as ScoutRole[]).map((value) => ({ value, label: SCOUT_ROLE_LABEL[value] }));

/** Lets a scout apply for vetting and follow the decision. */
export function ScoutApplicationForm() {
  const { apiUser, accessToken, ready, updateApiUser } = useSession();
  const [application, setApplication] = useState<ScoutApplication | null>(null);
  const [loadState, setLoadState] = useState<'loading' | 'ready' | 'failed'>('loading');
  const [editing, setEditing] = useState(false);
  const [form, setForm] = useState<FormState>(emptyForm);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState('');
  const heading = useRef<HTMLHeadingElement>(null);
  const role = apiRole(apiUser);

  useEffect(() => {
    if (!accessToken || role !== 'SCOUT') return;
    let active = true;
    getMyScoutApplication(accessToken)
      .then((current) => {
        if (!active) return;
        setApplication(current);
        setEditing(current === null);
        if (current) {
          setForm({
            organisation: current.organisation,
            scoutRole: current.scout_role,
            phone: current.phone,
            reference: current.reference ?? '',
            reason: current.reason,
          });
        }
        setLoadState('ready');
      })
      .catch(() => {
        if (active) setLoadState('failed');
      });
    return () => {
      active = false;
    };
  }, [accessToken, role]);

  useEffect(() => {
    if (loadState === 'ready') heading.current?.focus();
  }, [loadState, editing]);

  if (!ready) return <p role="status" className="text-mute">Loading your account…</p>;

  if (!apiUser || !accessToken) {
    return (
      <Panel title="Sign in to apply">
        <p className="text-sm text-mute">Scout verification is linked to your Vanguard account.</p>
        <div className="mt-5 flex gap-3"><Link href="/login" className={buttonClass('primary', 'md')}>Sign in</Link></div>
      </Panel>
    );
  }

  if (role !== 'SCOUT') {
    return (
      <Panel title="Scout verification is for scout accounts">
        <p className="text-sm text-mute">Choose “Discover athletes” during account setup to create a scout account, then apply here.</p>
        <div className="mt-5 flex gap-3"><Link href="/dashboard" className={buttonClass('primary', 'md')}>Back to dashboard</Link></div>
      </Panel>
    );
  }

  if (loadState === 'loading') return <p role="status" className="text-mute">Loading your application…</p>;
  if (loadState === 'failed') {
    return (
      <Panel title="Could not load your application">
        <button type="button" className={buttonClass('primary', 'md', 'mt-2')} onClick={() => window.location.reload()}>Try again</button>
      </Panel>
    );
  }

  const set = <K extends keyof FormState>(key: K, value: FormState[K]) => setForm((f) => ({ ...f, [key]: value }));

  function validate(): Record<string, string> {
    const problems: Record<string, string> = {};
    if (form.organisation.trim().length < 2) problems.organisation = 'Enter your club, academy or organisation.';
    if (!form.scoutRole) problems.scoutRole = 'Choose your role.';
    if (!normalizeRwandanMobilePhone(form.phone)) problems.phone = 'Enter a Rwandan mobile number, like 0788 123 456.';
    if (form.reason.trim().length < 20) problems.reason = 'Tell us a little more (at least 20 characters).';
    return problems;
  }

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy || !accessToken) return;
    const problems = validate();
    setErrors(problems);
    if (Object.keys(problems).length) return;

    const input: ScoutApplicationInput = {
      organisation: form.organisation.trim(),
      scout_role: form.scoutRole as ScoutRole,
      phone: normalizeRwandanMobilePhone(form.phone)!,
      reference: form.reference.trim() || null,
      reason: form.reason.trim(),
    };

    setBusy(true);
    setFailure('');
    try {
      setApplication(await submitScoutApplication(accessToken, input));
      setEditing(false);
      updateApiUser(await getCurrentUser(accessToken));
    } catch (cause) {
      if (cause instanceof AuthApiError && cause.errors) {
        const fieldMap: Record<string, keyof FormState> = { scout_role: 'scoutRole' };
        setErrors(Object.fromEntries(Object.entries(cause.errors).map(([key, messages]) => [fieldMap[key] ?? key, messages?.[0] ?? ''])));
      }
      setFailure(cause instanceof Error ? cause.message : 'Could not submit your application. Try again.');
    } finally {
      setBusy(false);
    }
  }

  if (application && !editing) {
    return (
      <div className="panel p-6">
        <StatusBanner application={application} headingRef={heading} />
        <dl className="mt-6 grid gap-3 text-sm sm:grid-cols-2">
          <Detail label="Organisation" value={application.organisation} />
          <Detail label="Role" value={SCOUT_ROLE_LABEL[application.scout_role]} />
          <Detail label="Phone" value={application.phone} />
          <Detail label="Licence or federation reference" value={application.reference || 'Not provided'} />
          <div className="sm:col-span-2"><Detail label="Why you scout on Vanguard" value={application.reason} /></div>
        </dl>
        <div className="mt-6 flex flex-wrap gap-3">
          {application.status === 'approved' ? (
            <Link href="/scout" className={buttonClass('primary', 'md')}>Discover athletes</Link>
          ) : (
            <button type="button" className={buttonClass('primary', 'md')} onClick={() => setEditing(true)}>
              {application.status === 'rejected' ? 'Update and resubmit' : 'Edit application'}
            </button>
          )}
          <Link href="/dashboard" className={buttonClass('outline', 'md')}>Back to dashboard</Link>
        </div>
      </div>
    );
  }

  return (
    <form noValidate onSubmit={(event) => void submit(event)} className="panel space-y-5 p-6">
      <div>
        <h2 ref={heading} tabIndex={-1} className="text-2xl font-extrabold">
          {application ? 'Update your application' : 'Apply for scout verification'}
        </h2>
        <p className="mt-1 text-sm text-mute">
          A Vanguard administrator checks these details before you can see athlete portfolios. Parents still approve every contact request.
        </p>
      </div>

      {application?.status === 'rejected' && application.rejection_reason && (
        <p className="rounded-lg bg-red-50 p-3 text-sm text-danger">Reason given: {application.rejection_reason}</p>
      )}

      <Field id="sa-organisation" label="Club, academy or organisation" error={errors.organisation}>
        <input placeholder="e.g. Remera Football Academy" id="sa-organisation" className="field" maxLength={120} value={form.organisation} onChange={(e) => set('organisation', e.target.value)} {...ariaErr('sa-organisation', errors.organisation)} />
      </Field>

      <SelectField id="sa-role" label="Your role" placeholder="Choose your role" value={form.scoutRole} options={ROLE_OPTIONS} onValueChange={(value) => set('scoutRole', value)} error={errors.scoutRole} />

      <Field id="sa-phone" label="Work phone" error={errors.phone} hint="A Rwandan mobile number we can call to confirm your role.">
        <input placeholder="0788 123 456" id="sa-phone" className="field" type="tel" inputMode="tel" autoComplete="tel" value={form.phone} onChange={(e) => set('phone', e.target.value)} {...ariaErr('sa-phone', errors.phone)} />
      </Field>

      <Field id="sa-reference" label="Coaching licence or federation reference (optional)" error={errors.reference} hint="For example a FERWAFA or CAF licence number.">
        <input placeholder="e.g. FERWAFA-2026-114" id="sa-reference" className="field" maxLength={80} value={form.reference} onChange={(e) => set('reference', e.target.value)} {...ariaErr('sa-reference', errors.reference)} />
      </Field>

      <Field id="sa-reason" label="How you will use Vanguard" error={errors.reason} hint={`${form.reason.length}/500 characters`}>
        <textarea placeholder="Which teams you coach or scout for, and the age groups you recruit." id="sa-reason" className="field min-h-28" maxLength={500} value={form.reason} onChange={(e) => set('reason', e.target.value)} {...ariaErr('sa-reason', errors.reason)} />
      </Field>

      {failure && <p role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-danger">{failure}</p>}

      <div className="flex flex-wrap justify-end gap-3 border-t border-line pt-5">
        {application && (
          <button type="button" disabled={busy} className={buttonClass('outline')} onClick={() => setEditing(false)}>Cancel</button>
        )}
        <button type="submit" disabled={busy} className={buttonClass('primary', 'lg')}>
          {busy ? 'Submitting…' : application ? 'Resubmit application' : 'Submit application'}
        </button>
      </div>
    </form>
  );
}

function StatusBanner({ application, headingRef }: { application: ScoutApplication; headingRef: React.RefObject<HTMLHeadingElement | null> }) {
  const { status } = application;
  const Icon = status === 'approved' ? CheckCircle2 : status === 'rejected' ? ShieldAlert : Clock;
  const title = status === 'approved' ? 'You are a verified scout' : status === 'rejected' ? 'Your application was not approved' : 'Application under review';
  const body = status === 'approved'
    ? 'You can now search athlete portfolios. Contact with athletes still needs a parent or guardian’s approval.'
    : status === 'rejected'
      ? application.rejection_reason ?? 'Update your details and resubmit.'
      : `Submitted ${formatDate(application.submitted_at)}. An administrator will review it soon.`;

  return (
    <div className="flex items-start gap-3">
      <Icon className={status === 'rejected' ? 'mt-1 size-7 shrink-0 text-danger' : 'mt-1 size-7 shrink-0 text-pitch'} aria-hidden="true" />
      <div>
        <h2 ref={headingRef} tabIndex={-1} className="text-2xl font-extrabold">{title}</h2>
        <p className="mt-1 text-sm text-mute">{body}</p>
      </div>
    </div>
  );
}

function Detail({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <dt className="text-mute">{label}</dt>
      <dd className="mt-0.5 break-words font-semibold">{value}</dd>
    </div>
  );
}

function Panel({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="panel p-6">
      <h2 className="text-2xl font-extrabold">{title}</h2>
      <div className="mt-2">{children}</div>
    </div>
  );
}
