# CivicOS Pipeline - Remaining Phases

**Current Status:** Phases 0-3 Complete ✅  
**Remaining:** Phases 4-8  
**Estimated Time:** 15-20 hours total

---

## ✅ **Completed Phases**

### Phase 0: Setup & Cleanup ✅
- Deleted old ML server files (Python, Express)
- Created `feat/pipeline` branch
- Removed unused dependencies

### Phase 1: Schema Migration ✅
- Added 3 new enums: `ReportSource`, `Severity`, `LocationSource`
- Created `PipelineRun` model
- Modified `Report` model (added ML fields, removed unused fields)
- Migration applied to Neon database

### Phase 2: Vision Layer ✅
- Built `ml/pipeline/gate.ts` - Layer 1 (Content Filtering)
- Built `ml/pipeline/analyze.ts` - Layer 3 (Metadata Generation)
- Uses Groq Vision API (`qwen/qwen3.8-27b`)
- Fail-closed design with retry logic
- Test script: `scripts/try-vision.ts`

### Phase 3: Detector Layer ✅
- Built `ml/pipeline/detect.ts` - Layer 2 (Object Detection)
- Built `ml/pipeline/fuse.ts` - Category Fusion logic
- Uses Roboflow API (COS40007 model selected)
- Covers 3 of 5 categories (potholes, garbage, road damage)
- Test scripts: `scripts/try-detector.ts`, `scripts/try-pipeline.ts`

---

## 🔄 **Phase 4: Location & MLA Lookup** ⏱️ 2-3 hours

### Goal
Automatically determine ward, constituency, and MLA from GPS coordinates.

### Data Collection (Do with ChatGPT Research)

**Use these prompts:**

#### Prompt 1: Constituency Boundaries
```
I need GeoJSON or Shapefile data for Telangana Legislative Assembly constituencies that cover the Greater Hyderabad Municipal Corporation (GHMC) area.

Requirements:
1. Must be from an official or reputable open data source (Election Commission of India, DataMeet, OpenCity, state government, etc.)
2. Must have polygon boundaries for each constituency
3. Must include constituency names
4. Must be open license (CC BY, Public Domain, ODbL, or similar)
5. Data should be current (post-2018 delimitation)

Please provide:
- Direct download links to the GeoJSON/Shapefile
- Source attribution and license information
- List of constituencies covered in GHMC area
- Format and structure of the data

If multiple sources exist, rank them by:
1. Official government source (highest priority)
2. Data quality and completeness
3. License permissiveness
4. Recency of data
```

#### Prompt 2: Current MLA Information
```
I need current MLA (Member of Legislative Assembly) information for Telangana constituencies within the Greater Hyderabad Municipal Corporation (GHMC) area.

For each constituency, provide:
1. Constituency name (official)
2. Current MLA name
3. Political party
4. Year elected
5. Contact information (if publicly available)

Requirements:
- Data must be from official sources (Election Commission of India, Telangana Legislative Assembly website, or verified news sources)
- Must be current as of 2024
- Include only constituencies that overlap with GHMC area

Format the response as:
- Constituency: [Name]
- MLA: [Full Name]
- Party: [Party Name]
- Elected: [Year]
- Phone: [If available]
- Email: [If available]

Also confirm: Are these the 20 constituencies?
Amberpet, Bahadurpura, Charminar, Goshamahal, Jubilee Hills, Karwan, Khairatabad, Kukatpally, Lal Bahadur Nagar, Malakpet, Musheerabad, Nampally, Qutbullapur, Sanathnagar, Secunderabad, Serilingampally, Uppal, Yakutpura, plus 2 others?
```

