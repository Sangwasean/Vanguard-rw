import type {
  Athlete, ChildOption, Conversation, EventItem, Post, VerificationItem,
} from './types';

// All people, clubs and academies below are fictional sample data.

export const ATHLETES: Athlete[] = [
  {
    id: 'a-aline', slug: 'aline-uwase', firstName: 'Aline', lastName: 'Uwase', age: 16, gender: 'FEMALE',
    bio: 'Goal shooter who loves the last two minutes of a close game. Trains four evenings a week and plays for her school on weekends.',
    province: 'City of Kigali', district: 'Gasabo', sector: 'Kimironko',
    heightCm: 178, weightKg: 64, verified: true, affiliations: ['Kimironko Netball Academy'],
    sports: [{
      sport: 'NETBALL', position: 'GS', verticalJumpCm: 48, yearsPlaying: 5,
      attributes: { circleShootingPct: 82, interceptionsPerGame: 1.4, feedsPerGame: 6 },
    }],
    clips: [
      { id: 'c1', sport: 'NETBALL', title: 'Circle shooting, last quarter', tags: ['shooting'], durationSec: 74 },
      { id: 'c2', sport: 'NETBALL', title: 'Footwork and landing drills', tags: ['footwork', 'drills'], durationSec: 58 },
      { id: 'c3', sport: 'NETBALL', title: 'Match highlights vs Gikondo', tags: ['match'], durationSec: 121 },
    ],
    milestones: [
      { id: 'm1', sport: 'NETBALL', title: 'Selected for District U-17 squad', achievedOn: '2026-08-14', source: 'Gasabo District Sports Office', verified: true },
      { id: 'm2', sport: 'NETBALL', title: 'Top scorer, Schools Cup Kigali round', achievedOn: '2026-05-23', verified: false },
    ],
  },
  {
    id: 'a-eric', slug: 'eric-niyonzima', firstName: 'Eric', lastName: 'Niyonzima', age: 17, gender: 'MALE',
    bio: 'Long, quick forward who can guard three positions. Working on a more reliable outside shot.',
    province: 'Southern Province', district: 'Huye', sector: 'Tumba',
    heightCm: 193, weightKg: 82, verified: true, affiliations: ['Huye Hoops Club'],
    sports: [{
      sport: 'BASKETBALL', position: 'PF', verticalJumpCm: 72, wingspanCm: 201, yearsPlaying: 6,
      attributes: { fgPct: 54, threePtPct: 31, ppg: 17.8 },
    }],
    clips: [
      { id: 'c4', sport: 'BASKETBALL', title: 'Defensive plays, semi-final', tags: ['defense'], durationSec: 90 },
      { id: 'c5', sport: 'BASKETBALL', title: 'Isolation and finishing', tags: ['isolation', 'finishing'], durationSec: 64 },
    ],
    milestones: [
      { id: 'm3', sport: 'BASKETBALL', title: 'Most valuable player, Huye Youth League', achievedOn: '2026-06-02', source: 'Huye Hoops Club', verified: true },
    ],
  },
  {
    id: 'a-jean', slug: 'jean-claude-habimana', firstName: 'Jean Claude', lastName: 'Habimana', age: 15, gender: 'MALE',
    bio: 'Left-footed playmaker. Sees the pass early and likes to take on defenders in tight spaces.',
    province: 'Northern Province', district: 'Musanze', sector: 'Muhoza',
    heightCm: 168, weightKg: 56, verified: false, affiliations: ['Muhoza Football Academy'],
    sports: [{
      sport: 'SOCCER', position: 'CAM', dominantSide: 'LEFT', yearsPlaying: 7,
      attributes: { paceRating: 78, passAccuracyPct: 86, tacklesPerGame: 1.2, goals: 11, secondaryPositions: ['LW'] },
    }],
    clips: [
      { id: 'c6', sport: 'SOCCER', title: '1v1 dribbling compilation', tags: ['dribbling', '1v1'], durationSec: 83 },
      { id: 'c7', sport: 'SOCCER', title: 'Free kicks', tags: ['free-kick'], durationSec: 45 },
      { id: 'c8', sport: 'SOCCER', title: 'Goals, 2026 season', tags: ['goals'], durationSec: 132 },
    ],
    milestones: [
      { id: 'm4', sport: 'SOCCER', title: 'Man of the match, Northern Province U-15 final', achievedOn: '2026-07-19', verified: false },
    ],
  },
  {
    id: 'a-grace', slug: 'grace-mukamana', firstName: 'Grace', lastName: 'Mukamana', age: 16, gender: 'FEMALE',
    bio: 'Setter who runs the offence from the first whistle. Captain of her school team.',
    province: 'Western Province', district: 'Rubavu', sector: 'Gisenyi',
    heightCm: 172, weightKg: 60, verified: false, affiliations: ['Gisenyi Volleyball Club'],
    sports: [{
      sport: 'VOLLEYBALL', position: 'SETTER', verticalJumpCm: 52, yearsPlaying: 4,
      attributes: { spikeReachCm: 268, blockReachCm: 262, servePct: 88, receptionPct: 74 },
    }],
    clips: [
      { id: 'c9', sport: 'VOLLEYBALL', title: 'Serve compilation', tags: ['serve'], durationSec: 52 },
      { id: 'c10', sport: 'VOLLEYBALL', title: 'Setting under pressure', tags: ['setting'], durationSec: 77 },
    ],
    milestones: [
      { id: 'm5', sport: 'VOLLEYBALL', title: 'Captain, Rubavu Schools Volleyball Team', achievedOn: '2026-03-10', verified: false },
    ],
  },
  {
    id: 'a-david', slug: 'david-mugisha', firstName: 'David', lastName: 'Mugisha', age: 14, gender: 'MALE',
    bio: 'Freestyle swimmer chasing regional qualifying times. Trains six mornings a week.',
    province: 'City of Kigali', district: 'Kicukiro', sector: 'Gikondo',
    heightCm: 164, weightKg: 52, verified: true, affiliations: ['Kicukiro Aquatics'],
    sports: [{
      sport: 'SWIMMING', yearsPlaying: 5,
      attributes: {
        primaryStroke: 'FREESTYLE', poolType: '25 m',
        pbs: {
          FREESTYLE: { '50': '29.80', '100': '1:05.20', '200': '2:22.90' },
          BACKSTROKE: { '50': '34.10', '100': '1:14.60' },
        },
      },
    }],
    clips: [
      { id: 'c11', sport: 'SWIMMING', title: '100 m freestyle, uncut', tags: ['uncut', 'freestyle'], durationSec: 70 },
      { id: 'c12', sport: 'SWIMMING', title: 'Starts and turns', tags: ['starts', 'turns'], durationSec: 48 },
    ],
    milestones: [
      { id: 'm6', sport: 'SWIMMING', title: 'New personal best: 100 m freestyle 1:05.20', achievedOn: '2026-09-06', source: 'Kicukiro Aquatics', verified: true },
    ],
  },
  {
    id: 'a-diane', slug: 'diane-ingabire', firstName: 'Diane', lastName: 'Ingabire', age: 18, gender: 'FEMALE',
    bio: 'Baseline player with a heavy forehand. Looking for a university tennis programme.',
    province: 'City of Kigali', district: 'Nyarugenge', sector: 'Nyarugenge',
    heightCm: 170, weightKg: 58, verified: true, affiliations: [],
    sports: [{
      sport: 'TENNIS', dominantSide: 'RIGHT', yearsPlaying: 8,
      attributes: { backhand: 'TWO_HAND', serveSpeedKmh: 142, utr: 4.2 },
    }],
    clips: [
      { id: 'c13', sport: 'TENNIS', title: 'Serve mechanics', tags: ['serve'], durationSec: 61 },
      { id: 'c14', sport: 'TENNIS', title: 'Match play, set 2', tags: ['match', 'rally'], durationSec: 240 },
    ],
    milestones: [
      { id: 'm7', sport: 'TENNIS', title: 'Finalist, Kigali Junior Open (U-18)', achievedOn: '2026-04-27', verified: true, source: 'Tournament organiser' },
    ],
  },
  {
    id: 'a-patrick', slug: 'patrick-nsengiyumva', firstName: 'Patrick', lastName: 'Nsengiyumva', age: 17, gender: 'MALE',
    bio: 'Right-handed back with a hard jump shot and a calm head at the seven-metre line.',
    province: 'Western Province', district: 'Rusizi', sector: 'Kamembe',
    heightCm: 187, weightKg: 76, verified: false, affiliations: ['Kamembe Handball Club'],
    sports: [{
      sport: 'HANDBALL', position: 'BACK', dominantSide: 'RIGHT', verticalJumpCm: 55, yearsPlaying: 4,
      attributes: { penaltyConversionPct: 79, goalsPerGame: 6.2 },
    }],
    clips: [
      { id: 'c15', sport: 'HANDBALL', title: 'Jump shots', tags: ['jump-shot'], durationSec: 55 },
      { id: 'c16', sport: 'HANDBALL', title: 'Fast breaks', tags: ['fast-break'], durationSec: 66 },
    ],
    milestones: [
      { id: 'm8', sport: 'HANDBALL', title: 'Top scorer, Western Province Youth Cup', achievedOn: '2026-08-30', verified: false },
    ],
  },
];

