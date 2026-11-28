import type { SportKey } from './types';
import { SPORT_CONFIG } from './sports';
import { SPORT_FIELDS } from './sport-fields';
import { cellsOf, districtsOf, sectorsOf, villagesOf } from './geo';

export const ATHLETE_STEPS = [
  'Athlete details',
  'Sports',
  'Sport details',
  'Milestones',
  'Consent',
  'Review',
] as const;

export const STEPS = ATHLETE_STEPS;
export const LAST_STEP = STEPS.length - 1;
export const ONBOARDING_ATHLETE_STEPS = ['Your goal', ...ATHLETE_STEPS] as const;
export const ONBOARDING_QUICK_STEPS = ['Your goal', 'Review & launch'] as const;

export const MIN_AGE = 8;
export const MAX_AGE = 25;

export type Errors = Record<string, string>;
export type Side = 'LEFT' | 'RIGHT' | 'BOTH';
export type Relationship = 'parent' | 'legal_guardian';

export interface SportDraft {
  position: string;
  dominantSide: Side | '';
  yearsPlaying: string;
  style: string;
}

export interface MilestoneDraft {
  title: string;
  sport: SportKey;
  achievedOn: string;
  source?: string | null;
}

export interface Draft {
  firstName: string;
  lastName: string;
  dob: string;
  gender: '' | 'MALE' | 'FEMALE';
  province: string;
  district: string;
  sector: string;
  cell: string;
  village: string;
  bio: string;
  sports: SportKey[];
  primary: SportKey | '';
  details: Partial<Record<SportKey, SportDraft>>;
  milestones: MilestoneDraft[];
  guardianRelationship: Relationship | '';
  consent: boolean;
}

export interface StepProps {
  d: Draft;
  errors: Errors;
  update: (patch: Partial<Draft>) => void;
}

export const emptyDraft: Draft = {
  firstName: '',
  lastName: '',
  dob: '',
  gender: '',
  province: '',
  district: '',
  sector: '',
  cell: '',
  village: '',
  bio: '',
  sports: [],
  primary: '',
  details: {},
  milestones: [],
  guardianRelationship: '',
  consent: false,
};

export const emptySportDraft = (): SportDraft => ({
  position: '',
  dominantSide: '',
  yearsPlaying: '',
  style: '',
});

export const fid = (key: string) => `w-${key.replace(/\./g, '-')}`;

export function ageFromDob(dob: string, now = new Date()): number | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dob);
  if (!match) return null;
  const [year, month, day] = match.slice(1).map(Number);
  const birth = new Date(year, month - 1, day);
  if (
    birth.getFullYear() !== year ||
    birth.getMonth() !== month - 1 ||
    birth.getDate() !== day ||
    birth > now
  ) {
    return null;
  }
  const birthdayPending =
    now.getMonth() < month - 1 ||
    (now.getMonth() === month - 1 && now.getDate() < day);
  return now.getFullYear() - year - Number(birthdayPending);
}

export function profileStyle(sport: SportKey) {
  const key =
    sport === 'SWIMMING'
      ? 'primaryStroke'
      : sport === 'TENNIS'
        ? 'backhand'
        : undefined;
  return SPORT_FIELDS[sport].fields.find((field) => field.key === key);
}

