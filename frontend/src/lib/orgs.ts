import type { Athlete, EventItem, SportKey } from './types';

export type OrgType = 'ACADEMY' | 'CLUB' | 'FEDERATION' | 'SCHOOL';

export const ORG_TYPE_LABEL: Record<OrgType, string> = {
  ACADEMY: 'Academy', CLUB: 'Club', FEDERATION: 'Federation or association', SCHOOL: 'School',
};

export interface Org {
  slug: string;
  name: string;
  type: OrgType;
  sports: SportKey[];
  province: string;
  district: string;
  sector: string;
  verified: boolean;
  founded: number;
  description: string;
  ageGroups: string[];
  schedule: string;
  facilities: string;
  followers: number;
  announcements: { id: string; body: string; date: string }[];
}

export const orgSlug = (name: string) => name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

type Raw = Omit<Org, 'slug'>;

// Fictional sample organisations. Names match the hosts and affiliations used elsewhere in the mock data.
const RAW: Raw[] = [
  {
    name: 'Kicukiro Aquatics', type: 'ACADEMY', sports: ['SWIMMING'], province: 'City of Kigali', district: 'Kicukiro', sector: 'Gikondo',
    verified: true, founded: 2016, followers: 312,
    description: 'A swimming academy for children from age 8. We run morning squads, hold timed trials every quarter and help swimmers reach regional qualifying times.',
    ageGroups: ['U11', 'U13', 'U15', 'U17'], schedule: 'Mon to Sat, 05:30 to 07:30', facilities: '25 m pool, gym room',
    announcements: [{ id: 'a1', body: 'Time trials are open for registration. Swimmers aged 10 to 18 can sign up from their phone.', date: '2026-10-12T09:15:00+02:00' }],
  },
  {
    name: 'Kimironko Netball Academy', type: 'ACADEMY', sports: ['NETBALL'], province: 'City of Kigali', district: 'Gasabo', sector: 'Kimironko',
    verified: true, founded: 2018, followers: 188,
    description: 'Girls\' netball development from beginners to district squad level. Strong focus on shooting technique and footwork.',
    ageGroups: ['U13', 'U15', 'U17'], schedule: 'Tue, Thu 16:00 to 18:00, Sat 09:00', facilities: 'Two outdoor courts',
    announcements: [{ id: 'a2', body: 'Congratulations to our players selected for the District U-17 squad.', date: '2026-10-10T18:00:00+02:00' }],
  },
  {
    name: 'Remera Football Academy', type: 'ACADEMY', sports: ['SOCCER'], province: 'City of Kigali', district: 'Gasabo', sector: 'Remera',
    verified: true, founded: 2012, followers: 540,
    description: 'Youth football academy with age-group teams and an annual open tryout. Coaches are licensed and every player has a development plan.',
    ageGroups: ['U12', 'U14', 'U16', 'U18'], schedule: 'Mon, Wed, Fri 15:30 to 17:30', facilities: 'Full-size grass pitch, floodlights',
    announcements: [{ id: 'a3', body: 'Open tryout on 7 November for players aged 14 to 17. Bring ID and boots.', date: '2026-10-08T08:00:00+02:00' }],
  },
  {
    name: 'Huye Hoops Club', type: 'CLUB', sports: ['BASKETBALL'], province: 'Southern Province', district: 'Huye', sector: 'Ngoma',
    verified: true, founded: 2015, followers: 260,
    description: 'Community basketball club running the Huye Youth League and a development camp each November.',
    ageGroups: ['U14', 'U16', 'U18'], schedule: 'Tue to Thu 16:30 to 18:30', facilities: 'Indoor court, outdoor practice hoops',
    announcements: [{ id: 'a4', body: 'Development camp registration is open. Lunch is included.', date: '2026-10-05T10:00:00+02:00' }],
  },
  {
    name: 'Muhoza Football Academy', type: 'ACADEMY', sports: ['SOCCER'], province: 'Northern Province', district: 'Musanze', sector: 'Muhoza',
    verified: false, founded: 2020, followers: 97,
    description: 'A new academy in Musanze building a pathway for local players. Verification is in progress.',
    ageGroups: ['U13', 'U15'], schedule: 'Mon, Wed 16:00 to 18:00, Sat 08:00', facilities: 'Community pitch',
    announcements: [],
  },
  {
    name: 'Gisenyi Volleyball Club', type: 'CLUB', sports: ['VOLLEYBALL'], province: 'Western Province', district: 'Rubavu', sector: 'Gisenyi',
    verified: true, founded: 2014, followers: 205,
    description: 'Indoor and beach volleyball for girls and boys. Hosts the Lake Kivu youth tournament.',
    ageGroups: ['U15', 'U17', 'U19'], schedule: 'Tue, Thu, Sat 15:00 to 17:30', facilities: 'Beach courts, indoor hall',
    announcements: [{ id: 'a5', body: 'Tournament teams: send your squad list by 14 November.', date: '2026-10-11T12:00:00+02:00' }],
  },
  {
    name: 'Kamembe Handball Club', type: 'CLUB', sports: ['HANDBALL'], province: 'Western Province', district: 'Rusizi', sector: 'Kamembe',
    verified: true, founded: 2017, followers: 143,
    description: 'Handball club with strong junior teams and a goalkeeping programme.',
    ageGroups: ['U14', 'U16', 'U18'], schedule: 'Mon, Wed, Fri 16:00 to 18:00', facilities: 'Sports hall',
    announcements: [{ id: 'a6', body: 'Goalkeeping workshop on 5 December. Free to attend.', date: '2026-10-09T09:00:00+02:00' }],
  },
  {
    name: 'Musanze Netball Association', type: 'FEDERATION', sports: ['NETBALL'], province: 'Northern Province', district: 'Musanze', sector: 'Muhoza',
    verified: true, founded: 2011, followers: 410,
    description: 'Coordinates netball leagues, coaching courses and camps across the Northern Province.',
    ageGroups: ['U15', 'U17', 'Senior'], schedule: 'Office hours, Mon to Fri', facilities: 'Muhoza Sports Ground (shared)',
    announcements: [{ id: 'a7', body: 'The December camp is full. Join the waitlist to be told if a place opens.', date: '2026-10-14T16:00:00+02:00' }],
  },
  {
    name: 'Lake Kivu Youth Sports Association', type: 'FEDERATION', sports: ['VOLLEYBALL', 'BASKETBALL', 'HANDBALL'], province: 'Western Province', district: 'Rubavu', sector: 'Gisenyi',
    verified: true, founded: 2009, followers: 620,
    description: 'Multi-sport association that organises school and club competitions around Lake Kivu.',
    ageGroups: ['U13', 'U15', 'U17'], schedule: 'Office hours, Mon to Fri', facilities: 'Uses partner venues',
    announcements: [],
  },
];

export const ORGS: Org[] = RAW.map((o) => ({ ...o, slug: orgSlug(o.name) }));

/** Replace with GET /orgs and GET /orgs/:slug when the backend is ready. */
export async function getOrgs(): Promise<Org[]> { return ORGS; }
export async function getOrg(slug: string): Promise<Org | undefined> { return ORGS.find((o) => o.slug === slug); }

/** Only athletes whose guardians confirmed the affiliation are listed (that is what `affiliations` holds). */
export const orgRoster = (org: Org, athletes: Athlete[]) => athletes.filter((a) => a.affiliations.includes(org.name));
export const orgEvents = (org: Org, events: EventItem[]) => events.filter((e) => e.host === org.name);