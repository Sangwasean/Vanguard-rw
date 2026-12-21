import { formatDate } from './utils';

export type NotifCategory = 'requests' | 'events' | 'messages' | 'account';

/** Matches App\Enums\NotificationKind on the backend. */
export type NotifKind =
  | 'CONTACT_REQUEST' | 'REQUEST_APPROVED' | 'REQUEST_DENIED' | 'TRIAL_INVITE' | 'TRIAL_RESPONSE'
  | 'ROSTER_INVITE' | 'ROSTER_REQUEST' | 'ROSTER_CONFIRM' | 'ROSTER_DECLINED'
  | 'REGISTRATION_CONFIRMED' | 'REGISTRATION_NEW' | 'EVENT_FULL'
  | 'NEW_MESSAGE' | 'MILESTONE_MENTION'
  | 'VERIFICATION_APPROVED' | 'VERIFICATION_REJECTED' | 'SCOUT_APPROVED' | 'SCOUT_REJECTED' | 'ID_QUEUE' | 'SCOUT_APPROVAL'
  | 'ATHLETE_CLAIM' | 'COACH_APPOINTED' | 'COACH_NOTE' | 'COACH_REQUEST' | 'COACH_REQUEST_DECLINED'
  | 'RECRUITMENT_FOLLOW_UP' | 'PLAYER_EVALUATED' | 'SPOTLIGHT_APPROVAL' | 'SPOTLIGHT_PUBLISHED' | 'DEVELOPMENT_PLAN' | 'HIGHLIGHT_APPROVAL' | 'SAVED_SEARCH_MATCHES';

export interface Notification {
  id: string;
  kind: NotifKind;
  title: string;
  body: string;
  href?: string;
  createdAt: string;
  readAt: string | null;
}

export const KIND_CATEGORY: Record<NotifKind, NotifCategory> = {
  CONTACT_REQUEST: 'requests', REQUEST_APPROVED: 'requests', REQUEST_DENIED: 'requests', TRIAL_INVITE: 'requests', TRIAL_RESPONSE: 'requests',
  ROSTER_INVITE: 'requests', ROSTER_REQUEST: 'requests', ROSTER_CONFIRM: 'requests', ROSTER_DECLINED: 'requests',
  REGISTRATION_CONFIRMED: 'events', REGISTRATION_NEW: 'events', EVENT_FULL: 'events',
  NEW_MESSAGE: 'messages',
  MILESTONE_MENTION: 'messages',
  VERIFICATION_APPROVED: 'account', VERIFICATION_REJECTED: 'account', SCOUT_APPROVED: 'account', SCOUT_REJECTED: 'account',
  ID_QUEUE: 'account', SCOUT_APPROVAL: 'account',
  ATHLETE_CLAIM: 'requests',
  COACH_APPOINTED: 'account',
  COACH_NOTE: 'messages',
  COACH_REQUEST: 'requests',
  COACH_REQUEST_DECLINED: 'requests',
  RECRUITMENT_FOLLOW_UP: 'requests',
  PLAYER_EVALUATED: 'messages',
  SPOTLIGHT_APPROVAL: 'requests',
  SPOTLIGHT_PUBLISHED: 'messages',
  DEVELOPMENT_PLAN: 'messages',
  HIGHLIGHT_APPROVAL: 'requests',
  SAVED_SEARCH_MATCHES: 'requests',
};

export const CATEGORY_LABEL: Record<NotifCategory, { title: string; hint: string }> = {
  requests: { title: 'Requests and invites', hint: 'Contact requests, trial invites, roster confirmations' },
  events: { title: 'Events', hint: 'Registrations and full events' },
  messages: { title: 'Messages', hint: 'New chat messages' },
  account: { title: 'Account and safety', hint: 'ID checks and approvals' },
};

/** Which categories are also emailed. Everything always appears in the app. Stored on the server. */
export type Prefs = Record<NotifCategory, { email: boolean }>;

export function timeAgo(iso: string, now: number): string {
  const m = Math.max(0, Math.floor((now - new Date(iso).getTime()) / 60000));
  if (m < 1) return 'Just now';
  if (m < 60) return `${m} min ago`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h} ${h === 1 ? 'hour' : 'hours'} ago`;
  const d = Math.floor(h / 24);
  if (d < 7) return `${d} ${d === 1 ? 'day' : 'days'} ago`;
  return formatDate(iso);
}

/** YYYY-MM-DD in Kigali time, used to group by day. */
export const dayKey = (iso: string) => new Intl.DateTimeFormat('en-CA', { timeZone: 'Africa/Kigali' }).format(new Date(iso));
