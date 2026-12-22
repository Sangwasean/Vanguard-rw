import { API_BASE_URL, request } from './auth';
import type { EvaluationAttribute } from './api-evaluations';
import type { SportKey } from './types';

/* The athlete development dashboard: match rating trend, form, evaluation progress and development plans. */

const V1 = `${API_BASE_URL}/api/v1`;

export type GoalStatus = 'OPEN' | 'ACHIEVED' | 'MISSED';
export type PlanStatus = 'ACTIVE' | 'COMPLETED' | 'ARCHIVED';

export interface DevelopmentGoal {
  id: string;
  title: string;
  statKey: string | null;
  statLabel: string | null;
  better: 'higher' | 'lower' | null;
  targetValue: number | null;
  baselineValue: number | null;
  currentValue: number | null;
  progress: number | null;
  targetMet: boolean;
  dueOn: string | null;
  status: GoalStatus;
  achievedAt: string | null;
  coachComment: string | null;
}

export interface DevelopmentPlan {
  id: string;
  sport: SportKey;
  title: string;
  focus: string | null;
  startsOn: string;
  endsOn: string | null;
  status: PlanStatus;
  author: string | null;
  organization: string;
  gamesSinceStart: number;
  goals: DevelopmentGoal[];
}

export interface Development {
  rankingHistory: { month: string; national_rank: number; district_rank: number | null; rating: number }[];
  achievements: { title: string; context: string; href: string }[];
  sport: SportKey;
  sports: SportKey[];
  hasGameBoards: boolean;
  games: number;
  opportunities: {
    events: { id: string; title: string; startsAt: string; venue: string }[];
    trials: { id: string; title: string; startsAt: string; venue: string; status: 'ACCEPTED' | null }[];
  } | null;
  ratingTrend: { eventId: string; playedAt: string | null; opponent: string; rating: number | null }[];
  form: { games: number; averageRating: number | null; previousAverageRating: number | null; change: number | null };
  evaluations: { trend: { date: string; overall: number }[]; attributes: { key: EvaluationAttribute; first: number; latest: number }[] };
  plans: DevelopmentPlan[];
  goalStats: { key: string; label: string; better: 'higher' | 'lower' }[];
}

export async function getDevelopment(token: string, slug: string, sport?: SportKey): Promise<{ development: Development; canManage: boolean }> {
  const query = sport ? `?sport=${sport}` : '';
  const { data, meta } = await request<{ data: Development; meta: { canManage: boolean } }>(`${V1}/athletes/${encodeURIComponent(slug)}/development${query}`, undefined, token);
  return { development: data, canManage: meta.canManage };
}

export async function createPlan(token: string, slug: string, input: { sport: SportKey; title: string; focus?: string; starts_on: string; ends_on?: string }): Promise<DevelopmentPlan> {
  const { data } = await request<{ data: DevelopmentPlan }>(`${V1}/athletes/${encodeURIComponent(slug)}/development-plans`, input, token);
  return data;
}

export async function updatePlan(token: string, id: string, changes: { status?: PlanStatus }): Promise<DevelopmentPlan> {
  const { data } = await request<{ data: DevelopmentPlan }>(`${V1}/development-plans/${encodeURIComponent(id)}`, changes, token, 'PATCH');
  return data;
}

export async function addGoal(token: string, planId: string, input: { title: string; stat_key?: string | null; target_value?: number | null; due_on?: string | null }): Promise<DevelopmentPlan> {
  const { data } = await request<{ data: DevelopmentPlan }>(`${V1}/development-plans/${encodeURIComponent(planId)}/goals`, input, token);
  return data;
}

export async function updateGoal(token: string, id: string, changes: { status?: GoalStatus; coach_comment?: string | null }): Promise<DevelopmentPlan> {
  const { data } = await request<{ data: DevelopmentPlan }>(`${V1}/development-goals/${encodeURIComponent(id)}`, changes, token, 'PATCH');
  return data;
}
