'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { ArrowLeft, ArrowRight, CheckCircle2, RotateCcw } from 'lucide-react';
import {
  LAST_STEP, STEPS, emptyDraft, fid, toPayload, validateStep,
  type Draft, type Errors,
} from '@/lib/wizard';
import { buttonClass } from '@/lib/ui';
import { Stepper } from './Stepper';
import { StepBasics } from './StepBasics';
import { StepSports } from './StepSports';
import { StepSportDetails } from './StepSportDetails';
import { StepMedia } from './StepMedia';
import { StepVerify } from './StepVerify';
import { StepReview } from './StepReview';

const KEY = 'vanguard:profile-draft:v1';

/** Clip errors are keyed clip.N but the input id is clip-title-N. */
const targetId = (key: string) => (key.startsWith('clip.') ? fid(`clip-title-${key.split('.')[1]}`) : fid(key));

export function ProfileWizard() {
  const [step, setStep] = useState(0);
  const [d, setD] = useState<Draft>(emptyDraft);
  const [errors, setErrors] = useState<Errors>({});
  const [loaded, setLoaded] = useState(false);
  const [restored, setRestored] = useState(false);
  const [submitted, setSubmitted] = useState<ReturnType<typeof toPayload> | null>(null);
  const headingRef = useRef<HTMLHeadingElement>(null);
  const summaryRef = useRef<HTMLDivElement>(null);
  const mounted = useRef(false);

  // Restore a saved draft (text fields only; files cannot be stored)
  useEffect(() => {
    try {
      const raw = localStorage.getItem(KEY);
      if (raw) {
        const saved = JSON.parse(raw) as { step?: number; draft?: Partial<Draft> };
        setD({ ...emptyDraft, ...saved.draft, clips: [], docName: '', photoName: '', photoPreview: '' });
        setStep(Math.min(Math.max(saved.step ?? 0, 0), LAST_STEP));
        setRestored(true);
      }
    } catch { /* storage unavailable or corrupted: start fresh */ }
    setLoaded(true);
  }, []);

  // Auto-save so a dropped connection or closed tab never loses the work
  useEffect(() => {
    if (!loaded || submitted) return;
    const t = setTimeout(() => {
      try {
        const { clips, docName, photoName, photoPreview, ...rest } = d;
        localStorage.setItem(KEY, JSON.stringify({ step, draft: rest }));
      } catch { /* ignore */ }
    }, 400);
    return () => clearTimeout(t);
  }, [d, step, loaded, submitted]);

  // Once errors are showing, re-check live so fixed ones disappear
  const hasErrors = Object.keys(errors).length > 0;
  useEffect(() => {
    if (hasErrors) setErrors(validateStep(step, d));
  }, [d, step, hasErrors]);

  // Move focus to the step heading when the step changes
  useEffect(() => {
    if (!mounted.current) { mounted.current = true; return; }
    window.scrollTo({ top: 0 });
    headingRef.current?.focus();
  }, [step, submitted]);

  const update = useCallback((patch: Partial<Draft>) => setD((p) => ({ ...p, ...patch })), []);

  function showErrors(errs: Errors) {
    setErrors(errs);
    setTimeout(() => summaryRef.current?.focus(), 0);
  }

  function next() {
    const errs = validateStep(step, d);
    if (Object.keys(errs).length) return showErrors(errs);
    setErrors({});
    setStep((s) => Math.min(s + 1, LAST_STEP));
  }

  function submit() {
    for (let i = 0; i < LAST_STEP; i++) {
      const errs = validateStep(i, d);
      if (Object.keys(errs).length) {
        setStep(i);
        return showErrors(errs);
      }
    }
    const payload = toPayload(d);
    // Real flow: await fetch('/api/v1/athletes', { method: 'POST', body: JSON.stringify(payload) }),
    // then upload d.clips and the ID document using signed URLs.
    try { localStorage.removeItem(KEY); } catch { /* ignore */ }
    setSubmitted(payload);
  }

  function reset() {
    try { localStorage.removeItem(KEY); } catch { /* ignore */ }
    setD(emptyDraft);
    setErrors({});
    setStep(0);
    setRestored(false);
    setSubmitted(null);
  }

  function jumpToField(e: React.MouseEvent, key: string) {
    e.preventDefault();
    const el = document.getElementById(targetId(key));
    el?.scrollIntoView({ block: 'center' });
    el?.focus();
  }

  if (submitted) {
    return (
      <div className="mx-auto max-w-2xl space-y-5">
        <div className="panel p-6 text-center">
          <CheckCircle2 className="mx-auto h-12 w-12 text-pitch" aria-hidden="true" />
          <h1 ref={headingRef} tabIndex={-1} className="mt-3 text-3xl font-extrabold outline-none">Profile submitted</h1>
          <p className="mx-auto mt-2 max-w-md text-sm text-mute">
            {d.docType
              ? 'An admin will check the document, usually within two days. The profile is live without the verified badge until then.'
              : 'The profile is live. Add an ID document any time from your dashboard to earn the verified badge.'}
          </p>
          <div className="mt-5 flex flex-wrap justify-center gap-3">
            <Link href="/events" className={buttonClass('primary', 'md')}>Find events to register for</Link>
            <Link href="/athletes/aline-uwase" className={buttonClass('outline', 'md')}>See a sample portfolio</Link>
            <button type="button" onClick={reset} className={buttonClass('ghost', 'md')}>Create another profile</button>
          </div>
        </div>
        <details className="panel p-4 text-sm">
          <summary className="cursor-pointer font-semibold">Developer view: data sent to POST /api/v1/athletes</summary>
          <p className="mt-2 text-mute">Demo mode: nothing was actually sent anywhere yet.</p>
          <pre className="mt-2 max-h-96 overflow-auto rounded-lg bg-ink p-3 text-xs text-white">{JSON.stringify(submitted, null, 2)}</pre>
        </details>
      </div>
    );
  }

  const errorEntries = Object.entries(errors);

  return (
    <div className="mx-auto max-w-3xl">
      <h1 className="text-3xl font-extrabold">Create an athlete profile</h1>
      <p className="mb-5 mt-1 text-sm text-mute">Takes about five minutes. Progress is saved on this phone as you go.</p>

      <Stepper step={step} onJump={(i) => { setErrors({}); setStep(i); }} />

      {restored && (
        <div className="mt-4 flex flex-wrap items-center justify-between gap-2 rounded-lg bg-sun-soft p-3 text-sm" role="status">
          <span>We restored your saved draft. Videos and documents need to be added again.</span>
          <button type="button" onClick={reset} className="inline-flex min-h-[36px] items-center gap-1 font-semibold text-lake hover:underline"><RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />Start over</button>
        </div>
      )}

      <form className="mt-6" noValidate onSubmit={(e) => { e.preventDefault(); step === LAST_STEP ? submit() : next(); }}>
        <h2 ref={headingRef} tabIndex={-1} className="mb-4 text-2xl font-bold outline-none">{STEPS[step]}</h2>

        {errorEntries.length > 0 && (
          <div ref={summaryRef} tabIndex={-1} role="alert" className="mb-5 rounded-lg border border-danger/40 bg-red-50 p-3 text-sm outline-none">
            <p className="font-semibold text-danger">Fix {errorEntries.length === 1 ? 'this' : `these ${errorEntries.length} things`} to continue:</p>
            <ul className="mt-1 list-disc space-y-0.5 pl-5">
              {errorEntries.map(([key, msg]) => (
                <li key={key}><a href={`#${targetId(key)}`} onClick={(e) => jumpToField(e, key)} className="underline">{msg}</a></li>
              ))}
            </ul>
          </div>
        )}

        {step === 0 && <StepBasics d={d} errors={errors} update={update} />}
        {step === 1 && <StepSports d={d} errors={errors} update={update} />}
        {step === 2 && <StepSportDetails d={d} errors={errors} update={update} />}
        {step === 3 && <StepMedia d={d} errors={errors} update={update} />}
        {step === 4 && <StepVerify d={d} errors={errors} update={update} />}
        {step === 5 && <StepReview d={d} go={(i) => { setErrors({}); setStep(i); }} />}

        <div className="sticky bottom-14 z-20 -mx-4 mt-8 flex items-center justify-between gap-3 border-t border-line bg-white/95 px-4 py-3 backdrop-blur md:bottom-0 md:mx-0 md:rounded-b-xl">
          {step > 0 ? (
            <button type="button" onClick={() => { setErrors({}); setStep((s) => s - 1); }} className={buttonClass('outline', 'md')}>
              <ArrowLeft className="h-4 w-4" aria-hidden="true" />Back
            </button>
          ) : <span />}
          <button type="submit" className={buttonClass('primary', 'lg')}>
            {step === LAST_STEP ? 'Submit profile' : 'Continue'}
            {step !== LAST_STEP && <ArrowRight className="h-4 w-4" aria-hidden="true" />}
          </button>
        </div>
      </form>
    </div>
  );
}
