# CivicOS - System Design

## Table of Contents

1. [Problem Statement](#1-problem-statement)
2. [Objectives](#2-objectives)
3. [Functional Requirements](#3-functional-requirements)
4. [Non-Functional Requirements](#4-non-functional-requirements)
5. [System Overview](#5-system-overview)
6. [Key Features](#6-key-features)
7. [Automated Reporting Pipeline](#7-automated-reporting-pipeline)
8. [User Roles & Interactions](#8-user-roles--interactions)
9. [Database Overview](#9-database-overview)
10. [API Overview](#10-api-overview)
11. [Technology Stack](#11-technology-stack)

## 1. Problem Statement

Civic issue reporting in cities today is broken in several ways at once:

- **Unreliable AI detection** - YOLO-family object detectors, the standard
  choice for pothole/civic-issue detection, degrade sharply in real-world
  harsh conditions (night, rain, waterlogging, low light, occlusion), as
  documented in the MDPI study *Computer Vision Based Pothole Detection
  under Challenging Conditions* (see [ML-PIPELINE.md](ML-PIPELINE.md)).
- **No truly automated platform exists** - existing civic apps require
  lengthy setup before a report can be filed, and nothing in the loop is
  automated end to end.
- **Fake and unverified reports** - users can upload a photo of a bag and
  claim it is a pothole; there is no automated review, so bogus reports
  flood the system and authorities waste time on them.
- **Friction-heavy reporting** - citizens must install apps, fill long
  forms, and describe issues manually before anything reaches the right
  authority.
- **No real-time visibility** - there is no way to track exactly where
  issues are, how severe they are, or what stage of resolution they are in.
- **No accountability for authorities** - departments and MLAs are not
  tracked on response time, resolution rate, or follow-through, so nothing
  keeps them honest.

CivicOS is designed to solve all of these in a single platform.

## 2. Objectives

- Let a citizen report a civic issue with **nothing but a photo** - no forms,
  no descriptions, no prior setup.
- **Automatically verify** that the photo actually shows a civic issue using
  a multi-model AI pipeline, rejecting fake or irrelevant uploads.
- **Automatically route** every verified report to the correct GHMC
  department and escalate it to the responsible MLA without manual triage.
- Give citizens and authorities **live map-based tracking** of every issue,
  pinpoint and all.
- Create **accountability** through public track records for departments
  and MLAs, plus a citizen rewards system.
- Keep citizens engaged through comments, upvotes, disputes, verification,
  and an AI assistant.

## 3. Functional Requirements

**Citizen**

- Sign in with Google; view dashboard, feed, leaderboard, and the civic
  intelligence explorer (issues around you).
- Create a report manually (form) **or** via AI photo upload (zero-input).
- Comment, upvote, and dispute reports; confirm or reopen fixes.
- Scan a QR code at a location to pre-fill the reporting context.
- Earn civic points, badges, and ranks for verified contributions.
- Chat with the AI civic assistant.

**Department (Authority)**

- Log in via the authorities portal.
- Receive auto-assigned reports for their jurisdiction.
- Add notes, start work, upload fix photos, mark fixed, or reject with a
  reason; update status through the full workflow.

**MLA**

- Log in via the authorities portal.
- Acknowledge, forward, and follow up on escalated reports with evidence
  and photo attachments.
- Public MLA profile pages with stats and ward maps.

**System**

- Auto-assign reports to the correct authority using municipal boundary
  data; escalate to the MLA when required.
- Track every action in an immutable timeline per report.
- Send WhatsApp notifications on key events, including area-based alerts
  to residents near a newly filed report.
- Serve map, charts, nearby-places, smart-route, and assistant APIs.

## 4. Non-Functional Requirements

- **Performance** - dashboard and feed pages load fast; heavy pages use
  server components and cached queries (TanStack Query).
- **Reliability** - AI pipeline fails closed (rejects on uncertainty) and
  degrades gracefully when external APIs are down.
- **Scalability** - stateless API routes; all state in PostgreSQL; services
  are horizontally reusable.
- **Security** - role-based access (citizen / department / MLA), server-only
  secrets, session auth via NextAuth, no server code in client bundles.
- **Usability** - mobile-friendly, minimal input for reporting, live
  progress for long-running AI tasks (NDJSON/SSE streaming).
- **Maintainability** - thin API routes, all business logic centralized in
  `server/services`, clear `server/` vs `lib/` boundary.

## 5. System Overview

![CivicOS system architecture](assets/system-architecture.svg)

*CivicOS consists of a Next.js frontend, a Next.js API layer backed by
`server/` services, PostgreSQL for persistence, and external AI/geo services.
The ML subsystem is abstracted here - see [ML-PIPELINE.md](ML-PIPELINE.md)
and [ARCHITECTURE.md](ARCHITECTURE.md) for details.*

## 6. Key Features

1. **Zero-Input Reporting** - photograph the issue; the AI pipeline writes
   the title, description, category, and severity automatically.
2. **AI Photo Verification** - a vision model gates every upload, so fake
   photos (a bag, a selfie, a random object) are rejected before a report
   is ever created.
3. **QR-Code Reporting** - scan a code at the spot to attach location
   context instantly, then just take the photo.
4. **Live Map Tracking** - every report is a pinpoint on the map with
   status, category, and resolution stage; users can watch issues move
   from reported to confirmed fixed.
5. **Automated Routing & Escalation** - reports are auto-assigned to the
   correct GHMC authority by location and escalated to the MLA
   automatically.
6. **Authority Accountability** - public track records for departments and
   MLAs: response times, resolution rates, and action history.
7. **Citizen Engagement** - comments, upvotes, disputes, fix
   verification/reopening, rewards, badges, and leaderboard.
8. **Civic Intelligence** - a dedicated explorer that shows every issue
   around you: live hotspots, nearby civic places, and recent reports on
   the map, powered by aggregated report data.
9. **Area WhatsApp Alerts** - when a report is filed, residents of the
   affected area get a WhatsApp notification, so the community stays
   informed without opening the app.
10. **Smart Route** - AI-assisted route planning that flags civic issues
    along the way.
11. **AI Assistant** - a chat assistant that answers questions about the
    user's reports, MLAs, and rewards.

## 7. Automated Reporting Pipeline

The flagship flow - from photo to resolved - runs without manual triage:

1. **Capture** - citizen photographs the issue (optionally via QR scan for
   instant location context).
2. **Preprocess** - image is resized, EXIF GPS is extracted, and location
   source is validated.
3. **Verify & describe** - a vision-language model decides whether the
   image is genuinely a civic issue and generates the report metadata; a
   YOLO detector runs in parallel for geometric evidence. Fake or irrelevant
   images are rejected here.
4. **Locate & assign** - coordinates are matched to GHMC ward boundaries;
   the report is auto-assigned to the responsible authority/department.
5. **Escalate & notify** - the report is escalated to the constituency
   MLA, and WhatsApp alerts go out to the assigned authority and to
   residents of the affected area.
6. **Track** - every step is written to the report timeline and visible on
   the map for citizens and authorities.
7. **Resolve & verify** - the department acts (note, start work, upload fix
   photos, mark fixed, or reject); the citizen confirms the fix or reopens
   the report; the MLA can acknowledge, forward, or follow up.
8. **Reward** - confirmed fixes earn the citizen civic points and progress
   up the leaderboard.

## 8. User Roles & Interactions

| Role | Capabilities |
| --- | --- |
| **Citizen** | Report (manual/AI/QR), comment, upvote, dispute, verify fixes, earn rewards, chat with assistant, view maps/charts |
| **Department** | Receive assigned reports, update status, upload work/fix photos, reject with reason, view ward stats |
| **MLA** | Acknowledge/forward/follow up on escalated reports with evidence, public profile with stats and ward map |

All roles share the same report timeline, so every interaction is visible
and auditable.

## 9. Database Overview

PostgreSQL via Prisma. Core entities:

- **User** - citizens and authorities (role, points, profile)
- **Report** - title, description, category, status, severity, location,
  source (web/QR), images, assigned authority/MLA, confidence, review flag
- **TimelineEntry** - immutable action log per report (reported, assigned,
  status changed, verified, escalated, MLA actions, etc.)
- **Comment / Upvote / Dispute** - citizen engagement
- **Reward / Badge / Transaction** - civic points, badges, leaderboard
- **Enums** - roles, report statuses, categories, timeline actions,
  location sources, severity, badges

Full schema: `prisma/schema.prisma`.

## 10. API Overview

All endpoints live under `/api/v1` and return a consistent
`{ status, message, data }` envelope. Groups:

- **Reports** - list, create, detail, comments, upvote, dispute, verify
- **Authority actions** - status updates, department actions, MLA actions
- **Rewards** - citizen points, badges, leaderboard
- **Dashboard & civic intelligence** - charts, hotspots, nearby places
- **Directory** - MLA listing
- **AI/ML** - assistant chat (SSE), ML upload (NDJSON stream)
- **Smart route** - analyze, directions, summarize

Full reference with request/response examples: [API.md](API.md).
Ready-to-run curl tests: `tests/*.http`.

## 11. Technology Stack

- **Frontend:** Next.js 16 (App Router), React 19, Tailwind CSS,
  TanStack Query, Zustand, Leaflet, Recharts
- **Backend:** Next.js API routes, `server/` services layer, NextAuth
- **Database:** PostgreSQL + Prisma
- **Storage:** Vercel Blob
- **AI/Geo:** Groq (vision + text), Roboflow (YOLO), OSRM, Nominatim,
  OpenStreetMap/Overpass

Detailed rationale: [ARCHITECTURE.md](ARCHITECTURE.md).
