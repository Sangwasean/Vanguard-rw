import { API_BASE_URL, request } from './auth';
import type { SportKey } from './types';

/* Video highlights on a portfolio: YouTube or Vimeo only, approved by the family. */

const V1 = `${API_BASE_URL}/api/v1`;

export interface Highlight {
  id: string;
  title: string;
  description: string | null;
  sport: SportKey;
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

export async function addHighlight(token: string, slug: string, input: { url: string; title: string; description?: string; sport: SportKey }): Promise<Highlight> {
  const { data } = await request<{ data: Highlight }>(`${V1}/athletes/${encodeURIComponent(slug)}/highlights`, input, token);
  return data;
}

export async function decideHighlight(token: string, id: string, decision: 'approve' | 'reject'): Promise<Highlight> {
  const { data } = await request<{ data: Highlight }>(`${V1}/highlights/${encodeURIComponent(id)}/${decision}`, {}, token);
  return data;
}

export async function deleteHighlight(token: string, id: string): Promise<void> {
  await request(`${V1}/highlights/${encodeURIComponent(id)}`, undefined, token, 'DELETE');
}
