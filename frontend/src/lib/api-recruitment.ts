import { API_BASE_URL, request } from './auth';
import type { SportKey } from './types';

/* A scout's private recruitment pipeline and scouting reports. */

const V1 = `${API_BASE_URL}/api/v1/me`;

/** Values match App\Enums\RecruitmentStage. */
export type RecruitmentStage = 'DISCOVERED' | 'SHORTLISTED' | 'OBSERVING' | 'EVALUATED' | 'TRIAL' | 'SELECTED' | 'NOT_SELECTED';

export const STAGES: { value: RecruitmentStage; label: string }[] = [
  { value: 'DISCOVERED', label: 'Discovered' },
  { value: 'SHORTLISTED', label: 'Shortlisted' },
  { value: 'OBSERVING', label: 'Under observation' },
  { value: 'EVALUATED', label: 'Evaluated' },
  { value: 'TRIAL', label: 'Trial' },
  { value: 'SELECTED', label: 'Selected' },
  { value: 'NOT_SELECTED', label: 'Not selected' },
];

export const stageLabel = (stage: RecruitmentStage) => STAGES.find(s => s.value === stage)?.label ?? stage;

/** The athlete details shown on pipeline cards and reports. */
export interface AthleteSummary {
  id: string;
  slug: string;
  firstName: string;
  lastName: string;
  age: number;
  district: string;
  sport: SportKey | null;
  position: string | null;
  verified: boolean;
}

export interface StageChange {
  from: RecruitmentStage | null;
  to: RecruitmentStage;
  toLabel: string;
  note: string;
  at: string;
}

export interface RecruitmentCase {
  id: string;
  stage: RecruitmentStage;
  stageLabel: string;
  stageChangedAt: string;
  notes: string;
  followUpOn: string | null;
  followUpNote: string;
  followUpDue: boolean;
  canAssign: boolean;
  assignee: string | null;
  createdAt: string;
  athlete: AthleteSummary;
  history?: StageChange[];
}

export interface CaseChanges {
  assignee_email?: string | null;
  stage?: RecruitmentStage;
  stage_note?: string;
  notes?: string | null;
  follow_up_on?: string | null;
  follow_up_note?: string | null;
}

export const listCases = (token: string) =>
  request<{ data: RecruitmentCase[] }>(`${V1}/recruitment`, undefined, token).then(r => r.data);

export const getCase = (token: string, id: string) =>
  request<{ data: RecruitmentCase }>(`${V1}/recruitment/${encodeURIComponent(id)}`, undefined, token).then(r => r.data);

export const addToPipeline = (token: string, athleteId: string, stage?: RecruitmentStage, notes?: string) =>
  request<{ data: RecruitmentCase }>(`${V1}/recruitment`, { athlete_profile_id: Number(athleteId), ...(stage ? { stage } : {}), ...(notes ? { notes } : {}) }, token)
    .then(r => r.data);

export const updateCase = (token: string, id: string, changes: CaseChanges) =>
  request<{ data: RecruitmentCase }>(`${V1}/recruitment/${encodeURIComponent(id)}`, { ...changes }, token, 'PATCH').then(r => r.data);

export const removeCase = (token: string, id: string) =>
  request<void>(`${V1}/recruitment/${encodeURIComponent(id)}`, undefined, token, 'DELETE');

/** Values match ScoutingReport::ATTRIBUTES. */
export const REPORT_ATTRIBUTES = [
  { key: 'technique', label: 'Technique' },
  { key: 'passing', label: 'Passing' },
  { key: 'shooting', label: 'Shooting' },
  { key: 'defending', label: 'Defending' },
  { key: 'physical', label: 'Physical ability' },
  { key: 'speed', label: 'Speed' },
  { key: 'tactical_awareness', label: 'Tactical awareness' },
  { key: 'decision_making', label: 'Decision-making' },
  { key: 'teamwork', label: 'Teamwork' },
  { key: 'discipline', label: 'Discipline' },
] as const;

export type ReportAttribute = (typeof REPORT_ATTRIBUTES)[number]['key'];
export type Recommendation = 'SIGN' | 'TRIAL' | 'MONITOR' | 'NOT_SUITABLE';

export const RECOMMENDATIONS: { value: Recommendation; label: string }[] = [
  { value: 'SIGN', label: 'Sign' },
  { value: 'TRIAL', label: 'Invite to a trial' },
  { value: 'MONITOR', label: 'Keep monitoring' },
  { value: 'NOT_SUITABLE', label: 'Not suitable' },
];

export interface ScoutingReport {
  id: string;
  sport: SportKey;
  position: string | null;
  observedOn: string;
  event: { id: string; title: string } | null;
  ratings: Partial<Record<ReportAttribute, number>>;
  averageRating: number | null;
  strengths: string;
  weaknesses: string;
  summary: string;
  recommendation: Recommendation;
  createdAt: string;
  updatedAt: string;
  athlete: AthleteSummary;
}

export interface ReportInput {
  athlete_profile_id?: number;
  sport: SportKey;
  position: string | null;
  observed_on: string;
  ratings: Partial<Record<ReportAttribute, number>>;
  strengths: string;
  weaknesses: string;
  summary: string;
  recommendation: Recommendation;
}

export const listReports = (token: string, athleteId?: string) =>
  request<{ data: ScoutingReport[] }>(`${V1}/scouting-reports${athleteId ? `?athlete=${encodeURIComponent(athleteId)}` : ''}`, undefined, token)
    .then(r => r.data);

export const getReport = (token: string, id: string) =>
  request<{ data: ScoutingReport }>(`${V1}/scouting-reports/${encodeURIComponent(id)}`, undefined, token).then(r => r.data);

export const saveReport = (token: string, input: ReportInput, id?: string) =>
  request<{ data: ScoutingReport }>(
    `${V1}/scouting-reports${id ? `/${encodeURIComponent(id)}` : ''}`,
    { ...input },
    token,
    id ? 'PATCH' : 'POST',
  ).then(r => r.data);

export const deleteReport = (token: string, id: string) =>
  request<void>(`${V1}/scouting-reports/${encodeURIComponent(id)}`, undefined, token, 'DELETE');
