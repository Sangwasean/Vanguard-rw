🇷🇼 Vanguard

Empowering the next generation of Rwandan sports talent.
Find tryouts, showcase verified athletic metrics and highlight reels, and
connect young athletes with certified scouts, clubs, and federations across
all 30 districts of Rwanda.

📖 Overview

In many regions across Rwanda, talented young athletes play on community pitches
and courts without ever being evaluated by certified scouts or registered
academies. Vanguard bridges this gap through a mobile-first, offline-resilient
Progressive Web App (PWA) designed specifically for Rwanda’s sports ecosystem.

Built with Next.js 14 (App Router), TypeScript, and Tailwind CSS, Vanguard
provides:

  - Child-Safe Talent Scouting: Guardians own and manage profiles for athletes
    under 18, approving all contact requests and monitoring conversations.
  - Fair-Play Age & ID Verification: National IDs, birth certificates, and
    school records are cross-checked by administrators to stop age falsification
    in youth sports.
  - Rwanda-Centric Geography: Native hierarchy covering all 5 provinces, 30
    districts, sectors, and precise pitch/court coordinates via OpenStreetMap.
  - Offline-First Resilience: Passes, QR tokens, and event check-in systems
    operate seamlessly on low-bandwidth networks or in areas with intermittent
    connectivity.

✨ Key Features by Role

Vanguard includes a role-based session switcher (DemoRoleBar) allowing instant
switching between user perspectives during testing:

🏃 Athletes & Guardians (GUARDIAN)

  - 6-Step Profile Wizard: Step-by-step portfolio creation (Basics, Sports,
    Position & Stats, Highlight Clips & Milestones, ID Verification, and Review)
    with automatic local draft recovery.
  - Multi-Sport Profiles: Showcase primary and secondary sports, custom metric
    boards, position maps, and swimming personal best (PB) matrices.
  - Offline QR Pass Wallet (/me/passes): Instant registration for tryouts and
    camps, producing cryptographic QR passes with 6-character fallback codes
    that render offline.
  - Guardian Control: All scout contact requests and trial invites require
    explicit guardian approval before any direct messaging can begin.

🔍 Scouts & Coaches (SCOUT)

  - Discovery Engine (/scout): Multidimensional filtering by sport, position
    codes, age brackets, geographic location, height, vertical jump, and ID
    verification status.
  - Shortlist Drawer: Bookmarking system with private scouting notes stored per
    athlete.
  - Verified Communication: Formal contact requests and structured trial invites
    with date, venue, and time details.

🏟️ Academies & Clubs (ORG_ADMIN)

  - Roster Management: Track affiliated youth players, age brackets,
    verification badges, and guardian confirmation statuses.
  - Team Announcements: Broadcast tryout announcements, schedule changes, and
    club news directly to athlete followers.

📋 Event Organizers (EVENT_ORGANIZER)

  - Event Creator (/events/new): Interactive Leaflet map pin dropper, district
    auto-centering, age-bracket validations, capacity tracking, and fee
    configuration (in RWF).
  - Gate Check-In & Scanner (/events/[id]/checkin):
      - Live rear-camera QR code reader powered by jsQR.
      - Manual 6-character backup code entry for damaged screens.
      - Offline check-in caching in localStorage with automated syncing when
        connectivity returns.
      - One-click CSV attendance export.

🛡️ Platform Administrators (SUPER_ADMIN)

  - Verification Queue (/admin/verifications): Visual discrepancy detection
    comparing claimed profile dates of birth against uploaded official
    documents.
  - Safety Moderation: Review flagged posts, abusive messages, and unauthorized
    scout credential applications.

🏅 Supported Sports

Vanguard features a centralized configuration engine (src/lib/sports.ts &
src/lib/sport-fields.ts) covering 7 core sports:

| Sport            | Dominant Side             | Position System                           | Specialized Metric Tracking                                           |
| :--------------- | :------------------------ | :---------------------------------------- | :-------------------------------------------------------------------- |
| **⚽ Soccer**     | Preferred Foot (L/R/Both) | GK, CB, LB, RB, CDM, CM, CAM, LW, RW, ST  | Pace Rating, Pass Accuracy %, Tackles/Game, Goals                     |
| **🏀 Basketball** | —                         | PG, SG, SF, PF, C                         | Wingspan (cm), Vertical Jump (cm), FG %, 3PT %, PPG                   |
| **🏐 Volleyball** | —                         | Setter, Outside, Middle, Opposite, Libero | Spike Reach (cm), Block Reach (cm), Serve %, Reception %              |
| **🤾 Handball**   | Throwing Arm (L/R)        | GK, Wing, Pivot, Back                     | Jump Height (cm), Penalty Conversion %, Goals/Game                    |
| **🎾 Tennis**     | Dominant Hand (L/R)       | —                                         | Backhand Type (1H/2H), Serve Speed (km/h), UTR Rating                 |
| **🏊 Swimming**   | —                         | —                                         | Stroke, Pool Length (25m/50m), PB Matrix (50m, 100m, 200m)            |
| **🏐 Netball**    | —                         | GS, GA, WA, C, WD, GD, GK                 | Circle Shooting %, Vertical Jump (cm), Interceptions/Game, Feeds/Game |

