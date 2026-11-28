import { ageFromDob, fid, MAX_AGE, MIN_AGE, type StepProps } from '@/lib/wizard';
import { LocationPicker } from '@/components/geo/LocationPicker';
import { DatePicker, localDateString } from '@/components/ui/DatePicker';
import { Field, ariaErr } from './Field';
import { SelectField } from '@/components/ui/SelectField';

export function StepBasics({ d, errors, update }: StepProps) {
  const age = ageFromDob(d.dob);
  const today = new Date();
  const year = today.getFullYear();
  const lastBirthday = (yearsAgo: number) => {
    const birthYear = year - yearsAgo;
    const lastDay = new Date(birthYear, today.getMonth() + 1, 0).getDate();
    return new Date(birthYear, today.getMonth(), Math.min(today.getDate(), lastDay));
  };
  const oldest = lastBirthday(MAX_AGE + 1);
  oldest.setDate(oldest.getDate() + 1);
  const min = localDateString(oldest);
  const max = localDateString(lastBirthday(MIN_AGE));

  return (
    <div className="space-y-6">
      <div className="grid gap-4 sm:grid-cols-2">
        <Field id={fid('firstName')} label="First name" error={errors.firstName}>
          <input placeholder="e.g. Aline"
            id={fid('firstName')}
            className="field"
            maxLength={80}
            value={d.firstName}
            onChange={(event) => update({ firstName: event.target.value })}
            {...ariaErr(fid('firstName'), errors.firstName)}
          />
        </Field>
        <Field id={fid('lastName')} label="Last name" error={errors.lastName}>
          <input placeholder="e.g. Uwase"
            id={fid('lastName')}
            className="field"
            maxLength={80}
            value={d.lastName}
            onChange={(event) => update({ lastName: event.target.value })}
            {...ariaErr(fid('lastName'), errors.lastName)}
          />
        </Field>
        <Field
          id={fid('dob')}
          label="Date of birth"
          error={errors.dob}
          hint={age !== null && !errors.dob ? `Age ${age} · Private` : 'Private · Ages 8–25'}
        >
          <DatePicker
            id={fid('dob')}
            label="Date of birth"
            min={min}
            max={max}
            value={d.dob}
            onChange={(dob) => update({ dob, guardianRelationship: '', consent: false })}
            {...ariaErr(fid('dob'), errors.dob)}
          />
        </Field>
        <SelectField
          id={fid('gender')}
          name="athlete-gender"
          label="Gender"
          options={[
            { value: 'MALE', label: 'Male' },
            { value: 'FEMALE', label: 'Female' },
          ]}
          value={d.gender}
          onValueChange={(gender) => update({ gender })}
          placeholder="Select gender"
          error={errors.gender}
        />
      </div>

      <fieldset>
        <legend className="mb-3 font-display text-lg font-bold">Training location</legend>
        <LocationPicker
          idPrefix="w-loc"
          allowAny={false}
          showCellVillage
          value={{
            province: d.province,
            district: d.district,
            sector: d.sector,
            cell: d.cell,
            village: d.village,
          }}
          onChange={(loc) =>
            update({
              province: loc.province,
              district: loc.district,
              sector: loc.sector,
              cell: loc.cell ?? '',
              village: loc.village ?? '',
            })
          }
          errors={{
            province: errors['loc-province'],
            district: errors['loc-district'],
            sector: errors['loc-sector'],
            cell: errors['loc-cell'],
            village: errors['loc-village'],
          }}
        />
      </fieldset>

      <Field id={fid('bio')} label="Bio (optional)" hint={`${d.bio.length}/300`}>
        <textarea placeholder="Position, strengths and goals, in the athlete’s own words."
          id={fid('bio')}
          rows={3}
          maxLength={300}
          className="field min-h-[96px] py-2"
          value={d.bio}
          onChange={(event) => update({ bio: event.target.value })}
        />
      </Field>
    </div>
  );
}
