import type { EventType, SportKey } from './types';

export const MIN_EVENT_AGE = 5;
export const MAX_EVENT_AGE = 25;

export interface EventForm {
  title: string; type: EventType | ''; sport: SportKey | ''; description: string;
  startDate: string; startTime: string; endDate: string; endTime: string; deadline: string;
  feeRwf: string; capacity: string; minAge: string; maxAge: string;
  gender: '' | 'MALE' | 'FEMALE'; visibility: 'PUBLIC' | 'INVITE_ONLY';
  host: string; province: string; district: string; sector: string; venue: string;
  lat: number | null; lng: number | null;
  /** Slug of the academy or club hosting the event, or '' for the organiser themselves. */
  organizationSlug: string;
  opponentOrganizationSlug: string;
  registrarIds: string[];
  lineups: { organizationSlug: string; athleteId: string; jerseyNumber: string }[];
}

export const emptyEventForm: EventForm = {
  title: '', type: '', sport: '', description: '',
  startDate: '', startTime: '09:00', endDate: '', endTime: '13:00', deadline: '',
  feeRwf: '0', capacity: '', minAge: '', maxAge: '',
  gender: '', visibility: 'PUBLIC', host: '', province: '', district: '', sector: '', venue: '',
  lat: null, lng: null,
  organizationSlug: '',
  opponentOrganizationSlug: '',
  registrarIds: [],
  lineups: [],
};

/** Splits an ISO timestamp into the Kigali date (YYYY-MM-DD) and time (HH:MM) the form fields use. */
function kigaliParts(iso: string): { date: string; time: string } {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Africa/Kigali', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hour12: false,
  }).formatToParts(new Date(iso));
  const get = (type: string) => parts.find((p) => p.type === type)?.value ?? '';
  return { date: `${get('year')}-${get('month')}-${get('day')}`, time: `${get('hour').replace('24', '00')}:${get('minute')}` };
}

/** Fills the form from an event loaded from the API, for editing. */
export function eventToForm(event: {
  title: string; type: EventType; sport: SportKey; description: string; startsAt: string; endsAt: string;
  registrationDeadline: string | null; feeRwf: number; capacity: number; minAge: number; maxAge: number;
  gender: 'MALE' | 'FEMALE' | null; visibility: 'PUBLIC' | 'INVITE_ONLY'; host: string; province: string;
  district: string; sector: string; venue: string; lat: number | null; lng: number | null; organization: { slug: string } | null;
  opponentOrganization?: { slug: string } | null;
  assignedRegistrars?: { id: string }[];
  lineups?: { organizationSlug: string; athleteId: string; jerseyNumber: number }[];
}): EventForm {
  const start = kigaliParts(event.startsAt);
  const end = kigaliParts(event.endsAt);
  return {
    title: event.title, type: event.type, sport: event.sport, description: event.description,
    startDate: start.date, startTime: start.time, endDate: end.date, endTime: end.time,
    deadline: event.registrationDeadline ? kigaliParts(event.registrationDeadline).date : '',
    feeRwf: String(event.feeRwf), capacity: String(event.capacity), minAge: String(event.minAge), maxAge: String(event.maxAge),
    gender: event.gender ?? '', visibility: event.visibility, host: event.host,
    province: event.province, district: event.district, sector: event.sector, venue: event.venue,
    lat: event.lat, lng: event.lng, organizationSlug: event.organization?.slug ?? '',
    opponentOrganizationSlug: event.opponentOrganization?.slug ?? '',
    registrarIds: event.assignedRegistrars?.map((registrar) => registrar.id) ?? [],
    lineups: event.lineups?.map((lineup) => ({ ...lineup, jerseyNumber: String(lineup.jerseyNumber) })) ?? [],
  };
}

export type FormErrors = Record<string, string>;

/** Approximate district centres, used only to centre the map when a district is chosen. */
export const DISTRICT_CENTER: Record<string, [number, number]> = {
  Gasabo: [-1.90, 30.12], Kicukiro: [-1.98, 30.10], Nyarugenge: [-1.95, 30.06],
  Burera: [-1.47, 29.84], Gakenke: [-1.69, 29.78], Gicumbi: [-1.57, 30.07], Musanze: [-1.50, 29.63], Rulindo: [-1.73, 29.97],
  Gisagara: [-2.60, 29.84], Huye: [-2.60, 29.74], Kamonyi: [-2.00, 29.90], Muhanga: [-2.08, 29.75],
  Nyamagabe: [-2.47, 29.57], Nyanza: [-2.35, 29.75], Nyaruguru: [-2.70, 29.55], Ruhango: [-2.22, 29.78],
  Bugesera: [-2.23, 30.15], Gatsibo: [-1.58, 30.41], Kayonza: [-1.88, 30.65], Kirehe: [-2.27, 30.71],
  Ngoma: [-2.17, 30.50], Nyagatare: [-1.30, 30.33], Rwamagana: [-1.95, 30.43],
  Karongi: [-2.07, 29.35], Ngororero: [-1.87, 29.63], Nyabihu: [-1.65, 29.50], Nyamasheke: [-2.35, 29.13],
  Rubavu: [-1.70, 29.35], Rusizi: [-2.48, 28.91], Rutsiro: [-1.95, 29.34],
};

const RW = { latMin: -2.9, latMax: -1.0, lngMin: 28.8, lngMax: 30.95 };

/** Rwanda is UTC+2 all year, so a fixed offset is correct. */
export const toIso = (date: string, time: string) => `${date}T${time}:00+02:00`;

const int = (s: string): number | null => (/^\d+$/.test(s.trim()) ? Number(s) : null);

