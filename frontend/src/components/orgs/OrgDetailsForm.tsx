'use client';

import { useState } from 'react';
import type { OrgDetails } from '@/lib/api-orgs';
import { AuthApiError } from '@/lib/auth';
import { ORG_TYPE_LABEL, type OrgType } from '@/lib/orgs';
import { SPORT_CONFIG, SPORT_KEYS } from '@/lib/sports';
import type { SportKey } from '@/lib/types';
import { buttonClass } from '@/lib/ui';
import { cn } from '@/lib/utils';
import { LocationPicker } from '@/components/geo/LocationPicker';
import { SelectField } from '@/components/ui/SelectField';

export const EMPTY_ORG_DETAILS: OrgDetails = {
  name: '', type: 'ACADEMY', country: 'Rwanda', sports: [], province: '', district: '', sector: '',
  founded: null, description: '', ageGroups: [], schedule: '', facilities: '', affiliation: '', licenseNumber: '', contactEmail: '',
};

type FieldErrors = Record<string, string>;

/**
 * Organization details form. With `withAdminEmail` it also asks for the account that will administer the
 * organization (platform admins creating a club). The API validates everything again.
 */
export function OrgDetailsForm({
  idPrefix,
  initial,
  submitLabel,
  withAdminEmail = false,
  showContactFields = false,
  allowedTypes,
  onSubmit,
  onCancel,
}: {
  idPrefix: string;
  initial: OrgDetails;
  submitLabel: string;
  withAdminEmail?: boolean;
  showContactFields?: boolean;
  allowedTypes?: OrgType[];
  onSubmit: (details: OrgDetails, adminEmail: string) => Promise<void>;
  onCancel?: () => void;
}) {
  const [details, setDetails] = useState<OrgDetails>(initial);
  const [ageGroups, setAgeGroups] = useState(initial.ageGroups.join(', '));
  const [adminEmail, setAdminEmail] = useState('');
  const [errors, setErrors] = useState<FieldErrors>({});
  const [failure, setFailure] = useState('');
  const [busy, setBusy] = useState(false);

  const set = <K extends keyof OrgDetails>(key: K, value: OrgDetails[K]) => setDetails((d) => ({ ...d, [key]: value }));
  const id = (field: string) => `${idPrefix}-${field}`;

  function toggleSport(sport: SportKey) {
    set('sports', details.sports.includes(sport) ? details.sports.filter((s) => s !== sport) : [...details.sports, sport]);
  }

  function validate(): FieldErrors {
    const found: FieldErrors = {};
    if (!details.name.trim()) found.name = 'Enter the organisation’s name.';
    if (!details.sports.length) found.sports = 'Choose at least one sport.';
    if (!details.province || !details.district) found.district = 'Choose a province and district.';
    if (showContactFields && !/^\S+@\S+\.\S+$/.test(details.contactEmail.trim())) found.contactEmail = 'Enter an organisation contact email.';
    if (withAdminEmail && !/^\S+@\S+\.\S+$/.test(adminEmail.trim())) found.adminEmail = 'Enter the email of an existing Vanguard account.';
    return found;
  }

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    if (busy) return;
    const found = validate();
    setErrors(found);
    setFailure('');
    if (Object.keys(found).length) return;
    setBusy(true);
    try {
      await onSubmit({
        ...details,
        name: details.name.trim(),
        description: details.description.trim(),
        schedule: details.schedule.trim(),
        facilities: details.facilities.trim(),
        contactEmail: details.contactEmail.trim(),
        ageGroups: ageGroups.split(',').map((g) => g.trim()).filter(Boolean),
      }, adminEmail.trim());
    } catch (cause) {
      if (cause instanceof AuthApiError && cause.errors) {
        setErrors(Object.fromEntries(Object.entries(cause.errors).map(([key, messages]) => [key, messages?.[0] ?? 'Check this field.'])));
      }
      setFailure(cause instanceof Error ? cause.message : 'Could not save the organisation.');
    } finally {
      setBusy(false);
    }
  }

  const error = (field: string) => errors[field] && <p className="mt-1 text-sm text-danger">{errors[field]}</p>;

  return (
    <form noValidate onSubmit={(e) => void submit(e)} className="space-y-4">
      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label htmlFor={id('name')} className="label">Name</label>
          <input placeholder="e.g. Remera Football Academy" id={id('name')} className="field" maxLength={120} value={details.name} onChange={(e) => set('name', e.target.value)} />
          {error('name')}
        </div>
        <SelectField
          id={id('type')}
          label="Type"
          value={details.type}
          onValueChange={(type) => set('type', type as OrgType)}
          options={(allowedTypes ?? (Object.keys(ORG_TYPE_LABEL) as OrgType[])).map((type) => ({ value: type, label: ORG_TYPE_LABEL[type] }))}
        />
      </div>

      {showContactFields && (
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor={id('email')} className="label">Organisation email</label>
            <input id={id('email')} className="field" type="email" value={details.contactEmail} onChange={(e) => set('contactEmail', e.target.value)} />
            <p className="mt-1 text-xs text-mute">This email is shown on the public organisation profile.</p>
            {error('contactEmail')}
          </div>
          <div>
            <label htmlFor={id('country')} className="label">Country</label>
            <input id={id('country')} className="field" value={details.country} readOnly />
          </div>
        </div>
      )}

      <fieldset>
        <legend className="label">Sports</legend>
        <div className="flex flex-wrap gap-2">
          {SPORT_KEYS.map((sport) => {
            const on = details.sports.includes(sport);
            return (
              <button
                key={sport}
                type="button"
                aria-pressed={on}
                onClick={() => toggleSport(sport)}
                className={cn('min-h-[36px] rounded-md px-3 text-sm font-semibold ring-1', on ? 'bg-pitch text-white ring-pitch' : 'bg-white ring-line')}
              >
                {SPORT_CONFIG[sport].label}
              </button>
            );
          })}
        </div>
        {error('sports')}
      </fieldset>

      <div>
        <LocationPicker
          idPrefix={id('loc')}
          allowAny={false}
          value={{ province: details.province, district: details.district, sector: details.sector }}
          onChange={(location) => setDetails((d) => ({ ...d, province: location.province, district: location.district, sector: location.sector }))}
        />
        {error('district') ?? error('province')}
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label htmlFor={id('founded')} className="label">Founded (optional)</label>
          <input placeholder="e.g. 2014"
            id={id('founded')}
            className="field"
            type="number"
            inputMode="numeric"
            min={1900}
            value={details.founded ?? ''}
            onChange={(e) => set('founded', e.target.value === '' ? null : Number(e.target.value))}
          />
          {error('founded')}
        </div>
        {details.type === 'ACADEMY' && <div>
          <label htmlFor={id('ages')} className="label">Age groups</label>
          <input id={id('ages')} className="field" placeholder="U13, U15, U17" value={ageGroups} onChange={(e) => setAgeGroups(e.target.value)} />
          {error('ageGroups')}
        </div>}
      </div>

      {(details.type === 'CLUB' || details.type === 'ACADEMY') && (
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor={id('affiliation')} className="label">Federation / affiliated organisation (optional)</label>
            <input id={id('affiliation')} className="field" maxLength={160} placeholder="e.g. Rwanda Football Federation" value={details.affiliation} onChange={(e) => set('affiliation', e.target.value)} />
          </div>
          <div>
            <label htmlFor={id('license')} className="label">Club / academy licence (optional)</label>
            <input id={id('license')} className="field" maxLength={100} placeholder="Licence or registration number" value={details.licenseNumber} onChange={(e) => set('licenseNumber', e.target.value)} />
          </div>
        </div>
      )}

      {showContactFields && (details.type === 'CLUB' || details.type === 'ACADEMY') && (
        <p className="rounded-lg bg-chalk p-3 text-sm text-mute">Coaches and players are added through the organisation’s staff and athlete roster after setup. Vanguard verification is reviewed separately.</p>
      )}

      <div>
        <label htmlFor={id('description')} className="label">About (optional)</label>
        <textarea placeholder="What the club offers, who it is for, and its achievements." id={id('description')} className="field min-h-24 py-2" maxLength={1000} value={details.description} onChange={(e) => set('description', e.target.value)} />
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label htmlFor={id('schedule')} className="label">Training schedule (optional)</label>
          <input placeholder="e.g. Mon, Wed, Fri 15:30 to 17:30" id={id('schedule')} className="field" maxLength={120} value={details.schedule} onChange={(e) => set('schedule', e.target.value)} />
        </div>
        <div>
          <label htmlFor={id('facilities')} className="label">Facilities (optional)</label>
          <input placeholder="e.g. Full-size grass pitch, gym" id={id('facilities')} className="field" maxLength={160} value={details.facilities} onChange={(e) => set('facilities', e.target.value)} />
        </div>
      </div>

      {withAdminEmail && (
        <div>
          <label htmlFor={id('admin')} className="label">Administrator’s email</label>
          <input placeholder="admin@club.rw" id={id('admin')} className="field" type="email" autoComplete="off" value={adminEmail} onChange={(e) => setAdminEmail(e.target.value)} />
          <p className="mt-1 text-xs text-mute">They must already have a Vanguard account. Their account becomes a club admin account.</p>
          {error('adminEmail')}
        </div>
      )}

      {failure && <p role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-danger">{failure}</p>}

      <div className="flex flex-wrap justify-end gap-2">
        {onCancel && <button type="button" disabled={busy} onClick={onCancel} className={buttonClass('outline', 'md')}>Cancel</button>}
        <button type="submit" disabled={busy} className={buttonClass('primary', 'md')}>{busy ? 'Saving…' : submitLabel}</button>
      </div>
    </form>
  );
}
