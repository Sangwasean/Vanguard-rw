'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { ArrowLeft, ArrowRight, CheckCircle2 } from 'lucide-react';
import { SetupFrame } from '@/components/layout/SetupFrame';
import { getAthleteDraft, saveAthleteDraft } from '@/lib/auth';
import { publishAthleteProfile } from '@/lib/api';
import { apiRole, useSession } from '@/lib/session';
import type { AthleteProfile } from '@/lib/types';
import { SPORT_CONFIG } from '@/lib/sports';
import {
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
import { StepSportDetails } from './StepSportDetails';
import { StepMedia } from './StepMedia';
import { StepVerify } from './StepVerify';
import { StepReview } from './StepReview';

export function ProfileWizard() {
  const { apiUser, ready, accessToken } = useSession();

  return ready && apiUser && accessToken ? (
    <AthleteForm key={apiUser.id} token={accessToken} canPublish={apiRole(apiUser) === 'GUARDIAN'} />
  ) : (
    <SetupFrame
      title="Athlete profile"
      subtitle="Build a private portfolio for tryouts and scouts."
      step={0}
      steps={STEPS}
      exitHref="/"
    >
      {ready ? (
        <>
          <h1 className="text-3xl font-extrabold">Sign in to create a profile</h1>
          <p className="mt-2 text-sm text-mute">
            Your athlete draft stays private to your account.
          </p>
          <div className="mt-5 flex flex-wrap gap-3">
            <Link href="/login" className={buttonClass('primary', 'md')}>
              Sign in
            </Link>
            <Link href="/register" className={buttonClass('outline', 'md')}>
              Create account
            </Link>
          </div>
        </>
      ) : (
        <p role="status">Loading your account…</p>
      )}
    </SetupFrame>
  );
}

function AthleteForm({ token, canPublish }: { token: string; canPublish: boolean }) {
  const [step, setStep] = useState(0);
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
    if (loadState === 'ready') heading.current?.focus();
  }, [step, saved, published, loadState]);

  function update(patch: Partial<Draft>) {
    const next = { ...draft, ...patch };
    setDraft(next);
    if (Object.keys(errors).length) setErrors(validateStep(step, next));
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
      const problems = validateStep(step, draft);
      if (Object.keys(problems).length) return showErrors(step, problems);
      go(step + 1);
      return;
    }
    for (let index = 0; index < LAST_STEP; index++) {
      const problems = validateStep(index, draft);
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
    <SetupFrame
      title="Athlete profile"
      subtitle="Build a private portfolio for tryouts and scouts."
      step={step}
      steps={STEPS}
      onJump={busy || saved || published || loadState !== 'ready' ? undefined : go}
    >
      {loadState === 'loading' ? (
        <p role="status">Loading your draft…</p>
      ) : loadState === 'failed' ? (
        <>
          <h1 className="text-3xl font-extrabold">Could not load your draft</h1>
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
          <h1 ref={heading} tabIndex={-1} className="text-3xl font-extrabold sm:text-4xl">
            Profile published
          </h1>
          <p className="mt-2 break-words text-base font-semibold text-ink">
            {published.firstName} {published.lastName}
          </p>
          <p className="mt-1 text-sm text-mute">
            Scouts, coaches and clubs on Vanguard can now find this portfolio. They see the athlete’s age and
            district, never the date of birth or home village, and must ask you before making contact.
          </p>
          <div className="mt-7 flex flex-wrap gap-3">
            <Link href={`/athletes/${published.slug}`} className={buttonClass('primary')}>
              View portfolio
            </Link>
            <button type="button" className={buttonClass('outline')} onClick={startAnotherAthlete}>
              Add another athlete
            </button>
            <Link href="/dashboard" className={buttonClass('ghost')}>
              Back to dashboard
            </Link>
          </div>
        </div>
      ) : saved ? (
        <div>
          <CheckCircle2 className="mb-4 size-10 text-pitch" aria-hidden="true" />
          <h1 ref={heading} tabIndex={-1} className="text-3xl font-extrabold sm:text-4xl">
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
            <Link href="/dashboard" className={buttonClass('outline')}>
              Back to dashboard
            </Link>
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
          <h1 ref={heading} tabIndex={-1} className="mb-6 text-3xl font-extrabold sm:text-4xl">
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
          {step === 0 && <StepBasics {...props} />}
          {step === 1 && <StepSports {...props} />}
          {step === 2 && <StepSportDetails {...props} />}
          {step === 3 && <StepMedia {...props} />}
          {step === 4 && <StepVerify {...props} />}
          {step === LAST_STEP && (
            <StepReview
              d={draft}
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
    </SetupFrame>
  );
}
