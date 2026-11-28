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
    question: 'Do I need an account to browse athletes, clubs, or tryouts?',
    summary:
      'No. Anyone can browse the public athlete directory, club listings, and event calendar without signing in.',
    details: [
      'Creating an account is only required when you want to build and save an athlete profile draft, register for a tryout, bookmark scout shortlists, or message clubs.',
      'Your saved profile draft stays private to your account and never appears in public scout search until you choose to publish it.',
    ],
    link: { href: '/scout', label: 'Browse athlete directory' },
  },
  {
    id: 'multi-sport-profiles',
    category: 'Athletes & Profiles',
    question: 'Which sports are supported, and can one athlete list multiple sports?',
    summary:
      'Vanguard supports seven sports: Soccer, Basketball, Volleyball, Handball, Tennis, Swimming, and Netball—each with its own position and stat model.',
    details: [
      'A single athlete profile can hold multiple sport tabs with distinct positions, dominant side, and sport-specific metrics.',
      'Each sport uses tailored fields: pace and pass accuracy for Soccer, wingspan and shooting percentages for Basketball, 50m/100m/200m personal bests by stroke for Swimming, and circle shooting for Netball.',
    ],
  },
  {
    id: 'profile-setup-steps',
    category: 'Athletes & Profiles',
    question: 'What information is needed to start an athlete profile?',
    summary:
      'Basic identity and location details, at least one sport profile, optional highlight clips or milestones, and consent confirmation.',
    details: [
      'Step 1 (Basics): Name, date of birth, gender, province/district/sector in Rwanda, and optional height/weight.',
      'Step 2 (Sports & Metrics): Select one or more sports, primary position, years playing, and sport-specific attributes.',
      'Step 3 (Media & Milestones): Add short training or match clips and milestones like school team selections or tournament awards.',
      'Step 4 (Consent & Save): Confirm whether the profile is yours or for a minor under your legal care.',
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
      'Private drafts are excluded from public discovery, and direct contact details are never exposed on public portfolio pages.',
    ],
  },
  {
    id: 'parent-managing-multiple-children',
    category: 'Parents & Safeguarding',
    question: 'Can a parent or guardian manage profiles for more than one child?',
    summary:
      'Yes. A single parent or guardian account can create, edit, and register multiple youth athlete profiles from one dashboard.',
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
    id: 'demo-data-vs-live',
    category: 'Events & Passes',
    question: 'Are the profiles, clubs, and events currently shown live or demo examples?',
    summary:
      'The directory listings, clubs, and tryouts shown in this preview are sample data demonstrating the full Vanguard workflow.',
    details: [
      'Sample profiles (such as Aline Uwase, Eric Niyonzima, and David Mugisha) illustrate how sport metrics, video clips, and verified milestones appear to scouts.',
      'Any draft profile you create under your own account is saved separately from the public sample directory.',
    ],
  },
  {
    id: 'coaches-scouts-workflow',
    category: 'Coaches & Clubs',
    question: 'How do coaches and scouts find and track players on Vanguard?',
    summary:
      'Scouts can filter the directory by sport, position, age range, province/district, and verification status, then save players to shortlists.',
    details: [
      'Each athlete card surfaces the top three sport-relevant metrics immediately so scouts can compare players without opening dozens of tabs.',
      'Clubs and academies can also publish their training locations, supported sports, and age groups in the club directory.',
    ],
    link: { href: '/orgs', label: 'View club directory' },
  },
];