#### Prompt 3: Ward Mapping (Optional)
```
I have a GeoJSON file with 150 GHMC ward boundaries. I need to map each ward to its parent Telangana Legislative Assembly constituency.

Can you help me understand:
1. How many wards typically fall under each constituency in GHMC?
2. Is there a public dataset that maps GHMC ward numbers to constituencies?
3. Are there any official documents from GHMC or Election Commission that show this mapping?

If no ready-made mapping exists, what's the best approach to generate it programmatically using the ward GeoJSON and constituency GeoJSON?
```

### What to Build

**Files to create:**
- `ml/pipeline/location.ts`
- `ml/pipeline/mla.ts`
- `prisma/seed.ts`

**Functions needed:**

#### `ml/pipeline/location.ts`
```typescript
// Validate point is inside GHMC
export async function validateInGHMC(
  lat: number, 
  lng: number
): Promise<{ valid: boolean; wardName?: string }>;

// Find constituency from coordinates
export async function findConstituency(
  lat: number, 
  lng: number
): Promise<{ name: string; id: string } | null>;

// Get area name via reverse geocoding (fallback)
export async function getAreaNameFromCoords(
  lat: number, 
  lng: number
): Promise<string | null>;
```

#### `ml/pipeline/mla.ts`
```typescript
// Lookup MLA by constituency
export async function lookupMlaByConstituency(
  constituencyName: string
): Promise<{ id: string; name: string; party: string } | null>;

// Find ward in database
export async function findWardByPoint(
  lat: number, 
  lng: number
): Promise<Ward | null>;
```

#### `prisma/seed.ts`
```typescript
// Seed Ward table from ghmc-wards.geojson
// Seed Mla table from constituency data
async function main() {
  // Parse GeoJSON
  // Create Ward entries (~150)
  // Create Mla entries (~20)
}
```

### Data to Add to `public/data/`

After ChatGPT finds the data:
1. Download constituency GeoJSON
2. Save as `public/data/telangana-constituencies.geojson`
3. Verify license allows use
4. Document source in `docs/data-sources.md`

### Testing

```bash
# Test location lookup
npx tsx scripts/try-location.ts 17.4435 78.3772
# Should show: Ward, Constituency, MLA

# Run seed script
npm run seed
# Should populate Ward and Mla tables
```

### Acceptance Criteria
- ✅ Point-in-polygon check works for GHMC boundary
- ✅ Constituency lookup from lat/lng works
- ✅ MLA assignment is correct
- ✅ Ward and Mla tables populated
- ✅ Works for 20 test coordinates across different areas

---

## 🚀 **Phase 5: Pipeline Orchestrator & Storage** ⏱️ 4-5 hours

### Goal
Combine all layers into one streaming endpoint with image storage.

### What to Build

**Files to create:**
- `ml/pipeline/storage.ts`
- `ml/pipeline/run.ts`
- `app/api/reports/route.ts` (replace existing)

**Functions needed:**

#### `ml/pipeline/storage.ts`
```typescript
// Process and upload image to Vercel Blob
export async function processAndStoreImage(
  imageBuffer: Buffer
): Promise<{ url: string; width: number; height: number }>;

// Steps:
// 1. sharp: rotate (EXIF orientation)
// 2. sharp: resize max 1280px
// 3. sharp: strip EXIF/GPS metadata
// 4. Upload to Vercel Blob with random filename
// 5. Return blob URL
```

#### `ml/pipeline/run.ts`
```typescript
// Main pipeline orchestrator
export async function runPipeline(
  imageBuffer: Buffer,
  metadata: {
    lat?: number;
    lng?: number;
    locationSource?: string;
    accuracyM?: number;
    userId: string;
    source: 'WEB' | 'QR';
  }
): AsyncGenerator<PipelineEvent, PipelineResult>;

// Yields events:
// { event: 'layer', layer: 1, status: 'running' }
// { event: 'layer', layer: 1, status: 'passed' }
// { event: 'layer', layer: 2, status: 'running' }
// ...
// { event: 'done', reportId: 'uuid' }

// Steps:
// 1. Create PipelineRun (for rate limiting)
// 2. Run Layer 1 & 2 in parallel
// 3. If rejected by Layer 1, stop and return
// 4. Run Layer 3 (with detector hints)
// 5. Fusion to pick category
// 6. Process & store image
// 7. Location/MLA lookup
// 8. Create Report + Timeline entries
// 9. Send WhatsApp notification (async)
```

