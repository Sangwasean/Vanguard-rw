import type { AthleteProfile, SportKey } from './types';
import { SPORT_CONFIG } from './sports';
import { SPORT_FIELDS } from './sport-fields';
import { cellsOf, districtsOf, sectorsOf, villagesOf } from './geo';

/** Every step shown in the athlete profile form. */
export type StepKey = 'basics' | 'sports' | 'details' | 'milestones' | 'consent' | 'review';

export const STEP_LABEL: Record<StepKey, string> = {
  basics: 'Athlete details',
  sports: 'Sports',
  details: 'Sport details',
  milestones: 'Milestones',
  consent: 'Consent',
  review: 'Review',
};

/**
 * Athlete owners provide their sports and sport details. Registrars enter roster details and milestones separately.
 */
export const FAMILY_STEP_KEYS: readonly StepKey[] = ['basics', 'sports', 'details', 'consent', 'review'];
export const REGISTRAR_STEP_KEYS: readonly StepKey[] = ['basics', 'sports', 'milestones', 'consent', 'review'];

export const ATHLETE_STEPS = FAMILY_STEP_KEYS.map((key) => STEP_LABEL[key]);

export const STEPS = ATHLETE_STEPS;
export const LAST_STEP = STEPS.length - 1;
export const ONBOARDING_ATHLETE_STEPS = ['Your goal', ...ATHLETE_STEPS];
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
  heightCm: string;
  weightKg: string;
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

export interface ValidateOptions {
  /** Registrar-created roster entries omit the sport details collected from the athlete owner. */
  registrar?: boolean;
  /** Athlete accounts are for adults managing their own profile, so they never name a guardian. */
  isAthlete?: boolean;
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
  heightCm: '',
  weightKg: '',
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

export function validateStep(step: StepKey, draft: Draft, options: ValidateOptions = {}): Errors {
  const errors: Errors = {};
  const age = ageFromDob(draft.dob);

  if (step === 'basics') {
    if (!draft.firstName.trim()) errors.firstName = 'Enter a first name.';
    if (!draft.lastName.trim()) errors.lastName = 'Enter a last name.';
    if (age === null) errors.dob = 'Enter a valid date of birth.';
    else if (age < MIN_AGE || age > MAX_AGE) {
      errors.dob = `Enter a date of birth for an athlete aged ${MIN_AGE} to ${MAX_AGE}.`;
    } else if (options.isAthlete && age < 18) {
      errors.dob = 'Athlete accounts are for athletes aged 18 or over. Ask a parent or guardian to create the profile.';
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

  if (step === 'sports') {
    if (!draft.sports.length) errors.sports = 'Choose at least one sport.';
    else if (!draft.primary || !draft.sports.includes(draft.primary)) {
      errors.primary = 'Choose the athlete’s main sport.';
    }
  }

  if (step === 'details') {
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
    if (draft.heightCm && (!/^\d+$/.test(draft.heightCm) || Number(draft.heightCm) < 80 || Number(draft.heightCm) > 250)) {
      errors.heightCm = 'Enter a height between 80 and 250 cm.';
    }
    if (draft.weightKg && (!/^\d+(\.\d{1,2})?$/.test(draft.weightKg) || Number(draft.weightKg) < 20 || Number(draft.weightKg) > 250)) {
      errors.weightKg = 'Enter a weight between 20 and 250 kg.';
    }
  }

  if (step === 'consent') {
    if (!options.registrar && !options.isAthlete && age !== null && age < 18 && !draft.guardianRelationship) {
      errors.guardianRelationship = 'Choose your relationship to the athlete.';
    }
    if (!draft.consent) errors.consent = 'Confirm before publishing the profile.';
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
  heightCm?: number | null;
  weightKg?: number | null;
  sports: {
    sport: SportKey;
    isPrimary: boolean;
    position?: string | null;
    dominantSide?: Side | null;
    yearsPlaying?: number | null;
    style?: string | null;
  }[];
  milestones?: MilestoneDraft[];
  guardianRelationship?: Relationship | null;
  consent: boolean;
}

/**
 * API payload for a profile. Owners submit their sport details; registrar submissions omit owner-managed details and
 * include roster milestones. A family supplies guardian relationship and confirmation when claiming a roster entry.
 */
export function toPayload(draft: Draft, options: { registrar?: boolean; includeSportDetails?: boolean; includePhysicalDetails?: boolean } = {}): AthleteDraftPayload {
  const age = ageFromDob(draft.dob);
  const full = options.registrar === true;
  const includeSportDetails = options.includeSportDetails !== false;
  const includePhysicalDetails = options.includePhysicalDetails !== false;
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
    heightCm: includePhysicalDetails && draft.heightCm ? Number(draft.heightCm) : undefined,
    weightKg: includePhysicalDetails && draft.weightKg ? Number(draft.weightKg) : undefined,
    sports: draft.sports.map((sport) => {
      const details = draft.details[sport] ?? emptySportDraft();
      return {
        sport,
        isPrimary: sport === draft.primary,
        position: includeSportDetails ? details.position || undefined : undefined,
        dominantSide: includeSportDetails ? details.dominantSide || undefined : undefined,
        yearsPlaying: includeSportDetails && details.yearsPlaying !== '' ? Number(details.yearsPlaying) : undefined,
        style: includeSportDetails ? details.style || undefined : undefined,
      };
    }),
    milestones: full ? draft.milestones : undefined,
    guardianRelationship:
      !full && age !== null && age < 18 ? draft.guardianRelationship || undefined : undefined,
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
    heightCm: profile.heightCm?.toString() ?? '',
    weightKg: profile.weightKg?.toString() ?? '',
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
    milestones: profile.milestones ?? [],
    guardianRelationship: profile.guardianRelationship ?? '',
    consent: profile.consent,
  };
}

/**
 * Form data for editing a published profile. Uses the owner's view of the profile (date of birth, cell and village
 * are only sent to the owner). Consent starts unticked so the owner confirms the updated details are accurate.
 */
export function fromProfile(athlete: AthleteProfile): Draft {
  const sports = athlete.sports as (AthleteProfile['sports'][number] & { isPrimary?: boolean; style?: string | null })[];
  return {
    firstName: athlete.firstName,
    lastName: athlete.lastName,
    dob: athlete.dateOfBirth ?? '',
    gender: athlete.gender,
    province: athlete.province,
    district: athlete.district,
    sector: athlete.sector ?? '',
    cell: athlete.cell ?? '',
    village: athlete.village ?? '',
    bio: athlete.bio ?? '',
    heightCm: athlete.heightCm?.toString() ?? '',
    weightKg: athlete.weightKg?.toString() ?? '',
    sports: sports.map(({ sport }) => sport),
    primary: sports.find((sport) => sport.isPrimary)?.sport ?? sports[0]?.sport ?? '',
    details: Object.fromEntries(
      sports.map(({ sport, position, dominantSide, yearsPlaying, style }) => [
        sport,
        {
          position: position ?? '',
          dominantSide: dominantSide ?? '',
          yearsPlaying: yearsPlaying?.toString() ?? '',
          style: style ?? '',
        },
      ]),
    ),
    milestones: athlete.milestones.filter((milestone) => !milestone.publishedAt).map(({ title, sport, achievedOn, source }) => ({ title, sport, achievedOn, source: source ?? null })),
    guardianRelationship: athlete.guardianRelationship ?? '',
    consent: false,
  };
}
