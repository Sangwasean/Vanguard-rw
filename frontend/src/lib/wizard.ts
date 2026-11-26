import type { SportKey } from './types';
import { SPORT_CONFIG } from './sports';
import { COLUMN_RANGE, SPORT_FIELDS, SWIM_DISTANCES, SWIM_STROKES } from './sport-fields';

export const STEPS = ['About', 'Sports', 'Sport details', 'Videos and milestones', 'Verification', 'Review'] as const;
export const LAST_STEP = STEPS.length - 1;

export const MIN_AGE = 8;
export const MAX_AGE = 25;
export const MAX_CLIPS = 6;
export const MAX_CLIP_MB = 200;

export type Errors = Record<string, string>;
export type Side = '' | 'LEFT' | 'RIGHT' | 'BOTH';

export interface SportDraft {
  sport: SportKey;
  position: string;
  dominantSide: Side;
  verticalJumpCm: string;
  wingspanCm: string;
  yearsPlaying: string;
  attrs: Record<string, string>;
  /** pbs[stroke][distance] = '1:05.20' */
  pbs: Record<string, Record<string, string>>;
}

export interface ClipDraft { id: string; fileName: string; sizeMb: number; title: string; sport: SportKey | '' }
export interface MilestoneDraft { id: string; title: string; sport: SportKey | ''; date: string; source: string }

export interface Draft {
  firstName: string; lastName: string; dob: string; gender: '' | 'MALE' | 'FEMALE';
  province: string; district: string; sector: string; school: string;
  heightCm: string; weightKg: string; bio: string;
  photoName: string; photoPreview: string; // not persisted
  sports: SportKey[]; primary: SportKey | '';
  details: Partial<Record<SportKey, SportDraft>>;
  clips: ClipDraft[]; // not persisted (files cannot be stored in the draft)
  milestones: MilestoneDraft[];
  docType: string; docName: string; // docName not persisted
  guardianName: string; guardianPhone: string;
  consent: boolean; discoverable: boolean; showSchool: boolean;
}

export interface StepProps {
  d: Draft;
  errors: Errors;
  update: (patch: Partial<Draft>) => void;
}

export const emptyDraft: Draft = {
  firstName: '', lastName: '', dob: '', gender: '', province: '', district: '', sector: '', school: '',
  heightCm: '', weightKg: '', bio: '', photoName: '', photoPreview: '',
  sports: [], primary: '', details: {}, clips: [], milestones: [],
  docType: '', docName: '', guardianName: '', guardianPhone: '',
  consent: false, discoverable: true, showSchool: false,
};

export const emptySportDraft = (sport: SportKey): SportDraft => ({
  sport, position: '', dominantSide: '', verticalJumpCm: '', wingspanCm: '', yearsPlaying: '', attrs: {}, pbs: {},
});

/** Element id used for a field, so error summaries can focus it. */
export const fid = (key: string) => `w-${key.replace(/\./g, '-')}`;

export function ageFromDob(dob: string, now = new Date()): number | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dob);
  if (!m) return null;
  const [y, mo, da] = [Number(m[1]), Number(m[2]), Number(m[3])];
  const birth = new Date(y, mo - 1, da);
  if (Number.isNaN(birth.getTime()) || birth.getMonth() !== mo - 1 || birth > now) return null;
  let age = now.getFullYear() - y;
  if (now.getMonth() < mo - 1 || (now.getMonth() === mo - 1 && now.getDate() < da)) age -= 1;
  return age;
}

const toNum = (s: string): number | null => (s.trim() === '' || Number.isNaN(Number(s)) ? null : Number(s));

function checkRange(e: Errors, key: string, value: string, label: string, min: number, max: number, unit = '') {
  if (value.trim() === '') return;
  const n = toNum(value);
  if (n === null || n < min || n > max) e[key] = `${label} should be between ${min} and ${max}${unit ? ' ' + unit : ''}.`;
}

const PB_FORMAT = /^(\d{1,2}:)?\d{1,2}\.\d{2}$/;
const RW_PHONE = /^(\+?250|0)7[2389]\d{7}$/;

