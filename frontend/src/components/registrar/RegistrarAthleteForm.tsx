'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ArrowLeft, ArrowRight, Check } from 'lucide-react';
import type { Org } from '@/lib/orgs';
import {
  createRegistrarAthlete,
  getRegistrarOrganizations,
  updateRegistrarAthlete,
  type RegistrarAthlete,
} from '@/lib/api-registrars';
import { AuthApiError } from '@/lib/auth';
import {
  REGISTRAR_STEP_KEYS,
  STEP_LABEL,
  emptyDraft,
  fid,
  fromPayload,
  toPayload,
  validateStep,
  type Draft,
  type Errors,
} from '@/lib/wizard';
import { buttonClass } from '@/lib/ui';
import { cn } from '@/lib/utils';
import { StepBasics } from '@/components/wizard/StepBasics';
import { StepSports } from '@/components/wizard/StepSports';
import { StepSportDetails } from '@/components/wizard/StepSportDetails';
import { StepMedia } from '@/components/wizard/StepMedia';
import { StepVerify } from '@/components/wizard/StepVerify';
import { StepReview } from '@/components/wizard/StepReview';
import { SelectField } from '@/components/ui/SelectField';

const LAST = REGISTRAR_STEP_KEYS.length - 1;
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** Turns a registrar athlete from the API back into wizard fields. */
export function draftFromRegistrarAthlete(athlete: RegistrarAthlete): Draft {
  return fromPayload({
    firstName: athlete.firstName,
    lastName: athlete.lastName,
    dateOfBirth: athlete.dateOfBirth,
    gender: athlete.gender,
    location: {
      province: athlete.province,
      district: athlete.district,
      sector: athlete.sector || null,
      cell: athlete.cell ?? null,
      village: athlete.village ?? null,
    },
    bio: athlete.bio || null,
    sports: athlete.sports.map((sport) => {
      const details = sport as typeof sport & { isPrimary?: boolean; style?: string | null };
      return {
        sport: sport.sport,
        isPrimary: Boolean(details.isPrimary),
        position: sport.position ?? null,
        dominantSide: sport.dominantSide ?? null,
        yearsPlaying: sport.yearsPlaying ?? null,
        style: details.style ?? null,
      };
    }),
    milestones: athlete.milestones.map(({ title, sport, achievedOn, source }) => ({ title, sport, achievedOn, source: source ?? null })),
    consent: true,
  });
}

/**
 * The registrar's full athlete form: every step, including sport details and milestones, plus the organisation and
 * the family email that will confirm the profile. Used to create an athlete or correct one the registrar manages.
 */