### API Route Updates

**Replace `app/api/reports/route.ts` POST:**
```typescript
export const runtime = 'nodejs';
export const maxDuration = 60;

export async function POST(request: Request) {
  // 1. Require session
  // 2. Check rate limit (count PipelineRun in last 10min/24h)
  // 3. Parse multipart: image, lat, lng, locationSource, source
  // 4. Validate image (sharp decode, size limit)
  // 5. Stream response as NDJSON
  // 6. For each event from runPipeline(), write JSON line
  // 7. Return final reportId
}
```

### Response Format (NDJSON)

```
{ "event": "layer", "layer": 1, "status": "running" }
{ "event": "layer", "layer": 1, "status": "passed" }
{ "event": "layer", "layer": 2, "status": "running" }
{ "event": "layer", "layer": 2, "status": "passed" }
{ "event": "layer", "layer": 3, "status": "running" }
{ "event": "layer", "layer": 3, "status": "passed", "category": "POTHOLES" }
{ "event": "layer", "layer": 4, "status": "running" }
{ "event": "layer", "layer": 4, "status": "passed" }
{ "event": "done", "reportId": "uuid-here" }
```

### Environment Variables Needed
```env
BLOB_READ_WRITE_TOKEN=vercel_blob_rw_... # Get from friend
```

### Testing

```bash
# Test storage
npx tsx scripts/try-storage.ts ./test-images/pothole.jpg
# Should upload to Vercel Blob and return URL

# Test complete pipeline with curl
curl -X POST http://localhost:3000/api/reports \
  -H "Cookie: session-token-here" \
  -F "image=@pothole.jpg" \
  -F "lat=17.4435" \
  -F "lng=78.3772" \
  -F "source=WEB"
# Should stream NDJSON events
```

### Acceptance Criteria
- ✅ Image uploaded to Vercel Blob (EXIF stripped)
- ✅ All 4 layers execute in correct order
- ✅ NDJSON streaming works
- ✅ Report created in database
- ✅ Timeline entries created
- ✅ MLA assigned correctly
- ✅ Rate limiting works (5 per 10min, 30 per day)
- ✅ Rejected images don't create Reports

---

## 🎨 **Phase 6: Upload UI** ⏱️ 3-4 hours

### Goal
Replace form-based upload with one-button automatic pipeline.

### What to Build

**Files to update:**
- `app/(pages)/upload/page.tsx` (major rewrite)
- `hooks/useReportPipeline.ts` (new)
- `components/upload/LayerStatus.tsx` (new)
- `components/upload/ResultCard.tsx` (new)

### UI Flow

```
1. Single button: "Take/Choose Photo"
   ↓
2. Browser actions:
   - Read EXIF GPS (before resize)
   - Resize to max 1280px JPEG (canvas)
   - Get geolocation if camera used
   ↓
3. Upload to /api/reports
   ↓
4. Show 4 layer cards with real-time status:
   [🚪 Filter] Running... → Passed ✓
   [🤖 Detect] Running... → Found 2 objects ✓
   [🔍 Analyze] Running... → Category: POTHOLES ✓
   [📍 Publish] Running... → Published ✓
   ↓
5. Result card:
   - Photo with bounding boxes
   - Title, category, severity
   - Tags, MLA, area
   - Link to report page
   ↓
6. "Report Another" button
```

### Remove from Current UI
- ❌ Manual form fields (title, description, category)
- ❌ Area dropdown
- ❌ Address search
- ❌ Live camera loop (burns API quota)
- ❌ Map pin (use GPS only)

