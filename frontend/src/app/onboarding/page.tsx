'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useRef, useState, type FormEvent } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Building2,
  Landmark,
  ClipboardList,
  Search,
  UserRound,
  UsersRound,
} from 'lucide-react';
import { SetupFrame } from '@/components/layout/SetupFrame';
import { StepBasics } from '@/components/wizard/StepBasics';
import { StepReview } from '@/components/wizard/StepReview';
import { StepSports } from '@/components/wizard/StepSports';
import { StepSportDetails } from '@/components/wizard/StepSportDetails';
import { StepVerify } from '@/components/wizard/StepVerify';
import {
  completeAthleteOnboarding,
  completeOnboarding,
  type OnboardingGoal,
} from '@/lib/auth';
import { useSession } from '@/lib/session';
import { buttonClass } from '@/lib/ui';
import {
  LAST_STEP,
  ONBOARDING_ATHLETE_STEPS,
  ONBOARDING_QUICK_STEPS,
  emptyDraft,
  fid,
  toPayload,
  validateStep,
  FAMILY_STEP_KEYS,
  type Draft,
  type Errors,
} from '@/lib/wizard';

const GOALS = [
  {
    key: 'my_profile',
    label: 'Create athlete profile',
    description: 'For athletes aged 18 or over. Add your sports, positions, height, weight and years playing.',
    icon: UserRound,
    next: '/dashboard',
  },
  {
    key: 'manage_athlete',
    label: 'Create athlete profile for my child',
    description: 'Set up a profile for an athlete you are the parent or legal guardian of.',
    icon: UsersRound,
    next: '/dashboard',
  },
  {
    key: 'discover',
    label: 'Create scout profile',
    description: 'Apply to become a verified scout and search athlete profiles after approval.',
    icon: Search,
    next: '/scout/apply',
  },
  {
    key: 'coach',
    label: 'Create coach profile',
    description: 'List your sports, coaching roles, experience, qualifications and club affiliations.',
    icon: ClipboardList,
    next: '/coach/profile',
  },
  {
    key: 'create_club_academy',
    label: 'Create club / academy profile',
    description: 'Register a club or academy, list its sports and location, and add its licence or federation affiliation.',
    icon: Building2,
    next: '/orgs/create-club',
  },
  {
    key: 'create_organization',
    label: 'Create organisation profile',
    description: 'For a larger sports body such as a federation or national association.',
    icon: Landmark,
    next: '/orgs/create-federation',
  },
  {
    key: 'registrar',
    label: 'Create registrar profile',
    description: 'Create a registrar account. An organisation administrator must appoint you before you can manage its athletes.',
    icon: ClipboardList,
    next: '/registrar',
  },
] as const;

function isAthleteGoal(goal: OnboardingGoal | ''): boolean {
  return goal === 'my_profile' || goal === 'manage_athlete';
}

