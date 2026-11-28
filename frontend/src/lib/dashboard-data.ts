import { ATHLETES, EVENTS, VERIFICATIONS } from './mock-data';
import type { Athlete, EventItem, VerificationItem } from './types';

// All names below are fictional sample data.

export interface ContactRequest { id: string; scoutName: string; scoutOrg: string; athleteName: string; message: string; sentAt: string }
export interface TrialInviteItem { id: string; from: string; athleteName: string; eventTitle: string; date: string; venue: string }
export interface SentRequest { id: string; athleteName: string; status: 'PENDING' | 'APPROVED' | 'DENIED'; sentAt: string }
export interface SavedSearch { id: string; name: string; href: string; matches: number }
export interface RosterRow { id: string; name: string; ageGroup: string; sport: string; verified: boolean; guardianConfirmed: boolean; slug?: string }
export interface Announcement { id: string; body: string; date: string }
export interface RecentRegistration { id: string; athlete: string; eventTitle: string; status: 'CONFIRMED' | 'WAITLISTED' | 'PENDING'; at: string }
export interface ScoutApproval { id: string; name: string; org: string; document: string; submittedAt: string }
export interface ReportItem { id: string; target: string; excerpt: string; reason: string; reporter: string; at: string }

export interface DashboardData {
  athletes: Athlete[];
  events: EventItem[];
  verifications: VerificationItem[];
  guardian: { childIds: string[]; requests: ContactRequest[]; invites: TrialInviteItem[]; registrations: { athlete: string; eventId: string }[] };
  scout: { shortlistIds: string[]; recentIds: string[]; searches: SavedSearch[]; sent: SentRequest[]; trialsSent: number };
  org: { name: string; roster: RosterRow[]; announcements: Announcement[]; hostedEventIds: string[] };
  organizer: { eventIds: string[]; recent: RecentRegistration[] };
  admin: { scoutApprovals: ScoutApproval[]; reports: ReportItem[]; usersTotal: number };
}

/**
 * Replace this with real calls (GET /me/dashboard) when the backend is ready.
 * One function keeps the dashboard to a single request.
 */
