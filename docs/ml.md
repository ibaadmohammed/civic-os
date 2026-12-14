# CivicOS Upload Pipeline: Build Spec

**Build spec for Kiro**  
Version 1, Dec 13, 2026  
**Stack:** Next.js 16 (App Router), TypeScript strict, Prisma 6, Neon Postgres, Vercel.

## 0. Rules for the Implementer

1. Never print, log, commit or write secret values (API keys, tokens, DB URLs) into any file, chat message or commit. Refer to env var names only. Confirm `.env` is in `.gitignore`.
2. Before writing code against any third-party API (Groq, Roboflow, Vercel Blob, rate-limit store), read its current official docs and follow them, not memory. If the docs and this spec disagree, stop and report.
3. No invented numbers anywhere: not in code comments, UI text, docs or reports. Thresholds in this spec are starting values, not results.
4. No confidence boosting and no fake progress. Every UI layer step must come from a real server event.
5. No per-layer public endpoints. Each paid API is reachable only through the one pipeline route.
6. Stay in scope. If something not listed here seems to need deleting or redesigning, ask first.
7. Work on branch `feat/pipeline`. One commit per phase. Run typecheck and lint before each commit.
8. After each phase report: what changed, how to verify it, anything surprising.

## 1. Goal

The user uploads one photo and nothing else. The system decides whether it is a civic issue, identifies it, writes the report, finds the location and the responsible MLA, and publishes it. No name and no form. Login is Google sign-in only, so every upload comes from a real Google account.

### Four Real Layers

| Layer | Job | Tech |
|---|---|---|
| 1. Filter | Reject photos that are not civic issues | Groq vision model |
| 2. Detect | Find known issue types with boxes and confidence | Roboflow hosted detector |
| 3. Analyze | Verify using the detector hints; write title, description, tags, severity, category | Groq vision model, JSON output, Zod |
| 4. Publish | Store image, find ward and MLA, save report, notify | sharp, Vercel Blob, Prisma, Turf |

**Why a cascade:** The base paper shows a detector alone is unreliable in harsh conditions such as rain and standing water. Layer 1 removes junk before it can cause false alarms. Layer 3 can overrule a weak detector. The project may only claim what the evaluation in section 9 measures.

### Pipeline Flow

```text
BROWSER                                   SERVER: POST /api/reports (streams events)

resize to max 1280px JPEG
read EXIF GPS (before resizing)
get geolocation if camera
send image + lat/lng + source  ------->   Layer 1 Filter and Layer 2 Detect (in parallel)
                                           reject early if Layer 1 says not a civic issue
                                           Layer 3 Analyze (image + detector hints) -> fuse category
                                           Layer 4 Publish (sharp, Blob, ward, MLA, DB, notify)

show each layer as events arrive  <----   one JSON line per event, final line has reportId
```

## 2. Fixed Decisions

- Next.js only. No other server. No Python anywhere in the repo.
- Vision model: `Groq qwen/qwen3.8-27b`, read from env `VISION_MODEL`, never hard-coded. It appears in this project's Groq model list.
- Detector: Roboflow hosted API. No training: the team dataset has 15 images, far too few. Use a public pretrained model chosen in Phase 3.
- Categories: keep the existing 13-value `ReportCategory` enum. The detector covers 5 of them. The VLM may assign any.
- Upload requires Google sign-in (NextAuth), as the current route does. Every report has a `createdById`.
- Images go to Vercel Blob. Never to `public/`.
- Libraries: `groq-sdk`, `zod`, `sharp`, `@vercel/blob`, `exifr`, Turf `booleanPointInPolygon`. Rate limiting uses Postgres, so no extra library or service. Use built-in `fetch`, not axios.

## 3. Data Model

Only one migration exists today and the Ward and Mla tables are empty. Test every migration on a Neon branch first. If legacy rows must survive, write the migration SQL by hand where Prisma cannot cast.

### Enums

```prisma
enum ReportSource {
  WEB
  QR
}

enum Severity {
  LOW
  MEDIUM
  HIGH
  CRITICAL
}

enum LocationSource {
  GPS
  EXIF
  MANUAL
}
```

### Report Model Changes

```prisma
model Report {
  // changed
  // createdById stays required: no change, every upload is signed in
  reportSource  ReportSource   @default(WEB)   // was free-text String?; map null to WEB

  // removed: reporterName, mapAreaText, locationText

  // kept: citizenPhotoUrl is now the main photo URL; areaName stays but is derived server-side

  // added
  severity           Severity?
  tags               String[]
  aiConfidence       Float?
  categorySource     String?          // VLM or DETECTOR
  needsReview        Boolean          @default(false)
  locationSource     LocationSource?
  locationAccuracyM  Float?
  pipelineRun        PipelineRun?
}
```