🛠️ Tech Stack

  - Framework: Next.js 14 (App Router, Server Components & Client Components)
  - Language: TypeScript (Strict Mode)
  - Styling: Tailwind CSS with a Rwanda-inspired athletic palette:
      - pitch (#1D6B45): Rwandan athletic green
      - sun (#F5B700): Sun gold
      - lake (#1479B8): Lake Kivu blue
      - ink (#12241B) & chalk (#F5F8F6): High-contrast layout base
  - Typography: Bricolage Grotesque (Headings & Display), Figtree (UI & Body)
  - Maps & Geo: Leaflet + React-Leaflet with OpenStreetMap tiles (dynamically
    loaded on client)
  - Barcode & QR: qrcode for token generation and jsQR for in-browser camera
    scanning
  - PWA / Offline: Service Worker (sw.js) caching core app shell, web manifest,
    and pass routes
  - Icons: Lucide React

📂 Project Structure

frontend/
├── public/
│   ├── manifest.webmanifest   # PWA application manifest
│   ├── sw.js                  # Service Worker for offline shell and pass caching
│   └── logo.svg               # Vanguard SVG brandmark
├── src/
│   ├── app/                   # Next.js App Router pages
│   │   ├── admin/             # Verification queue and admin tools
│   │   ├── athletes/          # Athlete public portfolio & creation wizard
│   │   ├── dashboard/         # Role-based dashboard router
│   │   ├── events/            # Events explorer, creation, and check-in scanner
│   │   ├── feed/              # Athletic community feed & clip sharing
│   │   ├── inbox/             # Guardian-monitored trial messaging
│   │   ├── me/passes/         # Offline QR pass wallet
│   │   ├── notifications/     # Notifications centre & preferences
│   │   └── (auth)/            # Login & Register views
│   ├── components/            # Isolated, reusable UI modules
│   │   ├── admin/             # VerificationQueue components
│   │   ├── athlete/           # PortfolioHeader, SportTabs, StatGrid, PositionMap, SwimPBTable
│   │   ├── checkin/           # Live Scanner (jsQR) and attendee check-in management
│   │   ├── dashboard/         # Specific dashboards (Guardian, Scout, Club, Admin)
│   │   ├── events/            # EventsExplorer, Leaflet EventsMap, LocationMapPicker
│   │   ├── geo/               # Province -> District -> Sector cascade pickers
│   │   ├── layout/            # Header, BottomNav, NotificationBell, Footer
│   │   ├── scout/             # FilterBar, AthleteCard, ShortlistDrawer
│   │   ├── session/           # DemoRoleBar and RoleGate components
│   │   └── wizard/            # 6-step Profile creation wizard steps
│   └── lib/                   # Data layers and business logic
│       ├── api.ts             # Central data access layer (Mock -> Backend bridge)
│       ├── checkin.ts         # QR token verification, fallback codes, sync logic
│       ├── discover.ts        # Client/Server scout filtering engine
│       ├── event-form.ts      # Event validation rules & district coordinates
│       ├── geo.ts             # Rwanda 5-province & 30-district administrative dataset
│       ├── mock-data.ts       # Fictional Rwandan youth athletes, events, and feeds
│       ├── sports.ts          # Master configuration for all 7 sports
│       ├── sport-fields.ts    # Sport-specific input schemas and validations
│       └── wizard.ts          # Profile validation logic and payload transformer

🚀 Getting Started

Prerequisites

  - Node.js: 18.17+ (Node 20 LTS recommended)
  - Package Manager: pnpm, npm, or yarn

Installation

1.  Clone the repository:

    git clone https://github.com/your-org/vanguard-rw.git
    cd vanguard-rw/frontend

2.  Install dependencies:

    pnpm install
    # or: npm install

3.  Configure environment variables:

    cp .env.example .env.local

    (The application functions completely out of the box with mock data if left
    empty).

4.  Start development server:

    pnpm dev

    Open http://localhost:3000 in your browser.

5.  Typecheck & Lint:

    pnpm typecheck

🔌 Connecting to a Production Backend

The frontend is built with a strictly decoupled data layer. All view layers
source data exclusively through src/lib/api.ts. Connecting a live API (NestJS,
Supabase, Django, Go, etc.) requires modifying only that file:

// src/lib/api.ts
const BASE_URL = process.env.NEXT_PUBLIC_API_URL;

export async function getEvents(): Promise<EventItem[]> {
  const res = await fetch(`${BASE_URL}/api/v1/events`, { next: { revalidate: 60 } });
  if (!res.ok) throw new Error('Failed to fetch events');
  return res.json();
}

Integration Roadmap

1.  Authentication (@supabase/ssr): Connect login/page.tsx and register/page.tsx
    to OTP phone authentication (preferred for Rwanda) or email credentials.
2.  Video & Highlights (Cloudinary / Mux): Request upload signatures via POST
    /media/upload-signature in StepMedia.tsx and store HLS playback URLs.
3.  Pass Signing: Replace makePassToken in src/lib/events.ts with server-signed
    HMAC-SHA256 tokens.
4.  Geo Expansion: Connect LocationPicker to query all 416 sectors and 2,148
    cells from your database.

🔒 Safety & Child Protection Architecture

Vanguard was designed from the ground up under strict child safeguarding
principles:

  - No Direct Minor Contact: Scouts cannot message athletes directly. All
    contact requests route to the guardian with clear organization credentials
    and purpose.
  - Guardian Visibility: Chat threads display a persistent alert indicating the
    guardian has complete visibility over the conversation.
  - Private Identifiers: Dates of birth, contact numbers, and school names are
    never exposed publicly on discovery pages.
  - ID Verification: Prevents category age fraud through strict verification
    queues that flag age mismatches prior to badge issuance.

📄 License

Distributed under the MIT License. See LICENSE for more information.
