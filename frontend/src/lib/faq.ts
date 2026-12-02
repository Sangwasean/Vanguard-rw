export type FaqCategory =
  | 'All'
  | 'Athletes & Profiles'
  | 'Parents & Safeguarding'
  | 'Verification & Stats'
  | 'Events & Passes'
  | 'Coaches & Clubs';

export interface FaqEntry {
  id: string;
  category: Exclude<FaqCategory, 'All'>;
  question: string;
  summary: string;
  details: string[];
  link?: { href: string; label: string };
}

export const FAQ_CATEGORIES: FaqCategory[] = [
  'All',
  'Athletes & Profiles',
  'Parents & Safeguarding',
  'Verification & Stats',
  'Events & Passes',
  'Coaches & Clubs',
];

export const FAQ_ENTRIES: FaqEntry[] = [
  {
    id: 'browsing-vs-account',
    category: 'Athletes & Profiles',
    question: 'Do I need an account to use Vanguard?',
    summary:
      'Not to browse events and clubs: they are public. You need an account to create an athlete profile, register for events, or contact families, and only approved scouts, coaches and clubs can view athlete portfolios.',
    details: [
      'Scouts and coaches apply for verification after signing up. A Vanguard admin checks their club and credentials before they can search athletes.',
      'Your athlete profile is published automatically when you finish creating it.',
    ],
    link: { href: '/events', label: 'Browse events' },
  },
  {
    id: 'multi-sport-profiles',
    category: 'Athletes & Profiles',
    question: 'Which sports are supported, and can one athlete list multiple sports?',
    summary:
      'Vanguard supports seven sports: Soccer, Basketball, Volleyball, Handball, Tennis, Swimming, and Netball, each with its own positions.',
    details: [
      'One profile can list several sports, with one marked as the main sport. Each sport has its own position, dominant side or style, and years playing.',
      'Swimmers choose their main stroke, and tennis players their backhand style.',
    ],
  },
  {
    id: 'profile-setup-steps',
    category: 'Athletes & Profiles',
    question: 'What information is needed to start an athlete profile?',
    summary:
      'Basic details and location, at least one sport, optional milestones, and consent confirmation.',
    details: [
      'Athlete details: name, date of birth, competition category, and location in Rwanda down to the village if you wish.',
      'Sports: choose one or more sports and the main one, then add position, dominant side or style, and years playing.',
      'Milestones: achievements such as a school team selection or a tournament award.',
      'Sport details: add positions and years playing, plus optional height and weight. Consent: for athletes under 18, confirm you are their parent or legal guardian. Your profile publishes when you finish.',
    ],
    link: { href: '/register', label: 'Create an account' },
  },
  {
    id: 'minor-consent',
    category: 'Parents & Safeguarding',
    question: 'How does Vanguard protect athletes under 18?',
    summary:
      'Minors cannot save or publish a profile without explicit parent or legal guardian relationship confirmation and consent.',
    details: [
      'When an athlete’s date of birth indicates they are under 18, the setup flow requires the account holder to declare their relationship (Parent or Legal Guardian) and explicitly check the safeguarding consent confirmation.',
      'Profiles created for minors require parent or legal guardian consent. Direct contact details are never exposed on public portfolio pages.',
    ],
  },
  {
    id: 'parent-managing-multiple-children',
    category: 'Parents & Safeguarding',
    question: 'Can a parent or guardian manage profiles for more than one child?',
    summary:
      'Yes. One parent or guardian account can publish and manage several athlete profiles from one dashboard.',
    details: [
      'Each child keeps an independent sport portfolio, milestone timeline, and event registration history.',
      'When registering for an event, you can select which child profile you are enrolling and manage their QR entry pass from your Passes page.',
    ],
  },
  {
    id: 'id-verification-meaning',
    category: 'Verification & Stats',
    question: 'What does the "ID verified" badge mean on an athlete profile?',
    summary:
      'It confirms that the athlete’s date of birth and identity have been checked against an official document.',
    details: [
      'Accepted documents include a Rwandan National ID, birth certificate, passport, or official school ID.',
      'Age verification protects fair competition across U-15, U-17, and U-18 tryouts and gives scouts confidence that age-group eligibility is accurate.',
    ],
  },
  {
    id: 'milestones-vs-official-stats',
    category: 'Verification & Stats',
    question: 'Can athletes enter their own match scores, or are milestones verified?',
    summary:
      'Athletes can log personal milestones anytime, while coach- or organiser-confirmed achievements carry a verification source label.',
    details: [
      'Self-reported milestones (such as making a school squad) are clearly distinguished from milestones confirmed by a district sports office, club, or tournament organiser.',
      'Official match-sheet ingestion from verified event officials and leagues is part of the platform’s verification roadmap.',
    ],
  },
  {
    id: 'events-registration-qr',
    category: 'Events & Passes',
    question: 'How do tryout registrations and QR check-in passes work?',
    summary:
      'Athletes or parents register online for listed tryouts, camps, and tournaments and receive a digital QR pass for venue check-in.',
    details: [
      'Event pages display exact age windows (e.g., Ages 14–17), RWF entry fees (including free community tryouts), venue coordinates, and remaining capacity.',
      'On event day, organisers scan the QR pass directly from the web app—even on mobile—to confirm eligibility and mark attendance.',
    ],
    link: { href: '/events', label: 'Explore events' },
  },
  {
    id: 'who-sees-athlete-profiles',
    category: 'Events & Passes',
    question: 'Who can see the athletes, clubs, and events on Vanguard?',
    summary:
      'Events and clubs are public. Athlete portfolios are only shown to signed-in, approved scouts, coaches, and clubs, and to the family that manages the profile.',
    details: [
      'An athlete profile is published when its owner finishes creating it. Profiles entered by a registrar stay hidden until the family confirms them.',
      'Scouts and clubs see an athlete’s age and district, never the date of birth or home village, and only the first letter of a minor’s last name.',
    ],
  },
  {
    id: 'coaches-scouts-workflow',
    category: 'Coaches & Clubs',
    question: 'How do coaches and scouts find and track players on Vanguard?',
    summary:
      'Approved scouts and coaches filter published portfolios by sport, position, age range, location and ID verification, then send a contact request that the family approves.',
    details: [
      'Families see every request and decide who can message them. Conversations open only after approval.',
      'Clubs and academies can also publish their training locations, supported sports, and age groups in the club directory.',
    ],
    link: { href: '/orgs', label: 'View club directory' },
  },
];