### PipelineRun Model

```prisma
model PipelineRun {
  id             String   @id @default(uuid())
  createdAt      DateTime @default(now())
  outcome        String   // PUBLISHED, REJECTED_BY_FILTER, FAILED
  rejectReason   String?
  detectorModel  String?
  gate           Json?
  detections     Json?
  analysis       Json?
  finalCategory  ReportCategory?
  totalMs        Int?
  userId         String?   // for the Postgres rate limiter
  @@index([userId, createdAt])
  reportId       String?  @unique
  report         Report?  @relation(fields: [reportId], references: [id])
}
```

### Additional Data Model Requirements

- Latitude and longitude stay nullable for legacy rows. The pipeline always sets them.
- Keep `mlaName` and `constituencyName` as text snapshots. The authority dashboard filters by `mlaName` equal to the user name, so it must keep working. Also set `assignedMlaId` and `wardId` when rows exist.
- Before removing fields, grep every use and fix compile errors. `createdById` stays required, so no null handling is needed.
- PipelineRun also records rejected uploads, which never become Reports. That data feeds the evaluation. Each row also stores the `userId` (indexed with `createdAt`), which the rate limiter counts (section 7).

## 4. Pipeline Layers (All in `ml/pipeline/`)

Files:

```text
types.ts
config.ts
prompts.ts
gate.ts
detect.ts
analyze.ts
fuse.ts
location.ts
mla.ts
storage.ts
run.ts
```

Every file here that uses a secret starts with `import 'server-only'`, so it can never be bundled into the browser.

### Layer 1: Filter (`gate.ts`)

- Output validated by Zod:

  ```ts
  {
    is_civic_issue: boolean,
    confidence: 0..1,
    reason: string (max 120)
  }
  ```

- Use the JSON mode or structured-output option from Groq docs, then Zod. One retry on invalid JSON.
- Reject only when `is_civic_issue` is false and confidence is at least `0.7` (starting value). Between thresholds, continue and set `needsReview`.
- Fail closed. On API error or timeout, retry once, then return a 503 try-again message. Never publish an unfiltered photo.

### Layer 2: Detect (`detect.ts`)

- Interface:

  ```ts
  Detector.detect(jpeg: Buffer): Promise<Detection[]>
  ```

  Where `Detection` is:

  ```ts
  {
    label,
    category,
    confidence,
    box
  }
  ```

  With the box normalised `0..1`.

- Roboflow implementation. Verify the endpoint and auth against current docs. Docs examples show `serverless.roboflow.com/{project}/{version}`; earlier notes also mentioned a workspace segment. Confirm which applies to the chosen model.
- Keep the label-to-category map per model in `config.ts`. For reference, the old map was:
  - `drainage` to `DRAINAGE_SEWAGE`
  - `garbage_overflow` to `GARBAGE`
  - `pothole` to `POTHOLES`
  - `road_damage` to `ROAD_DAMAGE`
  - `waterlogging` to `FLOODING`
- Start a timeout of about 8 s. On failure return an empty list and record the error. A failed detector must not block publishing.
- Layers 1 and 2 start in parallel. Emit events in layer order.

### Layer 3: Analyze (`analyze.ts`)

- Input: the image plus detector hints as text (may be empty). The prompt must say hints can be wrong and the image decides.
- Zod output:
  - `category` (enum of the 13)
  - `confidence`
  - `title` (max 80 chars)
  - `description` (max 400)
  - `severity`
  - `tags` (max 6, each max 24)
  - `conditions` (`CLEAR`, `RAIN`, `WATERLOGGED`, `NIGHT`, `OTHER`)
- Use non-thinking mode if the API offers it and keep temperature low. Measure latency.
- Treat model output as untrusted: enums only, trimmed, length-capped, rendered as plain text, never as HTML.

### Fusion (`fuse.ts`, Pure Function with Unit Tests)

1. If VLM confidence is at least `0.6`, use the VLM category (`categorySource VLM`).
2. Else if the top detection confidence is at least `0.5`, use the detector category (`categorySource DETECTOR`).
3. Else use the VLM category and set `needsReview`.

Also record `agree` (detector top category equals VLM category) in PipelineRun.

Thresholds are starting values. Tune them only on evaluation images you do not report results on.

### Layer 4: Publish (`run.ts`, `storage.ts`)

