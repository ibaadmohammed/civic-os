# CivicOS - ML Integration Guide

This guide is for the **ML developer (and any AI coding agent)** integrating object detection into **CivicOS**.

**Your scope:** You only need to build the ML backend in `/ml` (Node.js + Express) and integrate it into the **`/upload`** page. Do **not** modify other pages (Dashboard, Feed, Authorities, Smart Route, Leaderboard, Auth, etc.).

---

## 1. Getting Started (Run the Project First)

1. **Clone your fork and add `upstream`:**
   ```bash
   git clone https://github.com/ibaadmohammed/civic-os
   cd civic-os
   git remote add upstream https://github.com/mtalhasid/civic-os
   git fetch upstream
   ```
   *(Anytime you want the latest main repo updates: `git checkout main && git pull upstream main && git push origin main`)*

2. **Add `.env` in the project root** (ask the project owner for the actual values):
   ```env
   DATABASE_URL="postgresql://..."
   NEXTAUTH_URL="http://localhost:3000"
   NEXTAUTH_SECRET="your-secret"
   NEXT_PUBLIC_APP_URL="http://localhost:3000"

   # Optional / Existing integrations
   CLOUDINARY_CLOUD_NAME=""
   CLOUDINARY_UPLOAD_PRESET=""
   GEMINI_API_KEY=""
   WHATSAPP_NOTIFICATIONS_ENABLED="false"
   TWILIO_ACCOUNT_SID=""
   TWILIO_AUTH_TOKEN=""
   TWILIO_WHATSAPP_FROM=""
   WHATSAPP_AREA_SUBSCRIBERS=""

   # Add this for your ML Express server
   ML_SERVICE_URL="http://localhost:4000"
   ```

3. **Install, generate Prisma client, build, and run:**
   ```bash
   npm i
   npx prisma generate
   npm run build
   npm run dev
   ```
   The Next.js app runs at `http://localhost:3000`.

---

## 2. Tech Stack & Codebase Map

- **Framework:** Next.js 16 (App Router, TypeScript, Tailwind CSS)
- **Database & ORM:** PostgreSQL + Prisma (`prisma/schema.prisma`)
- **Auth:** NextAuth (`proxy.ts` + `lib/protectedRoutes.ts`). Note: `/upload` requires login.
- **Image Storage:** Cloudinary (`lib/cloudinaryUpload.ts`)

### Files You Will Work With

| Purpose | File Path | Notes |
| --- | --- | --- |
| **Upload & ML UI Page** | `app/(pages)/upload/page.tsx` | Route: `/upload` (protected by login). Currently a standard report form. **Add Photo Detection + Live Camera Detection here.** |
| **ML Proxy API (Create this)** | `app/api/ml/detect/route.ts` | Forwards uploaded images / camera frames from Next.js to `process.env.ML_SERVICE_URL`. |
| **Save Report API** | `app/api/reports/route.ts` | `POST /api/reports` (`multipart/form-data`). Uploads `mainImage` + `bodyImages` to Cloudinary and creates a `Report` in PostgreSQL. |
| **Category List (Frontend)** | `lib/reportCategories.ts` | `REPORT_CATEGORIES` dropdown options used by `/upload`. |
| **Database Schema** | `prisma/schema.prisma` | `Report` model and `ReportCategory` enum. |
| **Your Express ML Server** | `ml/` (create in root) | Standalone Node + Express + TensorFlow.js (`@tensorflow/tfjs-node`, COCO-SSD, or YOLO) running on port `4000`. |

---

## 3. Architecture: Next.js ↔ Node/Express (`/ml`)

Keep your TensorFlow.js / YOLO / COCO-SSD code inside **`/ml`** as a standalone Express server instead of inside Next.js API routes. Native TensorFlow bindings (`@tensorflow/tfjs-node`) do not bundle cleanly with Next.js/Webpack.

```text
Browser (/upload)
   ├── 1. Photo Upload OR Live Camera Frame (Blob)
   │        │
   │        ▼
   │   Next.js API Proxy: POST /api/ml/detect
   │        │  (forwards multipart/form-data to ML_SERVICE_URL)
   │        ▼
   │   Express ML Server (/ml): POST http://localhost:4000/detect
   │        │  (runs YOLO / COCO-SSD / TF.js inference)
   │        ▼
   │   Returns detections + bounding boxes + suggestedCategory
   │
   └── 2. Pre-fills category/title/preview -> Submit to POST /api/reports
```

