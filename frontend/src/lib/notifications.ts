import type { RoleKey } from './session';
import { formatDate } from './utils';

export type NotifCategory = 'requests' | 'events' | 'messages' | 'account';
export type Channel = 'sms' | 'email';

export type NotifKind =
  | 'CONTACT_REQUEST' | 'REQUEST_APPROVED' | 'TRIAL_INVITE' | 'TRIAL_RESPONSE' | 'ROSTER_CONFIRM'
  | 'EVENT_REMINDER' | 'REGISTRATION_CONFIRMED' | 'REGISTRATION_NEW' | 'EVENT_FULL'
  | 'NEW_MESSAGE'
  | 'VERIFICATION_APPROVED' | 'SCOUT_APPROVED' | 'ID_QUEUE' | 'REPORT_OPEN' | 'SCOUT_APPROVAL';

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
  CONTACT_REQUEST: 'requests', REQUEST_APPROVED: 'requests', TRIAL_INVITE: 'requests', TRIAL_RESPONSE: 'requests', ROSTER_CONFIRM: 'requests',
  EVENT_REMINDER: 'events', REGISTRATION_CONFIRMED: 'events', REGISTRATION_NEW: 'events', EVENT_FULL: 'events',
  NEW_MESSAGE: 'messages',
  VERIFICATION_APPROVED: 'account', SCOUT_APPROVED: 'account', ID_QUEUE: 'account', REPORT_OPEN: 'account', SCOUT_APPROVAL: 'account',
};

export const CATEGORY_LABEL: Record<NotifCategory, { title: string; hint: string }> = {
  requests: { title: 'Requests and invites', hint: 'Contact requests, trial invites, roster confirmations' },
  events: { title: 'Events', hint: 'Reminders, registrations, full events' },
  messages: { title: 'Messages', hint: 'New chat messages' },
  account: { title: 'Account and safety', hint: 'ID checks, approvals, reports' },
};

export type Prefs = Record<NotifCategory, Record<Channel, boolean>>;

export const DEFAULT_PREFS: Prefs = {
  requests: { sms: true, email: true },
  events: { sms: true, email: false },
  messages: { sms: false, email: false },
  account: { sms: false, email: true },
};

export interface Stored { read: Record<string, string>; removed: string[]; extra: Notification[] }
export const EMPTY_STORED: Stored = { read: {}, removed: [], extra: [] };

type Seed = { kind: NotifKind; title: string; body: string; href?: string; minsAgo: number; read?: boolean };