export default function OnboardingPage() {
  const { ready, apiUser, accessToken, updateApiUser, user } = useSession();
  const router = useRouter();
  const heading = useRef<HTMLHeadingElement>(null);
  const summary = useRef<HTMLDivElement>(null);

  const [step, setStep] = useState(0);
  const [chosenGoal, setGoal] = useState<OnboardingGoal | ''>('');
  /** Ignore retired onboarding goals so accounts mid-setup can choose a current path. */
  const savedGoal = apiUser?.onboarding_goal;
  const goal: OnboardingGoal | '' = chosenGoal || (GOALS.some((option) => option.key === savedGoal) ? savedGoal as OnboardingGoal : '');
  const [draft, setDraft] = useState<Draft>(emptyDraft);
  const [errors, setErrors] = useState<Errors>({});
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [completedHere, setCompletedHere] = useState(false);

  const selected = GOALS.find((option) => option.key === goal);
  const athleteMode = isAthleteGoal(goal);
  const steps = athleteMode ? ONBOARDING_ATHLETE_STEPS : ONBOARDING_QUICK_STEPS;
  const lastStep = steps.length - 1;
  const athleteStep = step - 1;
  const athleteStepKey = FAMILY_STEP_KEYS[athleteStep];
  const validateOptions = { isAthlete: goal === 'my_profile' };

  useEffect(() => {
    if (ready && apiUser?.is_onboarded && !completedHere) {
      router.replace('/dashboard');
    }
  }, [ready, apiUser?.is_onboarded, completedHere, router]);

  useEffect(() => {
    heading.current?.focus();
  }, [step]);

  function updateDraft(patch: Partial<Draft>) {
    const next = { ...draft, ...patch };
    setDraft(next);
    if (Object.keys(errors).length && athleteStepKey) {
      setErrors(validateStep(athleteStepKey, next, validateOptions));
    }
  }

  function go(index: number) {
    setErrors({});
    setError('');
    setStep(index);
  }

  function showErrors(index: number, problems: Errors) {
    setStep(index);
    setErrors(problems);
    requestAnimationFrame(() => summary.current?.focus());
  }

  function selectGoal(nextGoal: OnboardingGoal) {
    setGoal(nextGoal);
    setError('');
    if (nextGoal === 'my_profile' && apiUser) {
      setDraft((current) => ({
        ...current,
        firstName: current.firstName || apiUser.first_name || '',
        lastName: current.lastName || apiUser.last_name || '',
        gender:
          current.gender ||
          (apiUser.gender === 'man'
            ? 'MALE'
            : apiUser.gender === 'woman'
              ? 'FEMALE'
              : ''),
      }));
    }
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy || !accessToken || !selected) return;
    setError('');

    if (step === 0) {
      go(1);
      return;
    }

    if (!athleteMode) {
      setBusy(true);
      try {
        const updatedUser = await completeOnboarding(accessToken, selected.key);
        setCompletedHere(true);
        updateApiUser(updatedUser);
        router.replace(selected.next);
      } catch (cause) {
        setError(cause instanceof Error ? cause.message : 'Could not finish setup. Try again.');
        setBusy(false);
      }
      return;
    }

    if (step < lastStep) {
      const problems = validateStep(athleteStepKey, draft, validateOptions);
      if (Object.keys(problems).length) return showErrors(step, problems);
      go(step + 1);
      return;
    }

    for (let idx = 0; idx < LAST_STEP; idx++) {
      const problems = validateStep(FAMILY_STEP_KEYS[idx], draft, validateOptions);
      if (Object.keys(problems).length) return showErrors(idx + 1, problems);
    }

    setBusy(true);
    try {
      const updatedUser = await completeAthleteOnboarding(accessToken, selected.key as 'my_profile' | 'manage_athlete', toPayload(draft));
      setCompletedHere(true);
      updateApiUser(updatedUser);
      router.replace('/dashboard');
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not complete onboarding. Try again.');
      setBusy(false);
    }
  }

  const stepProps = { d: draft, errors, update: updateDraft };

  return (
    <SetupFrame
      title="Set up your account"
      subtitle={
        athleteMode
          ? 'Goal selection and athlete profile creation in one flow.'
          : 'Personalize Vanguard for how you participate.'
      }
      steps={steps}
      step={step}
      exitHref="/"
      onJump={busy ? undefined : go}
    >
      {!ready ? (
        <p role="status">Loading your account…</p>
      ) : !apiUser || !accessToken ? (
        <>
          <h1 className="text-3xl font-extrabold">Sign in to continue</h1>
          <p className="mt-2 text-sm text-mute">
            Sign in with your verified Vanguard account to complete onboarding.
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
      ) : apiUser.is_onboarded ? (
        <p role="status">Redirecting to your dashboard…</p>
      ) : (
        <form onSubmit={(event) => void submit(event)} noValidate>
          <h1 ref={heading} tabIndex={-1} className="text-3xl font-extrabold sm:text-4xl">
            {steps[step]}
          </h1>
          {step === 0 && (
            <p className="mt-2 text-sm text-mute">
              Choose your starting path. Picking an athlete path takes you straight through the profile builder.
            </p>
          )}

          {!!Object.keys(errors).length && (
            <div ref={summary} tabIndex={-1} className="mt-5 rounded-lg bg-red-50 p-3 text-sm text-danger">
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

          {step === 0 && (
            <fieldset className="mt-6 grid gap-3">
              <legend className="sr-only">Choose how you’ll use Vanguard</legend>
              {GOALS.map(({ key, label, description, icon: Icon }) => (
                <label
                  key={key}
                  className="flex min-h-[4.5rem] cursor-pointer items-center gap-4 rounded-xl border border-line px-4 py-3.5 transition-colors hover:bg-chalk has-[:checked]:border-pitch has-[:checked]:bg-pitch-soft/60"
                >
                  <div className="grid size-10 shrink-0 place-items-center rounded-lg bg-pitch-soft text-pitch-dark">
                    <Icon size={20} aria-hidden="true" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <span className="block text-sm font-bold text-ink">{label}</span>
                    <span className="mt-0.5 block text-xs text-mute">{description}</span>
                  </div>
                  <input
                    type="radio"
                    name="goal"
                    value={key}
                    checked={goal === key}
                    onChange={() => selectGoal(key)}
                    required
                    className="size-4 shrink-0 accent-pitch"
                  />
                </label>
              ))}
            </fieldset>
          )}

          {!athleteMode && step === 1 && (
            <dl className="mt-6 divide-y divide-line rounded-xl border border-line px-4">
              {[
                ['Name', user?.name ?? ''],
                ['Email', apiUser.email],
                ['Mobile', apiUser.phone],
                ['Your starting path', selected?.label],
              ]
                .filter(([, value]) => value)
                .map(([label, value]) => (
                  <div key={label} className="grid gap-1 py-3.5 text-sm sm:grid-cols-[9rem_minmax(0,1fr)]">
                    <dt className="text-mute">{label}</dt>
                    <dd className="break-words font-semibold text-ink">{value}</dd>
                  </div>
                ))}
            </dl>
          )}

          {athleteMode && step > 0 && (
            <div className="mt-6">
              {athleteStepKey === 'basics' && <StepBasics {...stepProps} />}
              {athleteStepKey === 'sports' && <StepSports {...stepProps} />}
              {athleteStepKey === 'details' && <StepSportDetails {...stepProps} />}
              {athleteStepKey === 'consent' && <StepVerify {...stepProps} isAthlete={goal === 'my_profile'} />}
              {athleteStepKey === 'review' && (
                <StepReview
                  d={draft}
                  steps={FAMILY_STEP_KEYS}
                  stepOffset={1}
                  go={(index) => {
                    if (!busy) go(index);
                  }}
                />
              )}
            </div>
          )}

          {error && (
            <p role="alert" className="mt-5 rounded-lg bg-red-50 p-3 text-sm text-danger">
              {error}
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
            <button type="submit" disabled={busy || !goal} className={buttonClass('primary', 'lg')}>
              {busy
                ? 'Saving…'
                : step === lastStep
                  ? athleteMode
                    ? 'Finish & save profile'
                    : 'Finish setup'
                  : 'Continue'}
              {!busy && step < lastStep && <ArrowRight size={16} aria-hidden="true" />}
            </button>
          </div>
        </form>
      )}
    </SetupFrame>
  );
}
