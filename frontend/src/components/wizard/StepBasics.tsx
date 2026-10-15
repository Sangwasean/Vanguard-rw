'use client';

import { ImagePlus } from 'lucide-react';
import { ageFromDob, fid, type StepProps } from '@/lib/wizard';
import { LocationPicker } from '@/components/geo/LocationPicker';
import { Field, ariaErr } from './Field';

export function StepBasics({ d, errors, update }: StepProps) {
  const age = ageFromDob(d.dob);
  const today = new Date();
  const max = today.toISOString().slice(0, 10);
  const min = new Date(today.getFullYear() - 30, 0, 1).toISOString().slice(0, 10);

  return (
    <div className="space-y-5">
      <div className="grid gap-4 sm:grid-cols-2">
        <Field id={fid('firstName')} label="First name" error={errors.firstName}>
          <input id={fid('firstName')} className="field" autoComplete="given-name" value={d.firstName} onChange={(e) => update({ firstName: e.target.value })} {...ariaErr(fid('firstName'), errors.firstName)} />
        </Field>
        <Field id={fid('lastName')} label="Last name" error={errors.lastName}>
          <input id={fid('lastName')} className="field" autoComplete="family-name" value={d.lastName} onChange={(e) => update({ lastName: e.target.value })} {...ariaErr(fid('lastName'), errors.lastName)} />
        </Field>
        <Field id={fid('dob')} label="Date of birth" error={errors.dob} hint="Used to place the athlete in the right age group. Only an age range is shown publicly.">
          <input id={fid('dob')} type="date" className="field" min={min} max={max} value={d.dob} onChange={(e) => update({ dob: e.target.value })} {...ariaErr(fid('dob'), errors.dob)} />
        </Field>
        <Field id={fid('gender')} label="Category" error={errors.gender}>
          <select id={fid('gender')} className="field" value={d.gender} onChange={(e) => update({ gender: e.target.value as typeof d.gender })} {...ariaErr(fid('gender'), errors.gender)}>
            <option value="">Select</option>
            <option value="FEMALE">Girls / women</option>
            <option value="MALE">Boys / men</option>
          </select>
        </Field>
      </div>

      {age !== null && age < 18 && age >= 8 && (
        <p className="rounded-lg bg-sun-soft p-3 text-sm" role="status">
          Age {age}. Athletes under 18 are managed by a parent or guardian, who approves every request to contact them. You will add the guardian&apos;s details in the verification step.
        </p>
      )}
      {age !== null && age >= 18 && age <= 25 && (
        <p className="rounded-lg bg-pitch-soft p-3 text-sm" role="status">Age {age}. You can manage this profile yourself.</p>
      )}

      <fieldset className="panel p-4">
        <legend className="px-1 text-base font-bold">Where does the athlete live or train?</legend>
        <div className="mt-2">
          <LocationPicker idPrefix="w-loc" allowAny={false} value={{ province: d.province, district: d.district, sector: d.sector }} onChange={(v) => update(v)} />
          {(errors.province || errors.district) && <p role="alert" className="mt-2 text-sm font-medium text-danger">{errors.province ?? errors.district}</p>}
        </div>
      </fieldset>

      <div className="grid gap-4 sm:grid-cols-3">
        <Field id={fid('school')} label="School (optional)" className="sm:col-span-1">
          <input id={fid('school')} className="field" value={d.school} onChange={(e) => update({ school: e.target.value })} />
        </Field>
        <Field id={fid('heightCm')} label="Height (cm)" error={errors.heightCm}>
          <input id={fid('heightCm')} className="field" type="number" inputMode="numeric" value={d.heightCm} onChange={(e) => update({ heightCm: e.target.value })} {...ariaErr(fid('heightCm'), errors.heightCm)} />
        </Field>
        <Field id={fid('weightKg')} label="Weight (kg)" error={errors.weightKg}>
          <input id={fid('weightKg')} className="field" type="number" inputMode="numeric" value={d.weightKg} onChange={(e) => update({ weightKg: e.target.value })} {...ariaErr(fid('weightKg'), errors.weightKg)} />
        </Field>
      </div>

      <Field id={fid('bio')} label="About the athlete (optional)" error={errors.bio} hint={`${d.bio.length}/300. Strengths, goals, what makes them stand out.`}>
        <textarea id={fid('bio')} rows={3} maxLength={320} className="field py-2" value={d.bio} onChange={(e) => update({ bio: e.target.value })} {...ariaErr(fid('bio'), errors.bio)} />
      </Field>

      <div>
        <p className="label">Profile photo (optional)</p>
        <div className="flex items-center gap-4">
          {d.photoPreview ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={d.photoPreview} alt="Selected profile photo" className="h-20 w-20 rounded-full object-cover ring-2 ring-line" />
          ) : (
            <span className="flex h-20 w-20 items-center justify-center rounded-full bg-chalk text-mute ring-1 ring-line"><ImagePlus className="h-6 w-6" aria-hidden="true" /></span>
          )}
          <div>
            <input
              id={fid('photo')} type="file" accept="image/*" className="sr-only"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (!f) return;
                if (d.photoPreview) URL.revokeObjectURL(d.photoPreview);
                update({ photoName: f.name, photoPreview: URL.createObjectURL(f) });
              }}
            />
            <label htmlFor={fid('photo')} className="inline-flex min-h-[44px] cursor-pointer items-center rounded-lg border border-line bg-white px-4 text-sm font-semibold hover:bg-pitch-soft">
              {d.photoName ? 'Change photo' : 'Choose photo'}
            </label>
            {d.photoName && <p className="mt-1 text-xs text-mute">{d.photoName}</p>}
          </div>
        </div>
      </div>
    </div>
  );
}