export const EVENTS: EventItem[] = [
  {
    id: 'e-kigali-soccer', type: 'TRYOUT', sport: 'SOCCER',
    title: 'Kigali U-17 open tryout', description: 'Open session for players born 2009 or later. Bring boots, shin guards and a copy of your ID or school card. Coaches from three Kigali academies will attend.',
    startsAt: '2026-11-07T08:00:00+02:00', endsAt: '2026-11-07T13:00:00+02:00', feeRwf: 0, capacity: 120, registered: 96,
    minAge: 14, maxAge: 17, host: 'Remera Football Academy',
    province: 'City of Kigali', district: 'Gasabo', sector: 'Remera', venue: 'Remera Community Pitch', lat: -1.9536, lng: 30.1127,
  },
  {
    id: 'e-huye-basketball', type: 'TRAINING_CAMP', sport: 'BASKETBALL',
    title: 'Huye basketball development camp', description: 'Three days of skills, strength and film sessions for players aged 14 to 18. Lunch is included.',
    startsAt: '2026-11-14T09:00:00+02:00', endsAt: '2026-11-16T16:00:00+02:00', feeRwf: 15000, capacity: 60, registered: 41,
    minAge: 14, maxAge: 18, host: 'Huye Hoops Club',
    province: 'Southern Province', district: 'Huye', sector: 'Ngoma', venue: 'Huye Youth Court', lat: -2.5967, lng: 29.7394,
  },
  {
    id: 'e-rubavu-volley', type: 'TOURNAMENT', sport: 'VOLLEYBALL',
    title: 'Lake Kivu youth volleyball tournament', description: 'Sixteen school and club teams, girls and boys brackets. Scouts will be watching on the final day.',
    startsAt: '2026-11-21T08:30:00+02:00', endsAt: '2026-11-22T17:00:00+02:00', feeRwf: 5000, capacity: 200, registered: 132,
    minAge: 13, maxAge: 18, host: 'Gisenyi Volleyball Club',
    province: 'Western Province', district: 'Rubavu', sector: 'Gisenyi', venue: 'Gisenyi Beach Courts', lat: -1.7025, lng: 29.2564,
  },
  {
    id: 'e-kicukiro-swim', type: 'TRYOUT', sport: 'SWIMMING',
    title: 'Kicukiro swim time trials', description: 'Official timed 50 m, 100 m and 200 m swims. Results are added to your portfolio after the event.',
    startsAt: '2026-11-28T07:30:00+02:00', endsAt: '2026-11-28T12:00:00+02:00', feeRwf: 3000, capacity: 80, registered: 37,
    minAge: 10, maxAge: 18, host: 'Kicukiro Aquatics',
    province: 'City of Kigali', district: 'Kicukiro', sector: 'Kicukiro', venue: 'Kicukiro Aquatic Centre', lat: -1.9706, lng: 30.1044,
  },
  {
    id: 'e-rusizi-handball', type: 'WORKSHOP', sport: 'HANDBALL',
    title: 'Handball goalkeeping workshop', description: 'A half-day clinic for goalkeepers and wing players, led by licensed coaches.',
    startsAt: '2026-12-05T09:00:00+02:00', endsAt: '2026-12-05T14:00:00+02:00', feeRwf: 0, capacity: 40, registered: 22,
    minAge: 12, maxAge: 18, host: 'Kamembe Handball Club',
    province: 'Western Province', district: 'Rusizi', sector: 'Kamembe', venue: 'Kamembe Sports Hall', lat: -2.4846, lng: 28.9075,
  },
  {
    id: 'e-musanze-netball', type: 'TRAINING_CAMP', sport: 'NETBALL',
    title: 'Musanze netball camp', description: 'Shooting, interception and footwork sessions for girls aged 13 to 18.',
    startsAt: '2026-12-12T09:00:00+02:00', endsAt: '2026-12-13T15:00:00+02:00', feeRwf: 8000, capacity: 50, registered: 50,
    minAge: 13, maxAge: 18, host: 'Musanze Netball Association',
    province: 'Northern Province', district: 'Musanze', sector: 'Muhoza', venue: 'Muhoza Sports Ground', lat: -1.4998, lng: 29.6349,
  },
];

