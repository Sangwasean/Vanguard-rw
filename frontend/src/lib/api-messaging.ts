import { API_BASE_URL, request } from './auth';
import type { AthleteProfile, ChatMessage, Conversation } from './types';

/* Guardian-approved contact requests and conversations (backend/routes/api/messaging.php). */

const V1 = `${API_BASE_URL}/api/v1`;

export type ContactRequestStatus = 'PENDING' | 'APPROVED' | 'DENIED';
export type TrialResponse = 'ACCEPTED' | 'DECLINED';

export interface TrialInvite {
  eventTitle: string;
  /** ISO 8601 date-time */
  startsAt: string;
  venue: string;
}

export interface ContactRequestItem {
  id: string;
  status: ContactRequestStatus;
  message: string;
  trial: TrialInvite | null;
  athlete: AthleteProfile;
  requester: { id: string; name: string; role: string | null; verified: boolean };
  /** Null when the viewer is the guardian. Requesters only ever get the guardian's first name. */
  guardian: { id: string; name: string } | null;
  recipientIsAthlete: boolean;
  conversationId: string | null;
  sentAt: string;
  decidedAt: string | null;
}

export interface ConversationSummary {
  id: string;
  viewerRole: 'guardian' | 'requester';
  with: { id: string; name: string; role: string | null; verified: boolean };
  guardianName: string;
  recipientIsAthlete: boolean;
  athlete: { slug: string; name: string };
  closed: boolean;
  closedByMe: boolean;
  unread: number;
  lastMessage: { body: string | null; isTrial: boolean; sentAt: string } | null;
  lastMessageAt: string | null;
}

export interface ApiMessage {
  id: string;
  fromMe: boolean;
  senderRole: 'guardian' | 'requester';
  body: string | null;
  trial: (TrialInvite & { response: TrialResponse | null }) | null;
  sentAt: string;
}

export function requestContact(
  token: string,
  athleteSlug: string,
  payload: { message: string; trial?: TrialInvite },
): Promise<{ data: ContactRequestItem }> {
  return request(`${V1}/athletes/${encodeURIComponent(athleteSlug)}/contact-requests`, { ...payload }, token);
}

export async function getContactRequests(token: string, box: 'received' | 'sent' = 'received'): Promise<ContactRequestItem[]> {
  const { data } = await request<{ data: ContactRequestItem[] }>(`${V1}/contact-requests?box=${box}`, undefined, token);
  return data;
}

export async function decideContactRequest(token: string, id: string, decision: 'approve' | 'deny'): Promise<ContactRequestItem> {
  const { data } = await request<{ data: ContactRequestItem }>(`${V1}/contact-requests/${id}/decision`, { decision }, token);
  return data;
}

export async function getConversations(token: string): Promise<ConversationSummary[]> {
  const { data } = await request<{ data: ConversationSummary[] }>(`${V1}/conversations`, undefined, token);
  return data;
}

export async function getMessages(token: string, conversationId: string): Promise<ApiMessage[]> {
  const { data } = await request<{ data: ApiMessage[] }>(`${V1}/conversations/${conversationId}/messages`, undefined, token);
  return data;
}

export async function sendMessage(
  token: string,
  conversationId: string,
  payload: { body?: string; trial?: TrialInvite },
): Promise<ApiMessage> {
  const { data } = await request<{ data: ApiMessage }>(`${V1}/conversations/${conversationId}/messages`, { ...payload }, token);
  return data;
}

export async function respondToTrial(token: string, conversationId: string, messageId: string, accepted: boolean): Promise<ApiMessage> {
  const { data } = await request<{ data: ApiMessage }>(
    `${V1}/conversations/${conversationId}/messages/${messageId}/trial-response`,
    { accepted },
    token,
  );
  return data;
}

export async function markConversationRead(token: string, conversationId: string): Promise<void> {
  await request(`${V1}/conversations/${conversationId}/read`, undefined, token, 'POST');
}

export async function closeConversation(token: string, conversationId: string): Promise<void> {
  await request(`${V1}/conversations/${conversationId}/close`, undefined, token, 'POST');
}

/* ---------- Mapping onto the chat UI types ---------- */

/** A chat message with the trial answer the live API adds. */
export type ShellMessage = Omit<ChatMessage, 'template'> & {
  template?: NonNullable<ChatMessage['template']> & { response?: TrialResponse | null };
};

/** A conversation as the chat UI renders it, plus live-only flags. */
export type ShellConversation = Omit<Conversation, 'messages'> & {
  messages: ShellMessage[];
  closed?: boolean;
  unread?: number;
  /** The requester may send trial invites; the guardian answers them. */
  canSendTrial?: boolean;
  /** The viewer is the guardian, so trial invites from the other side can be answered. */
  canAnswerTrials?: boolean;
  lastPreview?: string;
};

const ROLE_NAMES: Record<string, string> = {
  SCOUT: 'Scout or coach',
  ORG_ADMIN: 'Academy or club',
  SUPER_ADMIN: 'Vanguard team',
  GUARDIAN: 'Guardian',
};

export function toShellConversation(summary: ConversationSummary, messages: ApiMessage[] = []): ShellConversation {
  const viewerIsGuardian = summary.viewerRole === 'guardian';
  const last = summary.lastMessage;
  return {
    id: summary.id,
    withName: summary.with.name,
    withRole: viewerIsGuardian
      ? ROLE_NAMES[summary.with.role ?? ''] ?? 'Vanguard member'
      : summary.recipientIsAthlete ? 'Athlete' : `Guardian of ${summary.athlete.name}`,
    verified: summary.with.verified,
    aboutAthlete: summary.athlete.name,
    guardianName: viewerIsGuardian || summary.recipientIsAthlete ? undefined : summary.guardianName,
    messages: messages.map((message) => toShellMessage(message, summary)),
    closed: summary.closed,
    unread: summary.unread,
    canSendTrial: !viewerIsGuardian && !summary.closed,
    canAnswerTrials: viewerIsGuardian && !summary.closed,
    lastPreview: last ? last.body ?? (last.isTrial ? 'Trial invite' : '') : 'No messages yet',
  };
}

function toShellMessage(message: ApiMessage, summary: ConversationSummary): ShellMessage {
  const from: ChatMessage['from'] = message.fromMe ? 'me' : message.senderRole === 'guardian' ? 'guardian' : 'them';
  const senderName = message.fromMe
    ? 'You'
    : message.senderRole === 'guardian'
      ? summary.recipientIsAthlete ? summary.with.name : `${summary.guardianName} (guardian)`
      : summary.with.name;
  return {
    id: message.id,
    from,
    senderName,
    body: message.body ?? undefined,
    template: message.trial
      ? { kind: 'TRIAL_REQUEST', eventTitle: message.trial.eventTitle, date: message.trial.startsAt, venue: message.trial.venue, response: message.trial.response }
      : undefined,
    sentAt: message.sentAt,
  };
}