1. `sharp`: apply `.rotate()` first (orientation), resize to max 1280px, re-encode JPEG. Do not call `withMetadata`, so EXIF and GPS are stripped.
2. Upload to Vercel Blob with a random filename. Store the URL in `citizenPhotoUrl`.
3. Resolve ward, area, constituency and MLA (section 5).
4. Create Report (status `REPORTED`, then `ASSIGNED` if an MLA was found), the IssueTimeline entries and the PipelineRun.
5. Send the existing WhatsApp notification without blocking the response (use `after()` from `next/server`, verify in Next 16 docs).

## 5. Location and MLA

### Client Side

- Camera capture: use `navigator.geolocation` (high accuracy).
- Gallery photo: read EXIF GPS with exifr before resizing. If there is no GPS, show the existing Leaflet map once so the user drops a pin (`locationSource MANUAL`).

### Server Side

- Validate the point lies inside a GHMC ward polygon in `public/data/ghmc-wards.geojson` (848 KB, load once per instance). If not, reject as outside the supported area.
- The repo has no constituency polygons and the Ward and Mla tables are empty. Steps:

  1. Inspect `ghmc-wards.geojson` and report its property keys, ward count and whether any constituency or circle information exists.
  2. Find Telangana assembly constituency boundaries for the GHMC area from a reputable open source (check the licence), and the current MLA of each constituency from official election results. Report sources. Do not fill MLA names from memory.
  3. STOP and report before committing any boundary or MLA data.
  4. Then add `prisma/seed.ts` for Ward and Mla. Keep `public/data/areaToMla.ts` as a fallback until verified.
  5. If a point matches no constituency, leave the MLA fields null and set `needsReview`.

## 6. API and UI

### API

`POST /api/reports` replaces both old create routes.

- Node runtime, `maxDuration` 60.
- Multipart fields: `image`, `lat`, `lng`, `locationSource`, `accuracyM` (optional), `source` (web or qr, from a query param on the QR link).
- Validate with Zod.
- A signed-in session is required (use `requireServerSession` as the current route does); return 401 otherwise.
- Existing GET handlers stay.

### Response Format

The response is `application/x-ndjson`, one object per line:

```json
{ "event": "layer", "layer": 1, "status": "running" }
{ "event": "layer", "layer": 1, "status": "passed" }
{ "event": "rejected", "layer": 1, "reason": "..." }
{ "event": "layer", "layer": 3, "status": "passed", "category": "POTHOLES" }
{ "event": "done", "reportId": "..." }
{ "event": "error", "message": "..." }
```

### Upload Page

The `/upload` page has no form fields:

1. One button to take or choose a photo (accept image, capture environment).
2. In the browser: read EXIF GPS, resize with canvas to max 1280px JPEG, get geolocation if camera.
3. Show the four layers (Filter, Detect, Analyze, Publish) as rows driven by stream events. A rejection shows the reason and a try-another-photo button.
4. A result card with photo, title, category, severity, tags, area, MLA and a link to the report. Optionally draw detector boxes when detections exist.

- Put the stream logic in `hooks/useReportPipeline.ts` and the pieces in `components/upload/`.
- Keep `/upload` protected in `lib/protectedRoutes.ts`.
- QR links go through Google sign-in and return to `/upload`.

### Remove from the Old Page

- The live-camera loop (it called the API every second and would burn quota).
- The manual form.
- The area dropdown.
- The address search.

## 7. Abuse and Privacy

- Rate-limit `POST /api/reports` per signed-in user, using Postgres.
  - Starting values: 5 uploads per 10 minutes and 30 per day.
  - Before calling any paid API, count that user's PipelineRun rows from the last 10 minutes and the last 24 hours.
  - Create the PipelineRun row at the start of the request, so rejected and failed runs count too.
  - No Redis or other extra service is needed.
- Validate that the upload is a real image: decode with sharp, enforce a size limit, allow only image types.
- Stored images carry no EXIF or GPS. Do not store IP addresses.
- Cloudflare Turnstile only if spam actually appears.

## 8. Cleanup

### Delete

- `ml/server.js`
- `ml/package.json`
- `ml/inference.py`
- `ml/train.py`
- `ml/classes.txt`
- `ml/dataset.yaml`
- `ml/ML_INTEGRATION_GUIDE.md` (outdated)
- `ml/dataset/` (15 images, unusable for training)
- `app/api/ml/detect`
- `app/api/reports/quick`
- `lib/qrGuestUser.ts` (after confirming nothing else imports it)
- env var `ML_SERVICE_URL`
- `express`, `cors`, `multer` from `package.json` if nothing else uses them.