Why proxy through `app/api/ml/detect/route.ts`?
- No CORS headaches in the browser.
- The frontend only ever calls `/api/ml/detect`, regardless of where `/ml` is hosted later.

---

## 4. The Two Features to Build on `/upload`

### Feature 1: Photo Upload Detection
1. User selects/drops an image in `app/(pages)/upload/page.tsx`.
2. Immediately (or on clicking **"Detect Damage"**), send the image `File` as `FormData` (`image`) to `POST /api/ml/detect`.
3. Display:
   - Bounding boxes drawn over the image preview (using an HTML `<canvas>` overlay or SVG),
   - Detected issue label(s) & confidence score (e.g. `Pothole - 91%`),
   - Auto-select the `category` dropdown from `suggestedCategory` (e.g. `POTHOLES`) and optionally suggest a `title` / `description`.
4. User reviews/edits location + details and submits the form to `POST /api/reports` as usual.

### Feature 2: Live Camera Detection
1. Add a **"Live Camera"** tab/toggle on `app/(pages)/upload/page.tsx`.
2. Open the webcam/phone camera using `navigator.mediaDevices.getUserMedia({ video: { facingMode: "environment" } })` into a `<video>` element.
3. Every **500ms–1000ms** (throttled so the Express server isn't flooded):
   - Draw the current video frame onto an offscreen `<canvas>`,
   - Export it with `canvas.toBlob(..., "image/jpeg", 0.8)`,
   - Send it to `POST /api/ml/detect`,
   - Draw returned bounding boxes & labels on a transparent overlay `<canvas>` positioned on top of the `<video>`.
4. Add a **"Capture Frame & Use for Report"** button that takes the current frame `Blob` as `mainImage` (`File`), fills the `category`, and lets the user submit to `POST /api/reports`.

*(Alternative for Feature 2: If you prefer 30 FPS client-side detection, you can run `@tensorflow-models/coco-ssd` directly in the browser on `/upload` and still use `/ml` for server-side photo verification. Using the Express `/detect` endpoint for both keeps all ML logic in `/ml`.)*

---

## 5. Exact Express API Contract (`/ml`)

Your Express server in `/ml` (e.g., `ml/server.js` or `ml/index.js`) should expose:

### `GET /health`
Returns server/model readiness:
```json
{
  "ok": true,
  "model": "yolo-civic-v1"
}
```

### `POST /detect`
- **Content-Type:** `multipart/form-data`
- **Field name:** `image` (JPEG / PNG / WebP file or live-camera frame blob)
- **Response (`200 OK`):**
```json
{
  "detected": true,
  "suggestedCategory": "POTHOLES",
  "summary": "Detected 1 pothole (89% confidence)",
  "imageWidth": 640,
  "imageHeight": 480,
  "detections": [
    {
      "label": "pothole",
      "category": "POTHOLES",
      "confidence": 0.89,
      "bbox": {
        "x": 120,
        "y": 240,
        "width": 180,
        "height": 110
      }
    }
  ]
}
```
- If nothing is detected, return `200 OK` with:
```json
{
  "detected": false,
  "suggestedCategory": "OTHER",
  "summary": "No urban infrastructure damage detected",
  "detections": []
}
```

> **Tip for `bbox`:** Return pixel coordinates relative to `imageWidth` and `imageHeight` (or normalized `0..1` coordinates, as long as your `/upload` canvas matches the same convention).

---

## 6. CivicOS `ReportCategory` Mapping

Your Express backend's `suggestedCategory` **must** match CivicOS's Prisma `ReportCategory` enum (`prisma/schema.prisma`):

| Model Detection Example | CivicOS `ReportCategory` |
| --- | --- |
| Pothole / road crater | `POTHOLES` |
| Road crack / broken asphalt | `ROAD_DAMAGE` |
| Trash / litter / waste pile | `GARBAGE` |
| Illegal dumping | `ILLEGAL_DUMPING` |
| Water pipe leak / puddle from pipe | `WATER_LEAKAGE` |
| Open drain / sewage overflow | `DRAINAGE_SEWAGE` |
| Broken / unlit streetlight | `STREETLIGHT` |
| Broken traffic light | `TRAFFIC_SIGNAL` |
| Stray dog / cattle on road | `STRAY_ANIMALS` |
| Footpath encroachment | `ENCROACHMENT` |
| Damaged building / structure | `BUILDING` |
| Waterlogging / flood | `FLOODING` |
| Fallback / unrecognized | `OTHER` |

> **Important note:** `BUILDING` and `FLOODING` exist in `prisma/schema.prisma`, but are currently missing from `lib/reportCategories.ts` and `REPORT_CATEGORY_VALUES` in `app/api/reports/route.ts`. If your model outputs `BUILDING` or `FLOODING`, add them to both files.

---

## 7. `POST /api/reports` Contract (Existing Endpoint)

When the user submits the form on `/upload`, `app/api/reports/route.ts` expects `multipart/form-data` with:
- `title` (string, required)
- `areaName` (string, required - selected from `AREA_TO_MLA` in `public/data/areaToMla.ts`)
- `description` (string, required)
- `category` (string, required - one of the valid `ReportCategory` values)
- `mapAreaText` (string, optional)
- `latitude` (number string, optional)
- `longitude` (number string, optional)
- `mainImage` (`File`, optional - uploaded to Cloudinary)
- `bodyImages` (`File[]`, optional, up to 4 - uploaded to Cloudinary)

---

## 8. Database / Prisma Changes (Optional)

If you want to save ML metadata in PostgreSQL (e.g., detected label, confidence score, or bounding box JSON):

1. Open **`prisma/schema.prisma`** and add fields to `model Report` (around line 53), for example:
   ```prisma
   mlLabel       String?
   mlConfidence  Float?
   mlDetections  Json?
   ```
2. Run a Prisma migration and regenerate the client:
   ```bash
   npx prisma migrate dev --name add_ml_fields
   npx prisma generate
   ```
3. Update `app/api/reports/route.ts` to read those fields from `formData` and store them in `prisma.report.create(...)`.

---

## 9. Running Both Servers Locally

Terminal 1 (Next.js frontend + API):
```bash
npm run dev
```

Terminal 2 (Your Express ML server in `/ml`):
```bash
cd ml
npm install
node server.js
```

Verify by logging into `http://localhost:3000`, visiting `http://localhost:3000/upload`, and testing both **Photo Upload** and **Live Camera** detection.

---

## 10. Notes for AI Agents Working on This Integration

- Use `@/` path aliases in Next.js (`@/lib/...`, `@/app/...`).
- Keep `app/(pages)/upload/page.tsx` as a `"use client"` component.
- Do **not** remove `"/upload"` from `lib/protectedRoutes.ts` or `proxy.ts` unless auth rules change.
- Do **not** break the existing `POST /api/reports` `multipart/form-data` fields, Prisma timeline creation (`IssueTimeline`), or Cloudinary upload flow.
- Keep all ML model loading and TensorFlow/Express dependencies inside `/ml/package.json` (separate from the root `package.json`).
- After editing Next.js files, run `npm run build` to verify TypeScript and Next.js compilation pass.

---

## 11. Contributing & Pushing Your Changes

Keep your changes isolated on a feature branch and **only push the files you actually changed** (never run `git add .` blindly and **never** push `node_modules/`, `.env`, logs, or unnecessary/temp files).

1. **Add a `.gitignore` inside `ml/` (`ml/.gitignore`)** *(important: the root `.gitignore` only ignores `/node_modules`, NOT `ml/node_modules`)*:
   ```gitignore
   node_modules/
   .env*
   *.log
   tmp/
   uploads/
   # Add downloaded/cached model weight files if large (e.g. *.onnx, *.pb, models/)
   ```
   *(If you generate any other temp/unnecessary files anywhere else, add them to `.gitignore` before committing.)*

2. **Create a new branch from `main`:**
   ```bash
   git checkout main
   git pull upstream main
   git checkout -b feat/ml-detection
   ```

3. **Check what you changed** (verify `node_modules`, `.env`, and unrelated files do NOT appear):
   ```bash
   git status
   ```

4. **Stage ONLY your changed/new files** (for example `ml/`, `app/(pages)/upload/page.tsx`, `app/api/ml/detect/route.ts`):
   ```bash
   git add ml/ app/(pages)/upload/page.tsx app/api/ml/detect/route.ts
   ```
   *(If you modified `prisma/schema.prisma` or `lib/reportCategories.ts`, include only those specific files as well.)*

5. **Commit and push to your fork (`origin`):**
   ```bash
   git commit -m "feat: add ML detection on /upload"
   git push -u origin feat/ml-detection
   ```

6. **Open a Pull Request** on GitHub from `ibaadmohammed/civic-os` (`feat/ml-detection`) → `mtalhasid/civic-os` (`main`).
