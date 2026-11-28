'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { ArrowLeft, ArrowRight, CheckCircle2 } from 'lucide-react';
import { WizardModalFrame } from './WizardModalFrame';
import { getAthleteDraft, saveAthleteDraft } from '@/lib/auth';
import { getMyAthleteProfiles, publishAthleteProfile } from '@/lib/api';
import { apiRole, PROFILE_OWNER_ROLES, useSession } from '@/lib/session';
import type { AthleteProfile } from '@/lib/types';
import { SPORT_CONFIG } from '@/lib/sports';
import {
  FAMILY_STEP_KEYS,
  LAST_STEP,
  STEPS,
  emptyDraft,
  fid,
  fromPayload,
  toPayload,
  validateStep,
  type Draft,
  type Errors,
} from '@/lib/wizard';
import { buttonClass } from '@/lib/ui';
import { StepBasics } from './StepBasics';
import { StepSports } from './StepSports';
import { StepVerify } from './StepVerify';
import { StepReview } from './StepReview';

/**
 * "Add an athlete" as a modal on the dashboard. `onPublished` lets the dashboard refresh once a profile goes live.
 */
export function AddAthleteModal({ onClose, onPublished }: { onClose: () => void; onPublished?: () => void }) {
  const { apiUser, accessToken } = useSession();
  const role = apiRole(apiUser);
  if (!apiUser || !accessToken) return null;

  return (
    <AthleteForm
      key={apiUser.id}
      token={accessToken}
      canPublish={role !== null && PROFILE_OWNER_ROLES.includes(role)}
      isAthlete={role === 'ATHLETE'}
      onClose={onClose}
      onPublished={onPublished}
    />
  );
}

/**
 * The family and adult-athlete profile form. It asks only for the basics: positions, sport details and milestones are
 * entered by the athlete's club registrar so scouts can rely on them.
 */
function AthleteForm({ token, canPublish, isAthlete, onClose, onPublished }: { token: string; canPublish: boolean; isAthlete: boolean; onClose: () => void; onPublished?: () => void }) {
  const [step, setStep] = useState(0);
  const [ownProfile, setOwnProfile] = useState<AthleteProfile | null>(null);
  const stepKey = FAMILY_STEP_KEYS[step];
  const validateOptions = { isAthlete };
  const [draft, setDraft] = useState<Draft>(emptyDraft);
  const [errors, setErrors] = useState<Errors>({});
  const [loadState, setLoadState] = useState<'loading' | 'ready' | 'failed'>('loading');
  const [retry, setRetry] = useState(0);
  const [saved, setSaved] = useState(false);
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState('');
  const [published, setPublished] = useState<AthleteProfile | null>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const summary = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let active = true;
    getAthleteDraft(token)
      .then(({ data }) => {
        if (!active) return;
        if (data) {
          setDraft(fromPayload(data));
          setStep(LAST_STEP);
          setSaved(true);
        }
        setLoadState('ready');
      })
      .catch(() => {
        if (active) setLoadState('failed');
      });
    return () => {
      active = false;
    };
  }, [token, retry]);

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
    if (loadState === 'ready') heading.current?.focus();
  }, [step, saved, published, loadState]);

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
      const { data } = await saveAthleteDraft(token, toPayload(draft));
      setDraft(fromPayload(data));
      setSaved(true);
    } catch (cause) {
      setFailure(cause instanceof Error ? cause.message : 'Could not save the draft. Try again.');
    } finally {
      setBusy(false);
    }
  }

  async function publish() {
    if (busy) return;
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
    setSaved(false);
    setDraft(emptyDraft);
    go(0);
  }

  const props = { d: draft, errors, update };
  const locationText = [draft.village, draft.cell, draft.sector, draft.district, draft.province]
    .filter(Boolean)
    .join(', ');

  return (
    <WizardModalFrame
      title={isAthlete ? 'Your athlete profile' : 'Add an athlete'}
      subtitle="A private portfolio for tryouts and scouts. Your club’s registrar adds positions, statistics and milestones."
      step={step}
      steps={STEPS}
      onClose={onClose}
      onJump={busy || saved || published || loadState !== 'ready' ? undefined : go}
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
      ) : loadState === 'loading' ? (
        <p role="status">Loading your draft…</p>
      ) : loadState === 'failed' ? (
        <>
          <h1 className="text-2xl font-extrabold">Could not load your draft</h1>
          <button
            type="button"
            onClick={() => {
              setLoadState('loading');
              setRetry((count) => count + 1);
            }}
            className={buttonClass('primary', 'md', 'mt-5')}
          >
            Try again
          </button>
        </>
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
            never the date of birth or home village, and must ask you before making contact. Your club’s registrar can
            add positions, statistics and milestones.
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
      ) : saved ? (
        <div>
          <CheckCircle2 className="mb-4 size-10 text-pitch" aria-hidden="true" />
          <h1 ref={heading} tabIndex={-1} className="text-2xl font-extrabold sm:text-3xl">
            Draft saved
          </h1>
          <p className="mt-2 break-words text-base font-semibold text-ink">
            {draft.firstName} {draft.lastName} · Private draft
          </p>
          <p className="mt-1 text-sm text-mute">
            {[
              locationText,
              draft.sports.map((s) => SPORT_CONFIG[s].label).join(', '),
            ]
              .filter(Boolean)
              .join(' · ')}
          </p>
          <p className="mt-4 text-sm text-mute">
            {canPublish
              ? 'Publish when you are ready. Scouts, coaches and clubs will be able to find the portfolio, and they must ask you before making contact.'
              : 'Only parent, guardian and athlete accounts can publish athlete profiles.'}
          </p>
          {failure && (
            <p role="alert" className="mt-4 rounded-lg bg-red-50 p-3 text-sm text-danger">
              {failure}
            </p>
          )}
          <div className="mt-7 flex flex-wrap gap-3">
            {canPublish && (
              <button type="button" disabled={busy} className={buttonClass('primary')} onClick={() => void publish()}>
                {busy ? 'Publishing…' : 'Publish profile'}
              </button>
            )}
            <button
              type="button"
              disabled={busy}
              className={buttonClass(canPublish ? 'outline' : 'primary')}
              onClick={() => {
                setSaved(false);
                go(0);
              }}
            >
              Edit draft
            </button>
            <button type="button" onClick={onClose} className={buttonClass('outline')}>
              Close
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
              {busy ? 'Saving…' : step === LAST_STEP ? 'Save private draft' : 'Continue'}
              {!busy && step < LAST_STEP && <ArrowRight size={16} aria-hidden="true" />}
            </button>
          </div>
        </form>
      )}
    </WizardModalFrame>
  );
}