export const POSTS: Post[] = [
  {
    id: 'p1', authorName: 'Kicukiro Aquatics', authorRole: 'Academy', type: 'ANNOUNCEMENT',
    body: 'Time trials are open for registration. Swimmers aged 10 to 18 can sign up from their phone and get a QR pass for check-in.',
    sport: 'SWIMMING', likes: 42, createdAt: '2026-10-12T09:15:00+02:00',
    comments: [{ id: 'pc1', author: 'Marie Uwase', body: 'Registered my son. Thank you!' }],
  },
  {
    id: 'p2', authorName: 'Aline Uwase', authorRole: 'Athlete (managed by guardian)', athleteSlug: 'aline-uwase', type: 'MILESTONE',
    body: 'Selected for the District U-17 netball squad. Thank you to my coaches and family.',
    sport: 'NETBALL', likes: 118, createdAt: '2026-10-10T18:40:00+02:00',
    comments: [
      { id: 'pc2', author: 'Coach Jean Bosco', body: 'Well earned. Keep working.' },
      { id: 'pc3', author: 'Grace Mukamana', body: 'Congratulations!' },
    ],
  },
  {
    id: 'p3', authorName: 'Jean Claude Habimana', authorRole: 'Athlete (managed by guardian)', athleteSlug: 'jean-claude-habimana', type: 'MEDIA',
    body: 'Free kick from training this week.', sport: 'SOCCER', hasVideo: true, likes: 64, createdAt: '2026-10-08T16:05:00+02:00',
    comments: [],
  },
];

