export type SportKey =
  | 'SOCCER' | 'BASKETBALL' | 'VOLLEYBALL' | 'HANDBALL' | 'TENNIS' | 'SWIMMING' | 'NETBALL';

export interface SportProfile {
  sport: SportKey;
  position?: string;
  dominantSide?: 'LEFT' | 'RIGHT' | 'BOTH';
  verticalJumpCm?: number;
  wingspanCm?: number;
  yearsPlaying?: number;
  /** Sport-specific JSON (matches AthleteSportProfile.attributes in the Prisma schema) */
  attributes: Record<string, unknown>;
}

export interface Clip {
  id: string;
  sport: SportKey;
  title: string;
  tags: string[];
  durationSec: number;
  /** HLS or mp4 URL from Cloudinary / Mux. */
  src?: string;
  poster?: string;
}

export interface Milestone {
  id: string;
  sport: SportKey;
  title: string;
  achievedOn: string; // ISO date
  publishedAt?: string | null;
  source?: string;
  verified: boolean;
}

export interface Athlete {
  selfManaged?: boolean | null;
  id: string;
  slug: string;
  firstName: string;
  lastName: string;
  /** In production the API returns an age bracket, never the exact date of birth. */
  age: number;
  gender: 'MALE' | 'FEMALE';
  bio: string;
  province: string;
  district: string;
  sector: string;
  heightCm?: number;
  weightKg?: number;
  verified: boolean;
  affiliations: string[];
  sports: SportProfile[];
  clips: Clip[];
  milestones: Milestone[];
}

export type EventType = 'TRYOUT' | 'TRAINING_CAMP' | 'TOURNAMENT' | 'WORKSHOP' | 'MATCH';

export interface EventItem {
  id: string;
  type: EventType;
  sport: SportKey;
  title: string;
  description: string;
  startsAt: string;
  endsAt: string;
  feeRwf: number;
  capacity: number;
  registered: number;
  minAge: number;
  maxAge: number;
  host: string;
  opponentOrganization?: { slug: string; name: string } | null;
  province: string;
  district: string;
  sector: string;
  venue: string;
  lat: number;
  lng: number;
}

export interface PostComment { id: string; author: string; body: string }

export interface Post {
  id: string;
  authorName: string;
  authorRole: string;
  athleteSlug?: string;
  type: 'TEXT' | 'MEDIA' | 'MILESTONE' | 'ANNOUNCEMENT';
  body: string;
  sport?: SportKey;
  hasVideo?: boolean;
  likes: number;
  comments: PostComment[];
  createdAt: string;
}

export interface ChatMessage {
  id: string;
  from: 'me' | 'them' | 'guardian';
  senderName: string;
  body?: string;
  template?: { kind: 'TRIAL_REQUEST'; eventTitle: string; date: string; venue: string };
  sentAt: string;
}

export interface Conversation {
  id: string;
  withName: string;
  withRole: string;
  verified: boolean;
  aboutAthlete?: string;
  guardianName?: string;
  messages: ChatMessage[];
}

export interface VerificationItem {
  id: string;
  athleteName: string;
  guardianName: string;
  docType: 'National ID' | 'Birth certificate' | 'School ID' | 'Passport';
  claimedDob: string;
  documentDob: string;
  submittedAt: string;
}

export interface ChildOption { id: string; name: string; age: number }

/** An athlete portfolio from the API. Owners also receive the private fields. */
export interface AthleteProfile extends Athlete {
  published: boolean;
  isOwner?: true;
  dateOfBirth?: string;
  cell?: string | null;
  village?: string | null;
  guardianRelationship?: 'parent' | 'legal_guardian' | null;
  /** Best national rank, included in discovery results. */
  bestRank?: import('./api-rankings').RankSummary | null;
}

export interface Paginated<T> {
  data: T[];
  meta: { current_page: number; last_page: number; per_page: number; total: number };
}
