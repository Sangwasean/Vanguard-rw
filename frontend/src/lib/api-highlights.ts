import { API_BASE_URL, request } from './auth';
import type { SportKey } from './types';

/* Video highlights on a portfolio: YouTube or Vimeo only, approved by the family. */

const V1 = `${API_BASE_URL}/api/v1`;

export const CLIP_CATEGORIES = {
  REEL: 'Personal highlight reel',
  MATCH: 'Match highlight',
  FULL_MATCH: 'Full match recording',
  TRAINING: 'Training video',
  VERIFIED: 'Verified performance clip',
} as const;

export interface HighlightInput {
  url: string;
  title: string;
  description?: string;
  sport: SportKey;
  category?: keyof typeof CLIP_CATEGORIES;
  position?: string;
  start_seconds?: number;
  event_id?: string;
  action_id?: string;
}

export interface HighlightMatch {
  id: string;
  title: string;
  sport: SportKey;
  date: string | null;
  actions: { id: string; type: string; period: number; secondsRemaining: number | null }[];
}

export interface Highlight {
  id: string;
  title: string;
  description: string | null;
  sport: SportKey;
  category: keyof typeof CLIP_CATEGORIES | null;
  athlete: { slug: string; name: string };
  position: string | null;
  play: { id: string; type: string } | null;
  competition: { slug: string; name: string } | null;
  provider: 'YOUTUBE' | 'VIMEO';
  embedUrl: string;
  startSeconds: number | null;
  status: 'AWAITING_FAMILY' | 'PUBLISHED' | 'REJECTED';
  event: { id: string; title: string } | null;
  addedBy: string | null;
  mine: boolean;
  canDelete: boolean;
  createdAt: string;
}

/** The only players the portfolio embeds, whatever the API returns. */
export const isTrustedEmbed = (url: string) => url.startsWith('https://www.youtube-nocookie.com/embed/') || url.startsWith('https://player.vimeo.com/video/');

export async function getHighlights(token: string, slug: string): Promise<{ highlights: Highlight[]; canAdd: boolean; canDecide: boolean }> {
  const { data, meta } = await request<{ data: Highlight[]; meta: { canAdd: boolean; canDecide: boolean } }>(`${V1}/athletes/${encodeURIComponent(slug)}/highlights`, undefined, token);
  return { highlights: data, ...meta };
}

export async function addHighlight(token: string, slug: string, input: HighlightInput): Promise<Highlight> {
  const { data } = await request<{ data: Highlight }>(`${V1}/athletes/${encodeURIComponent(slug)}/highlights`, { ...input }, token);
  return data;
}

export async function highlightMatches(token: string, slug: string): Promise<HighlightMatch[]> {
  const { data } = await request<{ data: HighlightMatch[] }>(`${V1}/athletes/${encodeURIComponent(slug)}/highlight-matches`, undefined, token);
  return data;
}

export function scoutVideos(token: string, query: URLSearchParams) {
  return request<{ data: Highlight[]; meta: { current_page: number; last_page: number } }>(`${V1}/scout/videos?${query}`, undefined, token);
}

export async function decideHighlight(token: string, id: string, decision: 'approve' | 'reject'): Promise<Highlight> {
  const { data } = await request<{ data: Highlight }>(`${V1}/highlights/${encodeURIComponent(id)}/${decision}`, {}, token);
  return data;
}

export async function deleteHighlight(token: string, id: string): Promise<void> {
  await request(`${V1}/highlights/${encodeURIComponent(id)}`, undefined, token, 'DELETE');
}
