import { ageFromDob, fid, type StepProps } from '@/lib/wizard';
import { Field, ariaErr } from './Field';
import { ChoiceGroup } from '@/components/ui/ChoiceGroup';

/**
 * Consent. Guardians of minors name their relationship; adult athletes confirm the profile is theirs; registrars
 * confirm the family agreed (the family names their relationship when they confirm the profile).
 */
export function StepVerify({ d, errors, update, isAthlete = false, registrar = false }: StepProps & { isAthlete?: boolean; registrar?: boolean }) {
  const age = ageFromDob(d.dob);
  const minor = age !== null && age < 18;
  const asksRelationship = minor && !isAthlete && !registrar;
  const consentText = registrar
    ? 'The athlete’s family agreed to these details being entered. They will check and confirm the profile before anyone else can see it.'
    : minor
      ? 'I am this athlete’s parent or legal guardian and agree to save their details.'
      : 'This is my profile and I agree to save my details.';

  return (
    <div className="space-y-5">
      {asksRelationship && (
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
          {consentText}
        </label>
        {errors.consent && <p id={`${fid('consent')}-err`} role="alert" className="mt-1 text-sm text-danger">{errors.consent}</p>}
      </div>
    </div>
  );
}
