'use client';

import { BadgeCheck, FileUp } from 'lucide-react';
import { ageFromDob, fid, type StepProps } from '@/lib/wizard';
import { Field, ariaErr } from './Field';

const DOCS = ['National ID', 'Birth certificate', 'School ID', 'Passport'];

export function StepVerify({ d, errors, update }: StepProps) {
  const age = ageFromDob(d.dob);
  const minor = age !== null && age < 18;

  return (
    <div className="space-y-6">
      {minor && (
        <section className="panel space-y-4 p-4" aria-labelledby="guardian-h">
          <h2 id="guardian-h" className="text-lg font-bold">Parent or guardian</h2>
          <p className="text-sm text-mute">The guardian owns this profile, approves every contact request and can read all messages.</p>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field id={fid('guardianName')} label="Guardian's full name" error={errors.guardianName}>
              <input id={fid('guardianName')} className="field" autoComplete="name" value={d.guardianName} onChange={(e) => update({ guardianName: e.target.value })} {...ariaErr(fid('guardianName'), errors.guardianName)} />
            </Field>
            <Field id={fid('guardianPhone')} label="Guardian's mobile number" error={errors.guardianPhone} hint="We send a code to this number to confirm.">
              <input id={fid('guardianPhone')} className="field" type="tel" inputMode="tel" autoComplete="tel" placeholder="0788 123 456" value={d.guardianPhone} onChange={(e) => update({ guardianPhone: e.target.value })} {...ariaErr(fid('guardianPhone'), errors.guardianPhone)} />
            </Field>
          </div>
        </section>
      )}

      <section className="panel space-y-4 p-4" aria-labelledby="verify-h">
        <div>
          <h2 id="verify-h" className="flex items-center gap-2 text-lg font-bold"><BadgeCheck className="h-5 w-5 text-[#8a6500]" aria-hidden="true" />Get the ID verified badge</h2>
          <p className="mt-1 text-sm text-mute">
            Upload a document that shows the date of birth. An admin checks it, usually within two days, then the badge appears. Scouts trust verified ages. You can skip this now and do it later.
          </p>
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field id={fid('docType')} label="Document type">
            <select id={fid('docType')} className="field" value={d.docType} onChange={(e) => update({ docType: e.target.value })}>
              <option value="">Skip for now</option>
              {DOCS.map((x) => <option key={x}>{x}</option>)}
            </select>
          </Field>
          <div>
            <p className="label">Photo or scan</p>
            <input id={fid('doc')} type="file" accept="image/*,application/pdf" className="sr-only" disabled={!d.docType} onChange={(e) => update({ docName: e.target.files?.[0]?.name ?? '' })} />
            <label htmlFor={fid('doc')} className={`inline-flex min-h-[44px] items-center gap-2 rounded-lg border border-line px-4 text-sm font-semibold ${d.docType ? 'cursor-pointer bg-white hover:bg-pitch-soft' : 'bg-chalk text-mute'}`}>
              <FileUp className="h-4 w-4" aria-hidden="true" />
              {d.docName ? 'Change file' : 'Choose file'}
            </label>
            {d.docName && <p className="mt-1 text-xs text-mute">{d.docName}</p>}
          </div>
        </div>
        <p className="text-xs text-mute">The document is only seen by Vanguard verifiers and is deleted after the check. Only the result is kept.</p>
      </section>

      <section className="panel space-y-3 p-4" aria-labelledby="privacy-h">
        <h2 id="privacy-h" className="text-lg font-bold">Privacy</h2>
        <label className="flex min-h-[44px] items-start gap-3 text-sm">
          <input type="checkbox" className="mt-0.5 h-5 w-5 accent-[#1D6B45]" checked={d.discoverable} onChange={(e) => update({ discoverable: e.target.checked })} />
          <span><span className="font-semibold">Let verified scouts and coaches find this profile.</span><br /><span className="text-mute">Turn off to keep it visible only to people with the link.</span></span>
        </label>
        <label className="flex min-h-[44px] items-start gap-3 text-sm">
          <input type="checkbox" className="mt-0.5 h-5 w-5 accent-[#1D6B45]" checked={d.showSchool} onChange={(e) => update({ showSchool: e.target.checked })} />
          <span><span className="font-semibold">Show the school name on the profile.</span><br /><span className="text-mute">Off by default. Contact details and the exact date of birth are never shown.</span></span>
        </label>
      </section>

      <div>
        <label className="flex items-start gap-3 text-sm">
          <input id={fid('consent')} type="checkbox" className="mt-0.5 h-5 w-5 shrink-0 accent-[#1D6B45]" checked={d.consent} onChange={(e) => update({ consent: e.target.checked })} {...ariaErr(fid('consent'), errors.consent)} />
          <span>
            {minor
              ? 'I am the parent or legal guardian of this athlete. I agree to create this profile and to approve who may contact them.'
              : 'I confirm the details are true and I agree to create this profile.'}
          </span>
        </label>
        {errors.consent && <p id={`${fid('consent')}-err`} role="alert" className="mt-1 text-sm font-medium text-danger">{errors.consent}</p>}
      </div>
    </div>
  );
}
