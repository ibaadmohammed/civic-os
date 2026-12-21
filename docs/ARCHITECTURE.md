# CivicOS Architecture

CivicOS is a full-stack autonomous civic intelligence platform: citizens report city
issues (manually or via an AI photo pipeline), authorities act on them, and
MLAs stay informed. This document describes how the system is structured
and why those choices were made. For endpoint details see
[API.md](API.md); for the AI pipeline internals see
[ML-PIPELINE.md](ML-PIPELINE.md).

## High-Level Overview

```
┌─────────────────────────────────────────────────────────┐
│  Client (browser)                                        │
│  Next.js App Router · React 19 · Tailwind                │
│  TanStack Query (server state) · Zustand (client state)  │
└──────────────────────────┬──────────────────────────────┘
                           │ HTTPS / JSON · SSE · NDJSON
┌──────────────────────────▼──────────────────────────────┐
│  Server (Next.js server runtime)                         │
│  app/api/v1/*  → thin routes (auth + validation + ok/fail)│
│  server/      → services · auth · routing · stats · ml   │
└───────┬──────────────┬──────────────┬───────────────────┘
        │              │              │
┌───────▼──────┐ ┌─────▼──────┐ ┌─────▼──────────────────┐
│ PostgreSQL   │ │ External   │ │ External AI / Geo      │
│ (Prisma ORM) │ │ Vercel Blob│ │ Groq · Roboflow ·      │
│              │ │ (images)   │ │ OSRM · Nominatim · OSM │
└──────────────┘ └────────────┘ └────────────────────────┘
```

## Frontend

- **Next.js 16 (App Router) + React 19** - server components for data-heavy
  pages (dashboard, leaderboard, MLA profiles) and client components for
  interactive UI (maps, forms, assistant).
- **Tailwind CSS** - utility-first styling on a single green/slate design
  system defined as CSS variables in `app/globals.css`.
- **TanStack Query** - all server state (reports, rewards, charts, MLA
  directory) goes through `lib/api/client.ts` + query hooks in `hooks/`,
  giving caching, invalidation, and loading states for free.
- **Zustand** (`store/`) - lightweight client-only state (sidebar, filters)
  that doesn't belong in the server cache.
- **Leaflet / react-leaflet** - maps for report locations, ward boundaries,
  and the global reports map; **Recharts** for dashboard/leaderboard charts.
- **NextAuth (client side)** - session is read via `useSession`; protected
  pages rely on the server-side guard.

## Backend

Everything that must not run in the browser lives under `server/`; `lib/`
only holds client-safe helpers. This makes the boundary obvious and prevents
server-only code (Prisma, `fs`, secrets) from leaking into client bundles.

- **`app/api/v1/*`** - thin route handlers: authenticate, validate input,
  call a service, return the `{ status, message, data }` envelope via
  `server/api/respond.ts`. No business logic or direct Prisma calls here.
- **`server/services/*`** - all business logic and database access
  (reports, rewards, dashboard stats, MLAs, smart-route, civic intelligence,
  assistant context, ML upload). This is the only layer that imports Prisma.
- **`server/auth/*`** - NextAuth config (`options.ts`), session guard
  (`session.ts`), and protected-route matcher (`protectedRoutes.ts`).
- **`server/routing/*` + `server/routing/data/*`** - assigns reports to the
  correct MLA/authority using the GHMC municipal structure JSON.
- **`server/stats/*`** - read aggregations for leaderboard, ward counts, and
  rewards.
- **`server/notifications/*`** - side effects such as WhatsApp alerts.
- **`server/ml/*`** - the photo-report pipeline. Kept deliberately abstract
  here; see [ML-PIPELINE.md](ML-PIPELINE.md) for the full design.

## Data Layer

- **PostgreSQL + Prisma** - the schema (`prisma/schema.prisma`) defines
  users, reports, timeline entries, comments, upvotes, rewards, badges, and
  transactions, with enums for roles, statuses, categories, and timeline
  actions. Prisma gives type-safe queries and migrations; all access is
  centralized in `server/services` and `server/stats`.

## ML (Abstract)

The ML subsystem is a streaming, multi-model pipeline behind a single
endpoint (`POST /api/v1/ml/upload`). It preprocesses the photo, resolves
location, runs a vision-language model and a YOLO detector in parallel,
fuses their outputs, and publishes a report - streaming progress to the
client as NDJSON. The frontend never talks to the models directly; it only
consumes the stream. Full details: [ML-PIPELINE.md](ML-PIPELINE.md).

## External Services

| Service | Used for |
| --- | --- |
| Groq API | Vision-language model (image gate + description) and text model (assistant, route summary) |
| Roboflow | Hosted YOLO object detection |
| Vercel Blob | Report image storage |
| OSRM + Nominatim | Driving routes and address geocoding (smart-route) |
| OpenStreetMap / Overpass | Nearby civic places |
| NextAuth (Google OAuth) | Citizen sign-in; password login for authorities |

## Why These Choices

- **Thin routes + services** - API handlers stay testable and uniform; all
  Prisma logic lives in one searchable place (`server/services`).
- **`server/` vs `lib/` split** - makes server-only imports impossible to
  bundle accidentally (this previously caused a real build failure).
- **Streaming for ML** - the pipeline takes seconds; NDJSON/SSE keeps the UI
  responsive instead of a blocking request.
- **TanStack Query over Redux** - server data is cached and invalidated
  declaratively; Zustand covers the small amount of true client state.
- **PostgreSQL + Prisma** - relational data with enums, relations, and
  transactions fits the report/timeline/reward domain naturally.