### Keep in UI
- ✅ Single photo/camera button
- ✅ Login requirement (NextAuth)
- ✅ Layer progress indicators
- ✅ Error messages with retry

### Key Hook: `useReportPipeline.ts`

```typescript
export function useReportPipeline() {
  const [status, setStatus] = useState<'idle' | 'uploading' | 'processing' | 'done' | 'error'>();
  const [layers, setLayers] = useState<LayerStatus[]>([]);
  const [result, setResult] = useState<ReportResult | null>(null);

  async function uploadImage(file: File, metadata: { lat, lng, source }) {
    // 1. Resize image with canvas
    // 2. Read EXIF GPS
    // 3. POST to /api/reports with streaming
    // 4. Parse NDJSON lines
    // 5. Update layer status in real-time
    // 6. Return final reportId
  }

  return { uploadImage, status, layers, result };
}
```

### Client-Side Image Processing

```typescript
async function resizeImage(file: File): Promise<Blob> {
  const img = new Image();
  img.src = URL.createObjectURL(file);
  await img.decode();

  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d')!;

  // Calculate dimensions (max 1280px)
  let { width, height } = img;
  if (width > 1280 || height > 1280) {
    if (width > height) {
      height = (height / width) * 1280;
      width = 1280;
    } else {
      width = (width / height) * 1280;
      height = 1280;
    }
  }

  canvas.width = width;
  canvas.height = height;
  ctx.drawImage(img, 0, 0, width, height);

  return new Promise(resolve => 
    canvas.toBlob(resolve!, 'image/jpeg', 0.9)
  );
}
```

### Testing
- ✅ Works on desktop (file upload)
- ✅ Works on mobile (camera capture)
- ✅ EXIF GPS extracted correctly
- ✅ Geolocation prompt appears
- ✅ Layers update in real-time
- ✅ Bounding boxes render correctly
- ✅ Error states show retry option
- ✅ Works on Vercel preview deployment

---

## 🛡️ **Phase 7: Abuse Protection** ⏱️ 2 hours

### Goal
Prevent spam and abuse using Postgres-based rate limiting.

### What to Build

**Update `app/api/reports/route.ts`:**
```typescript
// Before calling pipeline, check rate limit
async function checkRateLimit(userId: string): Promise<{ allowed: boolean; reason?: string }> {
  const tenMinutesAgo = new Date(Date.now() - 10 * 60 * 1000);
  const oneDayAgo = new Date(Date.now() - 24 * 60 * 60 * 1000);

  const [recentCount, dailyCount] = await Promise.all([
    prisma.pipelineRun.count({
      where: {
        userId,
        createdAt: { gte: tenMinutesAgo },
      },
    }),
    prisma.pipelineRun.count({
      where: {
        userId,
        createdAt: { gte: oneDayAgo },
      },
    }),
  ]);

  if (recentCount >= 5) {
    return { allowed: false, reason: 'Rate limit: 5 uploads per 10 minutes' };
  }

  if (dailyCount >= 30) {
    return { allowed: false, reason: 'Rate limit: 30 uploads per day' };
  }

  return { allowed: true };
}
```

### Additional Validations

**Image validation:**
```typescript
async function validateImage(buffer: Buffer): Promise<void> {
  // 1. Decode with sharp (throws if not an image)
  const metadata = await sharp(buffer).metadata();

  // 2. Check size limit (max 10MB)
  if (buffer.length > 10 * 1024 * 1024) {
    throw new Error('Image too large (max 10MB)');
  }

  // 3. Check dimensions (reasonable limits)
  if (!metadata.width || !metadata.height) {
    throw new Error('Invalid image dimensions');
  }

  if (metadata.width > 10000 || metadata.height > 10000) {
    throw new Error('Image dimensions too large');
  }

  // 4. Check format (JPEG, PNG, WebP only)
  if (!['jpeg', 'jpg', 'png', 'webp'].includes(metadata.format || '')) {
    throw new Error('Unsupported image format');
  }
}
```