export async function getDashboardData(): Promise<DashboardData> {
  return {
    athletes: ATHLETES,
    events: EVENTS,
    verifications: VERIFICATIONS,
    guardian: {
      childIds: ['a-aline', 'a-david'],
      requests: [
        { id: 'r1', scoutName: 'Diane Uwimana', scoutOrg: 'Rwanda Netball Federation', athleteName: 'Aline Uwase', message: 'We would like to talk about the national under-18 camp in December.', sentAt: '2026-10-13T09:30:00+02:00' },
        { id: 'r2', scoutName: 'Patrick Habyarimana', scoutOrg: 'Remera Football Academy', athleteName: 'David Mugisha', message: 'Interested in a conversation about our swim squad.', sentAt: '2026-10-12T16:10:00+02:00' },
      ],
      invites: [
        { id: 'i1', from: 'Kimironko Netball Academy', athleteName: 'Aline Uwase', eventTitle: 'Musanze netball camp', date: '2026-12-12T09:00:00+02:00', venue: 'Muhoza Sports Ground' },
      ],
      registrations: [
        { athlete: 'Aline Uwase', eventId: 'e-musanze-netball' },
        { athlete: 'David Mugisha', eventId: 'e-kicukiro-swim' },
      ],
    },
    scout: {
      shortlistIds: ['a-eric', 'a-jean', 'a-patrick'],
      recentIds: ['a-eric', 'a-grace', 'a-jean', 'a-patrick'],
      searches: [
        { id: 's1', name: 'Basketball, Southern Province, 190 cm and taller', href: '/scout?sport=BASKETBALL', matches: 1 },
        { id: 's2', name: 'Soccer, ages 14 to 16, verified', href: '/scout?sport=SOCCER', matches: 1 },
        { id: 's3', name: 'Handball, Western Province', href: '/scout?sport=HANDBALL', matches: 1 },
      ],
      sent: [
        { id: 'sr1', athleteName: 'Jean Claude Habimana', status: 'APPROVED', sentAt: '2026-10-10T10:00:00+02:00' },
        { id: 'sr2', athleteName: 'Eric Niyonzima', status: 'PENDING', sentAt: '2026-10-14T08:45:00+02:00' },
        { id: 'sr3', athleteName: 'Patrick Nsengiyumva', status: 'PENDING', sentAt: '2026-10-14T09:05:00+02:00' },
      ],
      trialsSent: 2,
    },
    org: {
      name: 'Kicukiro Aquatics',
      hostedEventIds: ['e-kicukiro-swim'],
      roster: [
        { id: 'ro1', name: 'David Mugisha', ageGroup: 'U15', sport: 'Swimming', verified: true, guardianConfirmed: true, slug: 'david-mugisha' },
        { id: 'ro2', name: 'Sandra Uwimana', ageGroup: 'U17', sport: 'Swimming', verified: true, guardianConfirmed: true },
        { id: 'ro3', name: 'Kevin Mugabo', ageGroup: 'U13', sport: 'Swimming', verified: false, guardianConfirmed: false },
        { id: 'ro4', name: 'Aimee Ishimwe', ageGroup: 'U15', sport: 'Swimming', verified: false, guardianConfirmed: true },
      ],
      announcements: [
        { id: 'an1', body: 'Time trials are open for registration. Swimmers aged 10 to 18 can sign up from their phone.', date: '2026-10-12T09:15:00+02:00' },
      ],
    },
    organizer: {
      eventIds: ['e-kigali-soccer', 'e-rubavu-volley', 'e-musanze-netball'],
      recent: [
        { id: 'rg1', athlete: 'Olivier Hakizimana', eventTitle: 'Kigali U-17 open tryout', status: 'CONFIRMED', at: '2026-10-15T07:50:00+02:00' },
        { id: 'rg2', athlete: 'Yvonne Uwera', eventTitle: 'Musanze netball camp', status: 'WAITLISTED', at: '2026-10-15T07:12:00+02:00' },
        { id: 'rg3', athlete: 'Samuel Nkurunziza', eventTitle: 'Lake Kivu youth volleyball tournament', status: 'CONFIRMED', at: '2026-10-14T20:30:00+02:00' },
        { id: 'rg4', athlete: 'Beata Mukashema', eventTitle: 'Kigali U-17 open tryout', status: 'PENDING', at: '2026-10-14T18:05:00+02:00' },
      ],
    },
    admin: {
      usersTotal: 1284,
      scoutApprovals: [
        { id: 'sa1', name: 'Jean Bosco Nsabimana', org: 'Huye Hoops Club', document: 'Coaching licence', submittedAt: '2026-10-14T11:00:00+02:00' },
        { id: 'sa2', name: 'Chantal Mukamusoni', org: 'Independent scout', document: 'Club letter', submittedAt: '2026-10-13T14:20:00+02:00' },
      ],
      reports: [
        { id: 'rp1', target: 'Comment on a post', excerpt: 'Send me your phone number and I can get you a trial abroad.', reason: 'Possible grooming or scam', reporter: 'Marie Uwase', at: '2026-10-14T19:40:00+02:00' },
        { id: 'rp2', target: 'Post', excerpt: 'Highlights from the weekend final.', reason: 'Video may not belong to this athlete', reporter: 'Coach Eric', at: '2026-10-13T08:10:00+02:00' },
      ],
    },
  };
}

/** How complete an athlete profile is, with a plain list of what is missing. */
export function profileCompleteness(a: Athlete): { pct: number; missing: string[] } {
  const checks: [boolean, string][] = [
    [a.bio.trim().length >= 20, 'Add a short bio'],
    [!!a.heightCm, 'Add height'],
    [(a.sports[0] ? Object.keys(a.sports[0].attributes).length : 0) >= 3, 'Add more stats'],
    [a.clips.length > 0, 'Add a highlight video'],
    [a.milestones.length > 0, 'Add a milestone'],
    [a.verified, 'Verify the ID'],
  ];
  const done = checks.filter(([ok]) => ok).length;
  return { pct: Math.round((done / checks.length) * 100), missing: checks.filter(([ok]) => !ok).map(([, m]) => m) };
}