### ML Directory Structure

Make `ml/` the single home for all ML code:

```text
ml/
├── pipeline/
│   ├── types.ts
│   ├── config.ts
│   ├── prompts.ts
│   ├── gate.ts
│   ├── detect.ts
│   ├── analyze.ts
│   ├── fuse.ts
│   ├── location.ts
│   ├── mla.ts
│   ├── storage.ts
│   └── run.ts
├── eval/
└── README.md
```

Leave the smart-route text summary route (Groq text model in `AI_MODEL`) unchanged.

## 9. Evaluation (The Evidence for the Report)

`scripts/evaluate.ts`, run with `npx tsx`. No Python.

### Inputs

- `ml/eval/images/`
- `ml/eval/labels.csv` (`filename,true_category`)

`true_category` is one of:

- `POTHOLES`
- `ROAD_DAMAGE`
- `DRAINAGE_SEWAGE`
- `GARBAGE`
- `FLOODING`
- `NONE`

### Dataset Collection

- Team task, not Kiro: collect about 150 images.
- 20 to 30 per category, preferring rain, standing water and night, plus 40 to 50 NONE photos (food, people, buildings).
- Record the source and licence of each web image in `ml/eval/SOURCES.md`.

### Evaluation Process

- Per image, run and cache raw outputs in `ml/eval/cache/` (gitignored):
  - gate
  - detector
  - analyze with hints
  - analyze without hints
- Re-runs read the cache.
- Pace calls to respect rate limits and resume after failures.

### Compare Three Setups

Compare at image level (did the system give the right category for the photo):

- **A:** Detector alone (top class, or NONE if empty).
- **B:** VLM alone (gate and analyze, no hints).
- **C:** Full pipeline with fusion.

### Metrics

- Accuracy on issue images.
- False-alarm rate on NONE images.
- A per-category confusion matrix.
- Accuracy split by conditions.

Print them and write CSVs to `ml/eval/results/`.

**Important:**

- Print the image count next to every metric.
- Never put box-level numbers from the base paper next to these image-level results.

### Optional Experiment

- `sharp` enhancement before the detector, on versus off.
- Pick one method (`normalize` or `clahe`) and name it correctly in docs.
- Default is off.
- Keep it only if it helps on this set.

## 10. Build Order and Acceptance Checks

### Phase 0: Setup

- Create the branch.
- Confirm `.env` is ignored.
- Check whether any key ever entered git history and report yes or no only.
- Delete the ml server files.

**Acceptance:** `npm run build` runs. The old upload page may be broken until Phase 6.

### Phase 1: Schema

- Migrate on a Neon branch first, then fix compile errors.

**Acceptance:** Migration applies, existing rows intact, feed and dashboard pages still render.

### Phase 2: Vision Layer

- `gate.ts`
- `analyze.ts`
- `scripts/try-vision.ts <image>`

**Acceptance:** Runs on 10 sample photos with valid Zod output, bad JSON is retried, API errors are handled.

### Phase 3: Detector

- Search Roboflow Universe for public object-detection models covering potholes, road damage, garbage and waterlogging or drainage.
- Report 3 candidates with:
  - URL
  - classes
  - licence
  - uploader-reported metrics (label them as uploader-reported, not ours)
  - hosted-API usability
  - per-image credit rate.
- STOP so a human picks, then implement.

### Phase 4: Location and MLA

- Section 5, including its stop point.

### Phase 5: Pipeline Route

- The streaming endpoint, storage and publish.

**Acceptance:** A curl with an image streams events, creates a row and a blob. A rejected photo creates no Report.

### Phase 6: Upload UI and Removal of the Old UI

**Acceptance:** Full flow works on a phone against a Vercel preview.

### Phase 7: Abuse Protection

- Section 7.

### Phase 8: Evaluation Script

- Section 9.

## 11. Environment Variables (Names Only)

### Existing

- `AI_API_KEY` (Groq)
- `AI_MODEL` (text model, used by smart-route).

### New

- `VISION_MODEL`
- `ROBOFLOW_API_KEY`
- `ROBOFLOW_MODEL`
- `BLOB_READ_WRITE_TOKEN`

Nothing new for rate limiting (it uses Postgres).

## 12. Later, Not Now

- Duplicate detection (same category within a short distance becomes an upvote).
- Replace the `mlaName` string match with a foreign key.
- A report-is-wrong button.
- Turnstile.
- A custom-trained detector if a much larger dataset exists.