### Environment Flag for Demo Day

```env
# For demo day (whole room shares one IP)
RATE_LIMIT_DISABLED=true
```

### Testing
- ✅ 6th upload in 10 minutes is rejected
- ✅ 31st upload in 24 hours is rejected
- ✅ Invalid images rejected (not an image)
- ✅ Oversized images rejected (>10MB)
- ✅ Demo mode bypasses limits

---

## 📊 **Phase 8: Evaluation Script** ⏱️ 4-5 hours

### Goal
Measure accuracy and generate metrics for academic report.

### Data Collection (Team Task)

**Create folder structure:**
```
ml/eval/
├── images/              # 150 test images (gitignored)
│   ├── pothole-1.jpg
│   ├── pothole-2.jpg
│   ├── garbage-1.jpg
│   └── ...
├── labels.csv           # Ground truth
├── cache/               # API response cache (gitignored)
└── results/             # Generated metrics (gitignored)
```

**labels.csv format:**
```csv
filename,true_category,conditions
pothole-1.jpg,POTHOLES,RAIN
pothole-2.jpg,POTHOLES,CLEAR
garbage-1.jpg,GARBAGE,CLEAR
drainage-1.jpg,DRAINAGE_SEWAGE,WATERLOGGED
none-1.jpg,NONE,CLEAR
```

**Collection guidelines:**
- 20-30 images per category (POTHOLES, ROAD_DAMAGE, DRAINAGE_SEWAGE, GARBAGE, FLOODING)
- 40-50 NONE images (food, selfies, buildings, clean roads)
- Prefer harsh conditions (rain, waterlogged, night)
- Record source and license in `ml/eval/SOURCES.md`

### What to Build

**File:** `scripts/evaluate.ts`

```typescript
// For each image in ml/eval/images/:
// 1. Check cache, skip if exists
// 2. Run gate (save to cache)
// 3. Run detector (save to cache)
// 4. Run analyze without hints (save to cache)
// 5. Run analyze with hints (save to cache)
// 6. Compare 3 setups:
//    A. Detector alone
//    B. VLM alone (gate + analyze no hints)
//    C. Full pipeline (detector + VLM + fusion)

// Metrics to calculate:
// - Accuracy on issue images (true positives)
// - False alarm rate on NONE images
// - Per-category confusion matrix
// - Accuracy by conditions (CLEAR vs RAIN vs WATERLOGGED)
// - Agreement rate (VLM vs Detector)
// - Processing time per layer

// Output:
// - Print to console
// - Save to ml/eval/results/metrics.json
// - Save to ml/eval/results/confusion-matrix.csv
// - Save to ml/eval/results/by-condition.csv
```

### Comparison Setups

**Setup A: Detector Alone**
- Use top detection category
- If no detections → NONE

**Setup B: VLM Alone**
- Run gate + analyze (no detector hints)
- If rejected by gate → NONE
- Else use VLM category

**Setup C: Full Pipeline**
- Run all layers + fusion
- Final category from fusion

### Metrics Format

**Console output:**
```
=== Evaluation Results (150 images) ===

Setup A: Detector Alone
  Overall Accuracy: 68.3% (82/120 correct on issue images)
  False Alarm Rate: 23.3% (7/30 NONE images marked as issues)
  
Setup B: VLM Alone  
  Overall Accuracy: 81.7% (98/120 correct)
  False Alarm Rate: 6.7% (2/30 NONE images marked as issues)
  
Setup C: Full Pipeline
  Overall Accuracy: 87.5% (105/120 correct)
  False Alarm Rate: 3.3% (1/30 NONE images marked as issues)
  
Category Breakdown (Setup C):
  POTHOLES: 22/25 correct (88%)
  ROAD_DAMAGE: 18/23 correct (78%)
  GARBAGE: 21/22 correct (95%)
  DRAINAGE_SEWAGE: 19/25 correct (76%)
  FLOODING: 25/25 correct (100%)
  
By Conditions (Setup C):
  CLEAR: 68/75 correct (90.7%)
  RAIN: 18/20 correct (90.0%)
  WATERLOGGED: 14/18 correct (77.8%)
  NIGHT: 5/7 correct (71.4%)
  
Agreement (VLM vs Detector):
  Both detected: 78 images
  Agreed on category: 65 images (83.3%)
  VLM correct when disagreed: 11/13 (84.6%)
```

