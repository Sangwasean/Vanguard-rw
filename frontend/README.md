# Vanguard frontend (Phase 1)

Next.js 14 (App Router) + Tailwind CSS + TypeScript. Mobile-first PWA for the Rwanda youth sports talent platform.
It runs today on **mock data** (`src/lib/mock-data.ts`); every data call goes through `src/lib/api.ts`, so connecting the real backend means editing that one file.

## Run it

```bash
pnpm install        # or npm install / yarn
cp .env.example .env.local
pnpm dev            # http://localhost:3000
pnpm typecheck      # optional
```

Requires Node 18.17+ (Node 20 LTS recommended). The first run needs internet for Google Fonts and map tiles.

## What is included

| Route | What it does |
|---|---|
| `/` | Landing page with upcoming events and sport shortcuts |
| `/athletes/[slug]` | Athlete portfolio: per-sport stats, position map, swim PBs, highlight reel, milestones, scout action bar |
| `/scout` | Discovery dashboard: filter bar, results grid/list, shortlist drawer with private notes |
| `/events` | Events list with Leaflet/OpenStreetMap map, sport and type filters |
| `/events/[id]` | Event details, capacity, location map, guardian registration, QR pass |
| `/me/passes` | QR pass wallet (cached for offline use) |
| `/feed` | Social feed with composer, likes, comments |
| `/inbox` | Chat with guardian visibility banner and trial request template |
| `/login`, `/register`, `/verify-email` | Email/password sign-in and registration with one-time email verification links |
| `/forgot-password`, `/reset-password` | Email-based password recovery |
| `/admin/verifications` | ID/age verification queue with date-of-birth mismatch warning |

## Folder map

```
src/
  app/                  routes (server components fetch data, pass it to client components)
  components/
    athlete/            PortfolioHeader, SportTabs, StatGrid, PositionMap, SwimPBTable, HighlightReel, MilestoneTimeline, ActionBar
    scout/              ScoutDashboard, FilterBar, AthleteCard, ShortlistDrawer
    events/             EventsExplorer, EventsMap (Leaflet), EventCard, RegisterPanel, QrPass
    feed/  chat/  admin/  geo/  layout/  ui/
  lib/
    sports.ts           SPORT_CONFIG: one source of truth for all 7 sports
    geo.ts              Rwanda provinces and districts (sample sectors)
    discover.ts         filter logic (becomes GET /discover/athletes on the server)
    api.ts              data access layer (swap mock for real fetch calls here)
    mock-data.ts        fictional sample athletes, events, posts, chats
public/
  manifest.webmanifest, sw.js, icon.svg
```

## Connecting the backend

1. Set `NEXT_PUBLIC_API_URL=http://localhost:8000` for local development. Authentication is connected to the Laravel API in `src/lib/auth.ts`; start it with `docker compose up -d --build` from `../backend`.
2. Product data still comes from `src/lib/mock-data.ts` through `src/lib/api.ts`; replace each mock implementation when its backend endpoint is available.
3. Add server-side route protection and role checks for scout actions and admin routes.
4. Videos: upload straight to Cloudinary using a signed request from `POST /media/upload-signature`, then set `Clip.src` to the HLS URL.
5. QR passes: replace `makePassToken` in `src/lib/events.ts` with the server-signed token returned at registration.
6. Load the full geography (416 sectors, ~2,148 cells) from the API and pass it to `LocationPicker`.

## Known gaps for the next iteration

- No i18n yet (add `next-intl` with Kinyarwanda, English, French).
- PWA icons: add 192 px and 512 px PNGs to `public/` and list them in `manifest.webmanifest` so Android offers "Install app".
- The check-in scanner (camera QR reading for organisers) is not built yet.
- Mobile money payments are not built; fees are shown only.
- Service worker is a minimal hand-written one; consider `@serwist/next` for production.
