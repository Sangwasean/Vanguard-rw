import { API_BASE_URL, request } from './auth';
import { REPORT_ATTRIBUTES } from './api-recruitment';

export const EVALUATION_ATTRIBUTES = [
  ...REPORT_ATTRIBUTES,
  { key: 'communication', label: 'Communication' },
  { key: 'leadership', label: 'Leadership' },
  { key: 'training_attendance', label: 'Training attendance' },
] as const;
export type EvaluationAttribute = (typeof EVALUATION_ATTRIBUTES)[number]['key'];
import type { SportKey } from './types';

/* Coach evaluations: 1 to 10 scores with the evidence behind each one. */

const V1 = `${API_BASE_URL}/api/v1`;

export interface EvaluationRating { key: EvaluationAttribute; score: number; evidence: string }

export interface PlayerEvaluation {
  id: string;
  sport: SportKey;
  position: string | null;
  evaluatedOn: string;
  period: string | null;
  event: { id: string; title: string } | null;
  ratings: EvaluationRating[];
  overall: number;
  strengths: string | null;
  areasToImprove: string | null;
  summary: string;
  sharedWithScouts: boolean;
  author: { id: string; name: string; avatarUrl: string | null } | null;
  organization: { slug: string; name: string };
  mine: boolean;
  createdAt: string;
}

export interface EvaluationInput {
  sport: SportKey;
  position?: string | null;
  evaluated_on: string;
  period?: string | null;
  ratings: Partial<Record<EvaluationAttribute, { score: number; evidence: string }>>;
  strengths?: string | null;
  areas_to_improve?: string | null;
  summary: string;
  shared_with_scouts: boolean;
}

export const MIN_RATED = 3;

export async function getEvaluations(token: string, athleteSlug: string): Promise<{ evaluations: PlayerEvaluation[]; canWrite: boolean }> {
  const { data, meta } = await request<{ data: PlayerEvaluation[]; meta: { canWrite: boolean } }>(
    `${V1}/athletes/${encodeURIComponent(athleteSlug)}/evaluations`, undefined, token,
  );
  return { evaluations: data, canWrite: meta.canWrite };
}

export async function addEvaluation(token: string, athleteSlug: string, input: EvaluationInput): Promise<PlayerEvaluation> {
  const { data } = await request<{ data: PlayerEvaluation }>(`${V1}/athletes/${encodeURIComponent(athleteSlug)}/evaluations`, { ...input }, token);
  return data;
}

export async function deleteEvaluation(token: string, id: string): Promise<void> {
  await request(`${V1}/evaluations/${encodeURIComponent(id)}`, undefined, token, 'DELETE');
}