export function validateStep(step: number, d: Draft): Errors {
  const e: Errors = {};

  if (step === 0) {
    if (!d.firstName.trim()) e.firstName = 'Enter a first name.';
    if (!d.lastName.trim()) e.lastName = 'Enter a last name.';
    const age = ageFromDob(d.dob);
    if (!d.dob) e.dob = 'Enter the date of birth.';
    else if (age === null) e.dob = 'Enter a valid date of birth.';
    else if (age < MIN_AGE || age > MAX_AGE) e.dob = `Vanguard is for athletes aged ${MIN_AGE} to ${MAX_AGE}.`;
    if (!d.gender) e.gender = 'Choose a category.';
    if (!d.province) e.province = 'Choose a province.';
    if (d.province && !d.district) e.district = 'Choose a district.';
    checkRange(e, 'heightCm', d.heightCm, 'Height', 100, 230, 'cm');
    checkRange(e, 'weightKg', d.weightKg, 'Weight', 20, 200, 'kg');
    if (d.bio.length > 300) e.bio = 'Keep the bio under 300 characters.';
  }

  if (step === 1) {
    if (d.sports.length === 0) e.sports = 'Choose at least one sport.';
    else if (!d.primary) e.primary = 'Choose your main sport.';
  }

  if (step === 2) {
    for (const sport of d.sports) {
      const s = d.details[sport] ?? emptySportDraft(sport);
      const def = SPORT_FIELDS[sport];
      const cfg = SPORT_CONFIG[sport];
      if (cfg.positions.length > 0 && !s.position) e[`${sport}.position`] = 'Choose a position.';
      if (def.sideRequired && !s.dominantSide) e[`${sport}.dominantSide`] = `Choose ${(cfg.dominantLabel ?? 'dominant side').toLowerCase()}.`;
      checkRange(e, `${sport}.yearsPlaying`, s.yearsPlaying, 'Years playing', 0, 20);
      for (const col of def.columns) {
        if (col === 'dominantSide') continue;
        const r = COLUMN_RANGE[col];
        checkRange(e, `${sport}.${col}`, s[col], r.label, r.min, r.max, r.unit);
      }
      for (const f of def.fields) {
        if (f.kind === 'number') checkRange(e, `${sport}.${f.key}`, s.attrs[f.key] ?? '', f.label, f.min ?? 0, f.max ?? 9999, f.unit === '%' ? '%' : f.unit);
      }
      if (sport === 'SWIMMING') {
        if (!s.attrs.primaryStroke) e['SWIMMING.primaryStroke'] = 'Choose your main stroke.';
        for (const stroke of SWIM_STROKES) {
          for (const dist of SWIM_DISTANCES) {
            const v = (s.pbs[stroke]?.[dist] ?? '').trim();
            if (v && !PB_FORMAT.test(v)) e[`SWIMMING.pb.${stroke}.${dist}`] = 'Use a format like 29.80 or 1:05.20.';
          }
        }
      }
    }
  }

  if (step === 3) {
    d.clips.forEach((c, i) => {
      if (c.sizeMb > MAX_CLIP_MB) e[`clip.${i}`] = `${c.fileName} is over ${MAX_CLIP_MB} MB. Trim it or lower the quality, then add it again.`;
      else if (!c.title.trim()) e[`clip.${i}`] = 'Give this clip a short title.';
    });
  }

  if (step === 4) {
    const age = ageFromDob(d.dob);
    if (age !== null && age < 18) {
      if (!d.guardianName.trim()) e.guardianName = 'Enter the guardian\'s full name.';
      if (!RW_PHONE.test(d.guardianPhone.replace(/\s|-/g, ''))) e.guardianPhone = 'Enter a Rwandan mobile number, like 0788 123 456.';
    }
    if (!d.consent) e.consent = 'Please confirm this so we can create the profile.';
  }

  return e;
}

const numOrUndef = (s: string) => (toNum(s) === null ? undefined : toNum(s)!);

/** Shape that will be sent to POST /api/v1/athletes (matches the Prisma schema). */
export function toPayload(d: Draft) {
  const age = ageFromDob(d.dob);
  return {
    firstName: d.firstName.trim(),
    lastName: d.lastName.trim(),
    dateOfBirth: d.dob,
    gender: d.gender,
    location: { province: d.province, district: d.district, sector: d.sector || undefined },
    schoolName: d.school.trim() || undefined,
    heightCm: numOrUndef(d.heightCm),
    weightKg: numOrUndef(d.weightKg),
    bio: d.bio.trim() || undefined,
    sports: d.sports.map((sport) => {
      const s = d.details[sport] ?? emptySportDraft(sport);
      const attributes: Record<string, unknown> = {};
      for (const f of SPORT_FIELDS[sport].fields) {
        const v = s.attrs[f.key];
        if (v === undefined || v === '') continue;
        attributes[f.key] = f.kind === 'number' ? Number(v) : v;
      }
      if (sport === 'SWIMMING') {
        const pbs: Record<string, Record<string, string>> = {};
        for (const [stroke, times] of Object.entries(s.pbs)) {
          const filled = Object.fromEntries(Object.entries(times).filter(([, t]) => t.trim() !== ''));
          if (Object.keys(filled).length) pbs[stroke] = filled;
        }
        attributes.pbs = pbs;
      }
      return {
        sport,
        isPrimary: sport === d.primary,
        position: s.position || undefined,
        dominantSide: s.dominantSide || undefined,
        verticalJumpCm: numOrUndef(s.verticalJumpCm),
        wingspanCm: numOrUndef(s.wingspanCm),
        yearsPlaying: numOrUndef(s.yearsPlaying),
        attributes,
      };
    }),
    media: d.clips.map((c) => ({ fileName: c.fileName, title: c.title.trim(), sport: c.sport || undefined })),
    milestones: d.milestones.map((m) => ({ title: m.title, sport: m.sport, achievedOn: m.date, source: m.source || undefined })),
    privacy: { isDiscoverable: d.discoverable, showSchool: d.showSchool },
    guardian: age !== null && age < 18 ? { fullName: d.guardianName.trim(), phone: d.guardianPhone.replace(/\s|-/g, '') } : undefined,
    verification: d.docType ? { type: d.docType, fileName: d.docName || undefined } : undefined,
  };
}
