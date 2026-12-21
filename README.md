<p align="center">
  <img src="frontend/public/logo.svg" alt="Vanguard logo" width="120" />
</p>

<h1 align="center">Vanguard</h1>

<p align="center">
  <strong>Empowering the next generation of Rwandan sports talent.</strong><br />
  Tryouts, verified athlete profiles, and child-safe scouting across all 30 districts.
</p>

<p align="center">
  <img src="https://img.shields.io/github/actions/workflow/status/Sangwasean/Vanguard-rw/checks.yml?branch=main&label=tests&logo=github" alt="tests" />
  <img src="https://img.shields.io/badge/license-MIT-green" alt="license" />
  <img src="frontend/public/rwanda-flag.svg" alt="Rwanda" height="20" /><br />
  <img src="https://img.shields.io/badge/Next.js-14-black?logo=nextdotjs&logoColor=white" alt="Next.js" />
  <img src="https://img.shields.io/badge/TypeScript-strict-3178C6?logo=typescript&logoColor=white" alt="TypeScript" />
  <img src="https://img.shields.io/badge/Laravel-API-FF2D20?logo=laravel&logoColor=white" alt="Laravel" />
  <img src="https://img.shields.io/badge/PWA-offline--first-5A0FC8?logo=pwa&logoColor=white" alt="PWA" />
</p>

<p align="center">
  <a href="#features">Features</a> ·
  <a href="#getting-started">Getting Started</a> ·
  <a href="#tech-stack">Tech Stack</a> ·
  <a href="#safety-first">Safety</a> ·
  <a href="#license">License</a>
</p>

---

## Overview

In many parts of Rwanda, talented young athletes play on community pitches and courts without ever being seen by a certified scout or registered academy. **Vanguard** closes that gap: a mobile-first, offline-ready web app where guardians build verified athlete profiles, scouts discover talent, and organizers run tryouts, with child safety built into every step.

## Features

- **Child-safe scouting:** guardians own profiles for under-18s and approve every contact request
- **Age & ID verification:** admins cross-check national IDs and school records to stop age fraud
- **Offline-first:** QR passes and event check-in keep working on weak or no connectivity
- **Built for Rwanda:** 5 provinces, 30 districts, and pitch locations on OpenStreetMap
- **7 sports:** soccer, basketball, volleyball, handball, tennis, swimming and netball, each with its own metrics

### Who it's for

| Role | What they do |
| :-- | :-- |
| **Guardians & athletes** | Build profiles, get QR passes for tryouts, approve scout contact |
| **Scouts & coaches** | Filter athletes, keep shortlists, send trial invites |
| **Academies & clubs** | Manage rosters and announce tryouts |
| **Event organizers** | Create events and scan QR check-ins at the gate |
| **Admins** | Verify IDs and moderate content |

## Tech Stack

| Layer | Tools |
| :-- | :-- |
| **Frontend** | Next.js 14 (App Router) · TypeScript · Tailwind CSS |
| **Backend** | Laravel API · PostgreSQL · Docker |
| **Maps & QR** | Leaflet + OpenStreetMap · qrcode · jsQR |
| **Offline** | Service Worker PWA |

## Getting Started

**Requirements:** Node.js 18.17+ (20 LTS recommended) and pnpm, npm or yarn.

```bash
git clone https://github.com/Sangwasean/Vanguard-rw.git
cd Vanguard-rw/frontend
pnpm install
cp .env.example .env.local
pnpm dev
```

Open [http://localhost:3000](http://localhost:3000). The app runs out of the box with mock data, and the role switcher at the top lets you explore each user's view.

<details>
<summary><strong>Connect the Laravel backend</strong></summary>

<br />

Start the API from `backend/` using its PostgreSQL Docker Compose stack, then set this in `frontend/.env.local`:

```bash
NEXT_PUBLIC_API_URL=http://localhost:8000
```

Authentication already uses the API. Product data still comes from mock data in `frontend/src/lib/api.ts`.

</details>

Run checks with `pnpm typecheck`. Backend docs live in [`docs/backend-docs`](docs/backend-docs/exceptions).

### Run the full application

For the complete local stack, follow the [Docker Compose setup guide](backend/DOCKER.md). It includes first-run instructions for Windows, macOS, and Linux, along with troubleshooting guidance.

Once the stack is running, open:

- Web app: [http://localhost:3000](http://localhost:3000)
- API documentation: [http://localhost:8000/docs/api](http://localhost:8000/docs/api)
- API health check: [http://localhost:8000/api/v1/health](http://localhost:8000/api/v1/health)
- Local email inbox: [http://localhost:8025](http://localhost:8025)

## Safety First

- **No direct contact with minors:** scouts message guardians, never children
- **Guardian visibility:** guardians can see every conversation about their athlete
- **Private details:** dates of birth, phone numbers and schools never appear on public pages

## Roadmap

- [ ] Video highlights with Cloudinary or Mux
- [ ] Server-signed QR passes (HMAC-SHA256)
- [ ] Full sector and cell data for all of Rwanda

## License

Released under the [MIT License](LICENSE).