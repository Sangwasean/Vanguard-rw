'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { ArrowLeft, ArrowRight, CheckCircle2 } from 'lucide-react';
import { WizardModalFrame } from './WizardModalFrame';
import { getMyAthleteProfiles, publishAthleteProfile } from '@/lib/api';
import { apiRole, PROFILE_OWNER_ROLES, useSession } from '@/lib/session';
import type { AthleteProfile } from '@/lib/types';
import {
  FAMILY_STEP_KEYS,
  LAST_STEP,
  STEPS,
  emptyDraft,
  fid,
  toPayload,
  validateStep,
  type Draft,
  type Errors,
} from '@/lib/wizard';
import { buttonClass } from '@/lib/ui';
import { StepBasics } from './StepBasics';
import { StepSports } from './StepSports';
import { StepSportDetails } from './StepSportDetails';
import { StepVerify } from './StepVerify';
import { StepReview } from './StepReview';

/**
 * "Add an athlete" as a modal on the dashboard. `onPublished` lets the dashboard refresh once a profile goes live.
 */
export function AddAthleteModal({ onClose, onPublished }: { onClose: () => void; onPublished?: () => void }) {
  const { apiUser, accessToken } = useSession();
  const role = apiRole(apiUser);
  if (!apiUser || !accessToken || role === null || !PROFILE_OWNER_ROLES.includes(role)) return null;

  return (
    <AthleteForm
      key={apiUser.id}
      token={accessToken}
      isAthlete={role === 'ATHLETE'}
      onClose={onClose}
      onPublished={onPublished}
    />
  );
}

/**
 * Family and adult-athlete profiles are published as soon as the owner completes the form.
 */
function AthleteForm({ token, isAthlete, onClose, onPublished }: { token: string; isAthlete: boolean; onClose: () => void; onPublished?: () => void }) {
  const [step, setStep] = useState(0);
  const [ownProfile, setOwnProfile] = useState<AthleteProfile | null>(null);
  const stepKey = FAMILY_STEP_KEYS[step];
  const validateOptions = { isAthlete };
  const [draft, setDraft] = useState<Draft>(emptyDraft);
  const [errors, setErrors] = useState<Errors>({});
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState('');
  const [published, setPublished] = useState<AthleteProfile | null>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const summary = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!isAthlete) return;
    let active = true;
    getMyAthleteProfiles(token)
      .then((profiles) => {
        if (active) setOwnProfile(profiles[0] ?? null);
      })
      .catch(() => { /* the API still refuses a second profile */ });
    return () => {
      active = false;
    };
  }, [isAthlete, token]);

  useEffect(() => {
    heading.current?.focus();
  }, [step, published]);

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
    if (busy) return;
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
      setPublished(await publishAthleteProfile(token, toPayload(draft)));
      onPublished?.();
    } catch (cause) {
      setFailure(cause instanceof Error ? cause.message : 'Could not publish the profile. Try again.');
    } finally {
      setBusy(false);
    }
  }

  function startAnotherAthlete() {
    setPublished(null);
    setDraft(emptyDraft);
    go(0);
  }

  const props = { d: draft, errors, update };
  return (
    <WizardModalFrame
      title={isAthlete ? 'Your athlete profile' : 'Add an athlete'}
      subtitle="Create a sports profile that is published as soon as you finish. You can edit it later."
      step={step}
      steps={STEPS}
      onClose={onClose}
      onJump={busy || published ? undefined : go}
    >
      {isAthlete && ownProfile && !published ? (
        <div>
          <CheckCircle2 className="mb-4 size-10 text-pitch" aria-hidden="true" />
          <h1 ref={heading} tabIndex={-1} className="text-2xl font-extrabold sm:text-3xl">You already have your profile</h1>
          <p className="mt-2 text-sm text-mute">An athlete account manages one profile: your own.</p>
          <div className="mt-7 flex flex-wrap gap-3">
            <Link href={`/athletes/${ownProfile.slug}`} className={buttonClass('primary')}>View your portfolio</Link>
            <button type="button" onClick={onClose} className={buttonClass('outline')}>Close</button>
          </div>
        </div>
      ) : published ? (
        <div>
          <CheckCircle2 className="mb-4 size-10 text-pitch" aria-hidden="true" />
          <h1 ref={heading} tabIndex={-1} className="text-2xl font-extrabold sm:text-3xl">
            Profile published
          </h1>
          <p className="mt-2 break-words text-base font-semibold text-ink">
            {published.firstName} {published.lastName}
          </p>
          <p className="mt-1 text-sm text-mute">
            Approved scouts, coaches and clubs can now find this portfolio. They see the athlete’s age and district,
            never the date of birth or home village, and must ask you before making contact. You can update the athlete’s
            positions, height, weight, and years playing from the profile editor.
          </p>
          <div className="mt-7 flex flex-wrap gap-3">
            <Link href={`/athletes/${published.slug}`} className={buttonClass('primary')}>
              View portfolio
            </Link>
            {!isAthlete && (
              <button type="button" className={buttonClass('outline')} onClick={startAnotherAthlete}>
                Add another athlete
              </button>
            )}
            <button type="button" onClick={onClose} className={buttonClass('ghost')}>
              Back to dashboard
            </button>
          </div>
        </div>
      ) : (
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
            <div ref={summary} tabIndex={-1} className="mb-5 rounded-lg bg-red-50 p-3 text-sm text-danger">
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
          {stepKey === 'sports' && <StepSports {...props} />}
          {stepKey === 'details' && <StepSportDetails {...props} />}
          {stepKey === 'consent' && <StepVerify {...props} isAthlete={isAthlete} />}
          {stepKey === 'review' && (
            <StepReview
              d={draft}
              steps={FAMILY_STEP_KEYS}
              go={(index) => {
                if (!busy) go(index);
              }}
            />
          )}
          {failure && (
            <p role="alert" className="mt-5 rounded-lg bg-red-50 p-3 text-sm text-danger">
              {failure}
            </p>
          )}
          <div className="mt-8 flex flex-wrap justify-end gap-3 border-t border-line pt-5">
            {step > 0 && (
              <button
                type="button"
                disabled={busy}
                onClick={() => go(step - 1)}
                className={buttonClass('outline')}
              >
                <ArrowLeft size={16} aria-hidden="true" />
                Back
              </button>
            )}
            <button type="submit" disabled={busy} className={buttonClass('primary', 'lg')}>
              {busy ? 'Publishing…' : step === LAST_STEP ? 'Publish profile' : 'Continue'}
              {!busy && step < LAST_STEP && <ArrowRight size={16} aria-hidden="true" />}
            </button>
          </div>
        </form>
      )}
    </WizardModalFrame>
  );
}