export function validateStep(step: number, draft: Draft): Errors {
  const errors: Errors = {};
  const age = ageFromDob(draft.dob);

  if (step === 0) {
    if (!draft.firstName.trim()) errors.firstName = 'Enter a first name.';
    if (!draft.lastName.trim()) errors.lastName = 'Enter a last name.';
    if (age === null) errors.dob = 'Enter a valid date of birth.';
    else if (age < MIN_AGE || age > MAX_AGE) {
      errors.dob = `Enter a date of birth for an athlete aged ${MIN_AGE} to ${MAX_AGE}.`;
    }
    if (!draft.gender) errors.gender = 'Choose a competition category.';
    if (!draft.province) {
      errors['loc-province'] = 'Choose a province.';
    } else if (!districtsOf(draft.province).some((district) => district.name === draft.district)) {
      errors['loc-district'] = 'Choose a district in the selected province.';
    }
    if (draft.sector && !sectorsOf(draft.province, draft.district).includes(draft.sector)) {
      errors['loc-sector'] = 'Choose a sector in the selected district.';
    }
    if (draft.cell && !cellsOf(draft.province, draft.district, draft.sector).includes(draft.cell)) {
      errors['loc-cell'] = 'Choose a cell in the selected sector.';
    }
    if (
      draft.village &&
      !villagesOf(draft.province, draft.district, draft.sector, draft.cell).includes(draft.village)
    ) {
      errors['loc-village'] = 'Choose a village in the selected cell.';
    }
  }

  if (step === 1) {
    if (!draft.sports.length) errors.sports = 'Choose at least one sport.';
    else if (!draft.primary || !draft.sports.includes(draft.primary)) {
      errors.primary = 'Choose the athlete’s main sport.';
    }
  }

  if (step === 2) {
    for (const sport of draft.sports) {
      const details = draft.details[sport] ?? emptySportDraft();
      const config = SPORT_CONFIG[sport];
      if (config.positions.length && !details.position) {
        errors[`${sport}.position`] = 'Choose a position.';
      }
      if (SPORT_FIELDS[sport].sideRequired && !details.dominantSide) {
        errors[`${sport}.dominantSide`] = 'Choose a side.';
      }
      if (sport === 'SWIMMING' && !details.style) {
        errors[`${sport}.style`] = 'Choose a primary stroke.';
      }
      if (
        details.yearsPlaying &&
        (!/^\d+$/.test(details.yearsPlaying) || Number(details.yearsPlaying) > 20)
      ) {
        errors[`${sport}.yearsPlaying`] = 'Enter a whole number between 0 and 20.';
      }
    }
  }

  if (step === 4) {
    if (age !== null && age < 18 && !draft.guardianRelationship) {
      errors.guardianRelationship = 'Choose your relationship to the athlete.';
    }
    if (!draft.consent) errors.consent = 'Confirm before saving the draft.';
  }

  return errors;
}

export interface AthleteDraftPayload {
  firstName: string;
  lastName: string;
  dateOfBirth: string;
  gender: Draft['gender'];
  location: {
    province: string;
    district: string;
    sector?: string | null;
    cell?: string | null;
    village?: string | null;
  };
  bio?: string | null;
  sports: {
    sport: SportKey;
    isPrimary: boolean;
    position?: string | null;
    dominantSide?: Side | null;
    yearsPlaying?: number | null;
    style?: string | null;
  }[];
  milestones: MilestoneDraft[];
  guardianRelationship?: Relationship | null;
  consent: boolean;
}

export function toPayload(draft: Draft): AthleteDraftPayload {
  const age = ageFromDob(draft.dob);
  return {
    firstName: draft.firstName.trim(),
    lastName: draft.lastName.trim(),
    dateOfBirth: draft.dob,
    gender: draft.gender,
    location: {
      province: draft.province,
      district: draft.district,
      sector: draft.sector || undefined,
      cell: draft.cell || undefined,
      village: draft.village || undefined,
    },
    bio: draft.bio.trim() || undefined,
    sports: draft.sports.map((sport) => {
      const details = draft.details[sport] ?? emptySportDraft();
      return {
        sport,
        isPrimary: sport === draft.primary,
        position: details.position || undefined,
        dominantSide: details.dominantSide || undefined,
        yearsPlaying: details.yearsPlaying === '' ? undefined : Number(details.yearsPlaying),
        style: details.style || undefined,
      };
    }),
    milestones: draft.milestones,
    guardianRelationship:
      age !== null && age < 18 ? draft.guardianRelationship || undefined : undefined,
    consent: draft.consent,
  };
}

export function fromPayload(profile: AthleteDraftPayload): Draft {
  return {
    firstName: profile.firstName,
    lastName: profile.lastName,
    dob: profile.dateOfBirth,
    gender: profile.gender,
    province: profile.location.province,
    district: profile.location.district,
    sector: profile.location.sector ?? '',
    cell: profile.location.cell ?? '',
    village: profile.location.village ?? '',
    bio: profile.bio ?? '',
    sports: profile.sports.map(({ sport }) => sport),
    primary: profile.sports.find(({ isPrimary }) => isPrimary)?.sport ?? '',
    details: Object.fromEntries(
      profile.sports.map(({ sport, position, dominantSide, yearsPlaying, style }) => [
        sport,
        {
          position: position ?? '',
          dominantSide: dominantSide ?? '',
          yearsPlaying: yearsPlaying?.toString() ?? '',
          style: style ?? '',
        },
      ]),
    ),
    milestones: profile.milestones,
    guardianRelationship: profile.guardianRelationship ?? '',
    consent: profile.consent,
  };
}