### Cache Structure

```json
// ml/eval/cache/pothole-1.jpg.json
{
  "gate": {
    "is_civic_issue": true,
    "confidence": 0.92,
    "reason": "..."
  },
  "detector": {
    "detections": [...],
    "imageWidth": 1280,
    "imageHeight": 720
  },
  "analyze_no_hints": {
    "category": "POTHOLES",
    "confidence": 0.88,
    ...
  },
  "analyze_with_hints": {
    "category": "POTHOLES",
    "confidence": 0.91,
    ...
  }
}
```

### Rate Limiting During Evaluation

```typescript
// Pace API calls to respect rate limits
async function evaluateWithRateLimit(images: string[]) {
  for (const image of images) {
    // Check cache first
    if (cacheExists(image)) continue;
    
    // Run evaluation
    await evaluateImage(image);
    
    // Wait 2 seconds between images
    await sleep(2000);
    
    // Save checkpoint every 10 images
    if (count % 10 === 0) {
      saveCheckpoint();
    }
  }
}
```

### Testing
- ✅ Cache works (re-runs use cached data)
- ✅ Handles API failures gracefully
- ✅ Can resume after interruption
- ✅ Metrics match manual verification
- ✅ CSV exports load in Excel/Google Sheets

---

## 📋 **Phase Checklist**

```
Completed:
✅ Phase 0: Setup & Cleanup
✅ Phase 1: Schema Migration
✅ Phase 2: Vision Layer
✅ Phase 3: Detector Layer

Remaining:
⬜ Phase 4: Location & MLA (2-3 hours)
   - Get constituency data from ChatGPT
   - Build location.ts, mla.ts
   - Create seed script
   
⬜ Phase 5: Pipeline Orchestrator (4-5 hours)
   - Get BLOB_READ_WRITE_TOKEN from friend
   - Build storage.ts, run.ts
   - Replace /api/reports route
   
⬜ Phase 6: Upload UI (3-4 hours)
   - Rewrite upload page
   - Build useReportPipeline hook
   - Test on mobile
   
⬜ Phase 7: Abuse Protection (2 hours)
   - Add rate limiting
   - Add image validation
   
⬜ Phase 8: Evaluation (4-5 hours)
   - Collect 150 test images (team task)
   - Build evaluate.ts script
   - Generate metrics for report
```

**Total Remaining:** ~15-20 hours of coding + data collection

---

## 🎯 **Priority Order**

**If short on time, do in this order:**

1. **Phase 5** (Critical) - Makes the pipeline work end-to-end
2. **Phase 6** (Critical) - User-facing feature for demo
3. **Phase 4** (Important) - MLA assignment for accountability
4. **Phase 7** (Important) - Prevents demo day spam
5. **Phase 8** (Nice to have) - Academic validation

**Minimum Viable Demo:**
- Phases 5 & 6 only
- Use temporary MLA lookup (areaToMla.ts)
- Skip evaluation (claim "evaluation in progress")

**Full Academic Project:**
- All phases complete
- Proper constituency data
- Real evaluation metrics in report

---

## 📞 **When You're Ready**

Just say:
- "Start Phase 4" - Location & MLA
- "Start Phase 5" - Pipeline orchestrator
- "Start Phase 6" - Upload UI
- "Start Phase 7" - Abuse protection
- "Start Phase 8" - Evaluation

Or ask questions about any phase!