// Fictional sample notifications. In production these are created by the server (see the trigger list in the docs).
const SEEDS: Record<RoleKey, Seed[]> = {
  GUARDIAN: [
    { kind: 'CONTACT_REQUEST', title: 'New request to contact Aline', body: 'Diane Uwimana from Rwanda Netball Federation wants to message Aline. Nothing is shared until you approve.', href: '/dashboard', minsAgo: 12 },
    { kind: 'TRIAL_INVITE', title: 'Trial invite for Aline', body: 'Kimironko Netball Academy invited Aline to the Musanze netball camp on 12 December.', href: '/dashboard', minsAgo: 130 },
    { kind: 'EVENT_REMINDER', title: 'David\'s swim time trials are in 3 days', body: 'Kicukiro swim time trials, 28 November, 07:30. Your QR pass is ready on this phone.', href: '/me/passes', minsAgo: 330 },
    { kind: 'NEW_MESSAGE', title: 'New message about Aline', body: 'Scout Diane Uwimana: "Can we talk about the national camp?"', href: '/inbox', minsAgo: 1560, read: true },
    { kind: 'VERIFICATION_APPROVED', title: 'Aline\'s ID is verified', body: 'The verified badge now shows on her portfolio.', href: '/athletes/aline-uwase', minsAgo: 1700, read: true },
    { kind: 'REGISTRATION_CONFIRMED', title: 'David is registered', body: 'Kicukiro swim time trials. Show the QR pass at the gate.', href: '/me/passes', minsAgo: 4300, read: true },
  ],
  SCOUT: [
    { kind: 'REQUEST_APPROVED', title: 'Request approved', body: 'Alphonse Habimana approved your request to contact Jean Claude Habimana. You can message now, and the guardian is copied.', href: '/inbox', minsAgo: 20 },
    { kind: 'TRIAL_RESPONSE', title: 'Trial invite accepted', body: 'Marie Uwase accepted your trial invite for Aline Uwase.', href: '/dashboard', minsAgo: 210 },
    { kind: 'NEW_MESSAGE', title: 'New message from a guardian', body: 'Alphonse Habimana: "Which date is the tryout?"', href: '/inbox', minsAgo: 330 },
    { kind: 'EVENT_REMINDER', title: 'Tryout you are attending is in 3 weeks', body: 'Kigali U-17 open tryout, 7 November, Remera Community Pitch.', href: '/events/e-kigali-soccer', minsAgo: 1500, read: true },
    { kind: 'SCOUT_APPROVED', title: 'Your credentials are verified', body: 'You can now request contact and send trial invites.', href: '/dashboard', minsAgo: 4000, read: true },
  ],
  ORG_ADMIN: [
    { kind: 'ROSTER_CONFIRM', title: 'Guardian confirmed a roster spot', body: 'Aimee Ishimwe\'s guardian confirmed she is part of Kicukiro Aquatics.', href: '/dashboard', minsAgo: 45 },
    { kind: 'REGISTRATION_NEW', title: '3 new registrations', body: 'Kicukiro swim time trials now has 37 of 80 spots taken.', href: '/events/e-kicukiro-swim', minsAgo: 160 },
    { kind: 'VERIFICATION_APPROVED', title: 'Your club is verified', body: 'The verified organisation badge now shows on your page.', href: '/dashboard', minsAgo: 2900, read: true },
  ],
  EVENT_ORGANIZER: [
    { kind: 'EVENT_FULL', title: 'Musanze netball camp is full', body: 'All 50 spots are taken. New sign-ups join the waitlist.', href: '/events/e-musanze-netball', minsAgo: 35 },
    { kind: 'REGISTRATION_NEW', title: '12 new registrations today', body: 'Kigali U-17 open tryout now has 96 of 120 spots taken.', href: '/events/e-kigali-soccer', minsAgo: 180 },
    { kind: 'EVENT_REMINDER', title: 'Check-in opens for your tryout soon', body: 'Kigali U-17 open tryout starts 7 November. Open the check-in screen on the day.', href: '/events/e-kigali-soccer/checkin', minsAgo: 1400, read: true },
  ],
  SUPER_ADMIN: [
    { kind: 'ID_QUEUE', title: '3 ID checks waiting', body: 'One has a date of birth that does not match the document.', href: '/admin/verifications', minsAgo: 8 },
    { kind: 'REPORT_OPEN', title: '2 reports need a decision', body: 'One may be a scam message aimed at a young athlete.', href: '/dashboard', minsAgo: 95 },
    { kind: 'SCOUT_APPROVAL', title: '2 scouts waiting for approval', body: 'They cannot message athletes until you review their documents.', href: '/dashboard', minsAgo: 600, read: true },
  ],
};

export function seedNotifications(role: RoleKey, now: number): Notification[] {
  return SEEDS[role].map((s, i) => {
    const createdAt = new Date(now - s.minsAgo * 60000).toISOString();
    return { id: `${role.toLowerCase()}-${i + 1}`, kind: s.kind, title: s.title, body: s.body, href: s.href, createdAt, readAt: s.read ? createdAt : null };
  });
}

const DEMO: Record<RoleKey, Omit<Seed, 'minsAgo'>[]> = {
  GUARDIAN: [
    { kind: 'CONTACT_REQUEST', title: 'New request to contact David', body: 'Coach Patrick Habyarimana from Remera Football Academy wants to message David.', href: '/dashboard' },
    { kind: 'NEW_MESSAGE', title: 'New message about Aline', body: 'Coach Jean Bosco: "Training starts at 4 pm on Saturday."', href: '/inbox' },
  ],
  SCOUT: [
    { kind: 'REQUEST_APPROVED', title: 'Request approved', body: 'A guardian approved your request to contact Eric Niyonzima.', href: '/inbox' },
    { kind: 'NEW_MESSAGE', title: 'New message from a guardian', body: 'Marie Uwase: "Thank you for the invite."', href: '/inbox' },
  ],
  ORG_ADMIN: [
    { kind: 'REGISTRATION_NEW', title: '2 new registrations', body: 'Kicukiro swim time trials now has 39 of 80 spots taken.', href: '/events/e-kicukiro-swim' },
  ],
  EVENT_ORGANIZER: [
    { kind: 'REGISTRATION_NEW', title: '5 new registrations', body: 'Lake Kivu youth volleyball tournament now has 137 of 200 spots taken.', href: '/events/e-rubavu-volley' },
  ],
  SUPER_ADMIN: [
    { kind: 'REPORT_OPEN', title: 'New report', body: 'A comment was reported for asking a minor for a phone number.', href: '/dashboard' },
  ],
};

export function demoNotification(role: RoleKey, n: number): Notification {
  const list = DEMO[role];
  const s = list[n % list.length];
  return { id: `demo-${Date.now()}-${n}`, kind: s.kind, title: s.title, body: s.body, href: s.href, createdAt: new Date().toISOString(), readAt: null };
}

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