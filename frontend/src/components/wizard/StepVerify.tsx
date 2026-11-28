import { ageFromDob, fid, type StepProps } from '@/lib/wizard';
import { Field, ariaErr } from './Field';
import { ChoiceGroup } from '@/components/ui/ChoiceGroup';

export function StepVerify({ d, errors, update }: StepProps) {
  const age = ageFromDob(d.dob);
  const minor = age !== null && age < 18;

  return (
    <div className="space-y-5">
      {minor && (
        <ChoiceGroup id={fid('guardianRelationship')} name="guardian-relationship" label="Your relationship to the athlete"
          options={[{ value: 'parent', label: 'Parent' }, { value: 'legal_guardian', label: 'Legal guardian' }]}
          value={d.guardianRelationship}
          onChange={(guardianRelationship) => update({ guardianRelationship, consent: false })}
          error={errors.guardianRelationship}
        />
      )}
      <div className="rounded-xl border border-line p-4">
        <label className="flex min-h-11 cursor-pointer items-center gap-3 text-sm font-medium">
          <input id={fid('consent')} type="checkbox" className="size-5 shrink-0 accent-pitch" checked={d.consent} onChange={(event) => update({ consent: event.target.checked })} {...ariaErr(fid('consent'), errors.consent)} />
          {minor ? 'I am this athlete’s parent or legal guardian and agree to save their details.' : 'This is my profile and I agree to save my details.'}
        </label>
        {errors.consent && <p id={`${fid('consent')}-err`} role="alert" className="mt-1 text-sm text-danger">{errors.consent}</p>}
      </div>
    </div>
  );
}
