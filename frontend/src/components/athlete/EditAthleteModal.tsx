'use client';

import { useEffect, useRef, useState } from 'react';
import { AlertTriangle, ArrowLeft, ArrowRight, Info } from 'lucide-react';
import { updateAthleteProfile } from '@/lib/api';
import { apiRole, useSession } from '@/lib/session';
import type { AthleteProfile } from '@/lib/types';
import { buttonClass } from '@/lib/ui';
import { FAMILY_STEP_KEYS, LAST_STEP, STEPS, fid, fromProfile, toPayload, validateStep, type Draft, type Errors } from '@/lib/wizard';
import { WizardModalFrame } from '@/components/wizard/WizardModalFrame';
import { StepBasics } from '@/components/wizard/StepBasics';
import { StepSports } from '@/components/wizard/StepSports';
import { StepVerify } from '@/components/wizard/StepVerify';
import { StepReview } from '@/components/wizard/StepReview';

/**
 * Lets the owner correct a published profile: athlete details, location, bio and the list of sports. Positions,
 * statistics and milestones stay as the club registrar recorded them, so scouts can keep relying on them.
 */
export function EditAthleteModal({
  athlete,
  onClose,
  onSaved,
}: {
  athlete: AthleteProfile;
  onClose: () => void;
  onSaved: (updated: AthleteProfile) => void;
}) {
  const { apiUser, accessToken } = useSession();
  const isAthlete = apiRole(apiUser) === 'ATHLETE';
  const [original] = useState<Draft>(() => fromProfile(athlete));
  const [draft, setDraft] = useState<Draft>(original);
  const [step, setStep] = useState(0);
  const [errors, setErrors] = useState<Errors>({});
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState('');
  const heading = useRef<HTMLHeadingElement>(null);
  const summary = useRef<HTMLDivElement>(null);

  const stepKey = FAMILY_STEP_KEYS[step];
  const validateOptions = { isAthlete };
  const dobChanged = draft.dob !== original.dob;
  const changed = JSON.stringify({ ...draft, consent: false }) !== JSON.stringify({ ...original, consent: false });

  useEffect(() => {
    heading.current?.focus();
  }, [step]);

  function update(patch: Partial<Draft>) {
    const next = { ...draft, ...patch };
    setDraft(next);
    if (Object.keys(errors).length) setErrors(validateStep(stepKey, next, validateOptions));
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

  async function advance() {
    if (busy || !accessToken) return;
    if (step < LAST_STEP) {
      const problems = validateStep(stepKey, draft, validateOptions);
      if (Object.keys(problems).length) return showErrors(step, problems);
      go(step + 1);
      return;
    }
    for (let index = 0; index < LAST_STEP; index++) {
      const problems = validateStep(FAMILY_STEP_KEYS[index], draft, validateOptions);
      if (Object.keys(problems).length) return showErrors(index, problems);
    }
    setBusy(true);
    setFailure('');
    try {
      onSaved(await updateAthleteProfile(accessToken, athlete.slug, toPayload(draft)));
    } catch (cause) {
      setFailure(cause instanceof Error ? cause.message : 'Could not save your changes. Try again.');
    } finally {
      setBusy(false);
    }
  }

  const props = { d: draft, errors, update };

  return (
    <WizardModalFrame
      title={`Edit ${athlete.firstName}’s profile`}
      subtitle="Update the athlete’s details and sports. Positions, statistics and milestones come from the club registrar."
      step={step}
      steps={STEPS}
      onClose={onClose}
      onJump={busy ? undefined : go}
    >
      <form
        noValidate
        onSubmit={(event) => {
          event.preventDefault();
          void advance();
        }}
      >
        <h1 ref={heading} tabIndex={-1} className="mb-6 text-2xl font-extrabold sm:text-3xl">
          {STEPS[step]}
        </h1>

        {!!Object.keys(errors).length && (
          <div ref={summary} tabIndex={-1} className="mb-5 rounded-xl bg-red-50 p-3 text-sm text-danger">
            <p className="font-semibold">Check the highlighted fields.</p>
            <ul className="mt-1 list-disc pl-5">
              {Object.entries(errors).map(([key, message]) => (
                <li key={key}>
                  <a
                    className="underline"
                    href={`#${fid(key)}`}
                    onClick={(event) => {
                      const target = document.getElementById(fid(key));
                      if (target) {
                        event.preventDefault();
                        target.focus();
                      }
                    }}
                  >
                    {message}
                  </a>
                </li>
              ))}
            </ul>
          </div>
        )}

        {stepKey === 'basics' && <StepBasics {...props} />}
        {stepKey === 'sports' && (
          <>
            <StepSports {...props} />
            <p className="mt-4 flex items-start gap-2 rounded-xl bg-chalk p-3 text-sm text-mute">
              <Info className="mt-0.5 size-4 shrink-0 text-pitch" aria-hidden="true" />
              Positions, preferred side and years playing for each sport are kept as your club registrar recorded them.
              A new sport starts without them until the registrar adds them.
            </p>
          </>
        )}
        {stepKey === 'consent' && <StepVerify {...props} isAthlete={isAthlete} />}
        {stepKey === 'review' && (
          <>
            {dobChanged && athlete.verified && (
              <p role="alert" className="mb-5 flex items-start gap-2 rounded-xl border border-sun bg-sun-soft/70 p-3 text-sm">
                <AlertTriangle className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
                You changed the date of birth. The ID verified badge will be removed until a new document is checked.
              </p>
            )}
            {!changed && <p className="mb-5 rounded-xl bg-chalk p-3 text-sm text-mute">You have not changed anything yet.</p>}
            <StepReview d={draft} steps={FAMILY_STEP_KEYS} editing go={(index) => { if (!busy) go(index); }} />
          </>
        )}

        {failure && (
          <p role="alert" className="mt-5 rounded-xl bg-red-50 p-3 text-sm text-danger">
            {failure}
          </p>
        )}

        <div className="mt-8 flex flex-wrap justify-between gap-3 border-t border-line pt-5">
          <button type="button" onClick={onClose} disabled={busy} className={buttonClass('ghost')}>
            Cancel
          </button>
          <div className="flex flex-wrap gap-3">
            {step > 0 && (
              <button type="button" disabled={busy} onClick={() => go(step - 1)} className={buttonClass('outline')}>
                <ArrowLeft size={16} aria-hidden="true" />
                Back
              </button>
            )}
            <button type="submit" disabled={busy || (step === LAST_STEP && !changed)} className={buttonClass('primary', 'lg')}>
              {busy ? 'Saving…' : step === LAST_STEP ? 'Save changes' : 'Continue'}
              {!busy && step < LAST_STEP && <ArrowRight size={16} aria-hidden="true" />}
            </button>
          </div>
        </div>
      </form>
    </WizardModalFrame>
  );
}