export function RegistrarAthleteForm({ token, athlete }: { token: string; athlete?: RegistrarAthlete }) {
  const router = useRouter();
  const editing = Boolean(athlete);
  const [step, setStep] = useState(0);
  const [draft, setDraft] = useState<Draft>(() => (athlete ? draftFromRegistrarAthlete(athlete) : emptyDraft));
  const [ownerEmail, setOwnerEmail] = useState(athlete?.ownerEmail ?? '');
  const [orgs, setOrgs] = useState<Org[] | null>(null);
  const [organizationSlug, setOrganizationSlug] = useState(athlete?.organization?.slug ?? '');
  const [errors, setErrors] = useState<Errors>({});
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState('');
  const [saved, setSaved] = useState(false);
  const summary = useRef<HTMLDivElement>(null);
  const stepKey = REGISTRAR_STEP_KEYS[step];
  const canChangeEmail = !editing || (athlete?.status === 'AWAITING_FAMILY' && athlete.managedHere);

  useEffect(() => {
    if (editing) return;
    let active = true;
    getRegistrarOrganizations(token)
      .then((list) => {
        if (!active) return;
        setOrgs(list);
        if (list.length === 1) setOrganizationSlug(list[0].slug);
      })
      .catch(() => {
        if (active) setOrgs([]);
      });
    return () => {
      active = false;
    };
  }, [editing, token]);

  function extraErrors(): Errors {
    const problems: Errors = {};
    if (!editing && !organizationSlug) problems.organizationSlug = 'Choose the organisation you are registering this athlete for.';
    if (canChangeEmail && !EMAIL_PATTERN.test(ownerEmail.trim())) {
      problems.ownerEmail = 'Enter the email of the parent or guardian (or the athlete, if they are 18 or over).';
    }
    return problems;
  }

  function problemsFor(index: number): Errors {
    const key = REGISTRAR_STEP_KEYS[index];
    const problems = validateStep(key, draft, { registrar: true });
    return key === 'consent' ? { ...problems, ...extraErrors() } : problems;
  }

  function update(patch: Partial<Draft>) {
    const next = { ...draft, ...patch };
    setDraft(next);
    setSaved(false);
    if (Object.keys(errors).length) setErrors(validateStep(stepKey, next, { registrar: true }));
  }

  function go(index: number) {
    setErrors({});
    setFailure('');
    setStep(index);
  }

  function showErrors(index: number, problems: Errors) {
    setStep(index);
    setErrors(problems);
    requestAnimationFrame(() => summary.current?.focus());
  }

  async function submit() {
    if (busy) return;
    if (step < LAST) {
      const problems = problemsFor(step);
      if (Object.keys(problems).length) return showErrors(step, problems);
      go(step + 1);
      return;
    }
    for (let index = 0; index < LAST; index++) {
      const problems = problemsFor(index);
      if (Object.keys(problems).length) return showErrors(index, problems);
    }

    setBusy(true);
    setFailure('');
    const payload = {
      ...toPayload(draft, { registrar: true }),
      milestones: draft.milestones,
      ...(canChangeEmail ? { ownerEmail: ownerEmail.trim() } : {}),
    };
    try {
      if (athlete) {
        await updateRegistrarAthlete(token, athlete.slug, payload);
        setSaved(true);
        router.refresh();
      } else {
        const created = await createRegistrarAthlete(token, { ...payload, organizationSlug });
        router.push(`/registrar/athletes/${created.slug}?created=1`);
      }
    } catch (cause) {
      if (cause instanceof AuthApiError && cause.errors) {
        setFailure(Object.values(cause.errors).flat()[0] ?? cause.message);
      } else {
        setFailure(cause instanceof Error ? cause.message : 'Could not save the athlete. Try again.');
      }
    } finally {
      setBusy(false);
    }
  }

  const props = { d: draft, errors, update };

  return (
    <div className="card p-5 sm:p-7">
      <ol className="mb-6 flex flex-wrap gap-2" aria-label="Steps">
        {REGISTRAR_STEP_KEYS.map((key, index) => (
          <li key={key}>
            <button
              type="button"
              onClick={() => !busy && go(index)}
              aria-current={index === step ? 'step' : undefined}
              className={cn(
                'inline-flex min-h-9 items-center gap-1.5 rounded-full px-3 text-xs font-semibold ring-1 ring-inset transition-colors',
                index === step ? 'bg-pitch text-white ring-pitch' : index < step ? 'bg-pitch-soft text-pitch-dark ring-pitch/20' : 'bg-white text-mute ring-line',
              )}
            >
              {index < step ? <Check className="size-3.5" aria-hidden="true" /> : <span aria-hidden="true">{index + 1}</span>}
              {STEP_LABEL[key]}
            </button>
          </li>
        ))}
      </ol>

      <form
        noValidate
        onSubmit={(event) => {
          event.preventDefault();
          void submit();
        }}
      >
        <h2 className="mb-5 text-2xl font-extrabold">{STEP_LABEL[stepKey]}</h2>

        {!!Object.keys(errors).length && (
          <div ref={summary} tabIndex={-1} className="mb-5 rounded-xl bg-red-50 p-3 text-sm text-danger">
            <p className="font-semibold">Check the highlighted fields.</p>
            <ul className="mt-1 list-disc pl-5">
              {Object.entries(errors).map(([key, message]) => (
                <li key={key}><a className="underline" href={`#${fid(key)}`}>{message}</a></li>
              ))}
            </ul>
          </div>
        )}

        {stepKey === 'basics' && <StepBasics {...props} />}
        {stepKey === 'sports' && <StepSports {...props} />}
        {stepKey === 'details' && <StepSportDetails {...props} />}
        {stepKey === 'milestones' && <StepMedia {...props} />}
        {stepKey === 'consent' && (
          <div className="space-y-5">
            {!editing && (
              orgs && orgs.length > 1 ? (
                <SelectField
                  id={fid('organizationSlug')}
                  label="Registering for"
                  placeholder="Choose an organisation"
                  value={organizationSlug}
                  onValueChange={setOrganizationSlug}
                  options={orgs.map((org) => ({ value: org.slug, label: org.name }))}
                />
              ) : (
                <p className="rounded-xl bg-chalk p-3 text-sm">
                  Registering for <strong>{orgs?.[0]?.name ?? '…'}</strong>
                </p>
              )
            )}
            {errors.organizationSlug && <p role="alert" className="text-sm text-danger">{errors.organizationSlug}</p>}
            {canChangeEmail ? (
              <div>
                <label htmlFor={fid('ownerEmail')} className="label">Family email</label>
                <input
                  id={fid('ownerEmail')}
                  type="email"
                  className="field"
                  value={ownerEmail}
                  onChange={(event) => setOwnerEmail(event.target.value)}
                  placeholder="parent@example.com"
                  autoComplete="off"
                />
                <p className="mt-1 text-xs text-mute">
                  The parent or guardian for under-18s, or the athlete themselves if they are 18 or over. They confirm the
                  profile before it can be published.
                </p>
                {errors.ownerEmail && <p role="alert" className="mt-1 text-sm text-danger">{errors.ownerEmail}</p>}
              </div>
            ) : (
              <p className="rounded-xl bg-chalk p-3 text-sm text-mute">The family has confirmed this profile, so it now belongs to them.</p>
            )}
            <StepVerify {...props} registrar />
          </div>
        )}
        {stepKey === 'review' && (
          <StepReview d={draft} steps={REGISTRAR_STEP_KEYS} go={(index) => !busy && go(index)} />
        )}

        {failure && <p role="alert" className="mt-5 rounded-xl bg-red-50 p-3 text-sm text-danger">{failure}</p>}
        {saved && <p role="status" className="mt-5 rounded-xl bg-pitch-soft p-3 text-sm font-medium text-pitch-dark">Changes saved and recorded in the athlete’s history.</p>}

        <div className="mt-8 flex flex-wrap items-center justify-between gap-3 border-t border-line pt-5">
          <Link href="/registrar" className="text-sm font-semibold text-mute hover:text-ink">Cancel</Link>
          <div className="flex gap-3">
            {step > 0 && (
              <button type="button" disabled={busy} onClick={() => go(step - 1)} className={buttonClass('outline')}>
                <ArrowLeft className="size-4" aria-hidden="true" />Back
              </button>
            )}
            <button type="submit" disabled={busy} className={buttonClass('primary', 'lg')}>
              {busy ? 'Saving…' : step === LAST ? (editing ? 'Save changes' : 'Register athlete') : 'Continue'}
              {!busy && step < LAST && <ArrowRight className="size-4" aria-hidden="true" />}
            </button>
          </div>
        </div>
      </form>
    </div>
  );
}