export const CONVERSATIONS: Conversation[] = [
  {
    id: 'cv1', withName: 'Coach Patrick Habyarimana', withRole: 'Verified coach, Remera Football Academy', verified: true,
    aboutAthlete: 'Jean Claude Habimana', guardianName: 'Alphonse Habimana',
    messages: [
      { id: 'm1', from: 'them', senderName: 'Coach Patrick', body: 'Hello. I watched the free-kick clip. We would like to see Jean Claude at our open tryout.', sentAt: '2026-10-13T10:02:00+02:00' },
      { id: 'm2', from: 'guardian', senderName: 'Alphonse (guardian)', body: 'Thank you coach. Which date is the tryout?', sentAt: '2026-10-13T11:30:00+02:00' },
      {
        id: 'm3', from: 'them', senderName: 'Coach Patrick',
        template: { kind: 'TRIAL_REQUEST', eventTitle: 'Kigali U-17 open tryout', date: '2026-11-07T08:00:00+02:00', venue: 'Remera Community Pitch' },
        sentAt: '2026-10-13T11:45:00+02:00',
      },
    ],
  },
  {
    id: 'cv2', withName: 'Scout Diane Uwimana', withRole: 'Verified scout, Rwanda Netball Federation', verified: true,
    aboutAthlete: 'Aline Uwase', guardianName: 'Marie Uwase',
    messages: [
      { id: 'm4', from: 'them', senderName: 'Scout Diane', body: 'Aline, congratulations on the district selection. Can we talk about the national camp?', sentAt: '2026-10-11T08:20:00+02:00' },
    ],
  },
];

export const VERIFICATIONS: VerificationItem[] = [
  { id: 'v1', athleteName: 'Jean Claude Habimana', guardianName: 'Alphonse Habimana', docType: 'Birth certificate', claimedDob: '2011-03-18', documentDob: '2011-03-18', submittedAt: '2026-10-14T09:10:00+02:00' },
  { id: 'v2', athleteName: 'Grace Mukamana', guardianName: 'Immaculee Mukamana', docType: 'School ID', claimedDob: '2010-07-02', documentDob: '2009-07-02', submittedAt: '2026-10-13T15:42:00+02:00' },
  { id: 'v3', athleteName: 'Patrick Nsengiyumva', guardianName: 'Jeanne Nsengiyumva', docType: 'National ID', claimedDob: '2009-01-25', documentDob: '2009-01-25', submittedAt: '2026-10-12T12:00:00+02:00' },
];

export const MY_CHILDREN: ChildOption[] = [
  { id: 'a-aline', name: 'Aline Uwase', age: 16 },
  { id: 'a-david', name: 'David Mugisha', age: 14 },
];