export function validateEvent(f: EventForm, now = new Date()): FormErrors {
  const e: FormErrors = {};
  if (f.title.trim().length < 5) e.title = 'Give the event a clear title of at least 5 characters.';
  if (f.title.length > 80) e.title = 'Keep the title under 80 characters.';
  if (!f.type) e.type = 'Choose what kind of event this is.';
  if (f.type === 'MATCH' && !f.organizationSlug) e.organizationSlug = 'Choose your organisation for the match.';
  if (f.type === 'MATCH' && !f.opponentOrganizationSlug) e.opponentOrganizationSlug = 'Choose the opposing organisation.';
  if (f.type === 'MATCH' && f.organizationSlug && f.organizationSlug === f.opponentOrganizationSlug) e.opponentOrganizationSlug = 'Choose a different opposing organisation.';
  if (f.type === 'MATCH' && f.registrarIds.length === 0) e.registrarIds = 'Choose at least one registrar for the match.';
  const jerseyNumbers = new Set<string>();
  f.lineups.forEach((lineup, index) => {
    if (!/^([1-9]|[1-9]\d)$/.test(lineup.jerseyNumber)) e[`lineups.${index}.jerseyNumber`] = 'Use a jersey number from 1 to 99.';
    const key = `${lineup.organizationSlug}:${lineup.jerseyNumber}`;
    if (jerseyNumbers.has(key)) e[`lineups.${index}.jerseyNumber`] = 'Jersey numbers must be unique within a team.';
    jerseyNumbers.add(key);
  });
  if (!f.sport) e.sport = f.type === 'MATCH' ? 'Choose the sport for this match.' : 'Choose the sport.';
  if (f.description.trim().length < 20) e.description = 'Describe what to bring and what will happen, in at least 20 characters.';
  if (f.description.length > 600) e.description = 'Keep the description under 600 characters.';

  const start = f.startDate ? new Date(toIso(f.startDate, f.startTime)) : null;
  const end = f.endDate ? new Date(toIso(f.endDate, f.endTime)) : null;
  if (!start || Number.isNaN(start.getTime())) e.startDate = 'Choose the start date.';
  else if (start <= now) e.startDate = 'The event must start in the future.';
  if (!end || Number.isNaN(end.getTime())) e.endDate = 'Choose the end date.';
  else if (start && end <= start) e.endDate = 'The event must end after it starts.';
  if (f.deadline && start && new Date(toIso(f.deadline, '23:59')) > start) e.deadline = 'Registration should close on or before the start date.';

  const fee = int(f.feeRwf);
  if (fee === null || fee > 500000) e.feeRwf = 'Enter the fee in RWF as a whole number. Use 0 for a free event.';
  const cap = int(f.capacity);
  if (cap === null || cap < 1 || cap > 5000) e.capacity = 'Enter how many athletes you can take, from 1 to 5000.';
  const min = int(f.minAge);
  const max = int(f.maxAge);
  if (min === null || min < MIN_EVENT_AGE || min > MAX_EVENT_AGE) e.minAge = `Minimum age should be ${MIN_EVENT_AGE} to ${MAX_EVENT_AGE}.`;
  if (max === null || max < MIN_EVENT_AGE || max > MAX_EVENT_AGE) e.maxAge = `Maximum age should be ${MIN_EVENT_AGE} to ${MAX_EVENT_AGE}.`;
  if (min !== null && max !== null && !e.minAge && !e.maxAge && min > max) e.maxAge = 'Maximum age cannot be lower than the minimum.';

  if (!f.host.trim()) e.host = 'Enter the academy, club or organiser hosting this.';
  if (!f.province) e.province = 'Choose a province.';
  else if (!f.district) e.district = 'Choose a district.';
  if (f.venue.trim().length < 3 && (f.lat === null || f.lng === null)) e.venue = 'Enter a venue name or select a location on the map.';
  if ((f.lat === null) !== (f.lng === null)) e.pin = 'Choose a complete map location, or clear the pin to use the manually entered venue.';
  else if (f.lat !== null && f.lng !== null && (f.lat < RW.latMin || f.lat > RW.latMax || f.lng < RW.lngMin || f.lng > RW.lngMax)) e.pin = 'The pin is outside Rwanda. Move it onto the venue.';
  return e;
}

/** Shape that will be sent to POST /api/v1/events (matches the Event model). */
export function toEventPayload(f: EventForm) {
  return {
    type: f.type,
    visibility: f.visibility,
    sport: f.sport,
    title: f.title.trim(),
    description: f.description.trim(),
    startsAt: toIso(f.startDate, f.startTime),
    endsAt: toIso(f.endDate, f.endTime),
    registrationDeadline: f.deadline ? toIso(f.deadline, '23:59') : undefined,
    feeRwf: Number(f.feeRwf),
    capacity: Number(f.capacity),
    minAge: Number(f.minAge),
    maxAge: Number(f.maxAge),
    gender: f.gender || undefined,
    hostName: f.host.trim(),
    location: { province: f.province, district: f.district, sector: f.sector || undefined },
    venueName: f.venue.trim(),
    lat: f.lat,
    lng: f.lng,
    organizationSlug: f.organizationSlug || undefined,
    opponentOrganizationSlug: f.type === 'MATCH' ? f.opponentOrganizationSlug || undefined : undefined,
    registrarIds: f.type === 'MATCH' ? f.registrarIds : undefined,
    lineups: f.type === 'MATCH' ? f.lineups.map((lineup) => ({ ...lineup, jerseyNumber: Number(lineup.jerseyNumber) })) : undefined,
  };
}
