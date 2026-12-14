# CivicOS ML Pipeline

This directory contains the machine learning pipeline for automated civic issue detection and reporting.

## Structure

```
ml/
├── pipeline/           # Core ML pipeline (all server-side)
│   ├── types.ts       # TypeScript types for all layers
│   ├── config.ts      # Configuration, thresholds, category mappings
│   ├── prompts.ts     # AI prompts for vision models
│   ├── gate.ts        # Layer 1: Content filtering (Groq Vision)
│   ├── detect.ts      # Layer 2: Object detection (Roboflow) [TODO]
│   ├── analyze.ts     # Layer 3: Metadata generation (Groq Vision)
│   ├── fuse.ts        # Fusion logic [TODO]
│   ├── location.ts    # Ward/MLA lookup [TODO]
│   ├── storage.ts     # Image storage (Vercel Blob) [TODO]
│   └── run.ts         # Main pipeline orchestrator [TODO]
│
└── eval/              # Evaluation dataset and scripts [TODO]
    ├── images/        # Test images (gitignored)
    ├── labels.csv     # Ground truth labels
    ├── cache/         # Cached API responses (gitignored)
    └── results/       # Evaluation metrics (gitignored)
```

## Completed: Phase 2 & 3 - Vision + Detector Layers

### What's Built

**Layer 1: Filter (gate.ts)**
- Uses Groq Vision API (`qwen/qwen3.8-27b`)
- Validates if image shows a civic infrastructure issue
- Returns: `is_civic_issue`, `confidence`, `reason`
- Fail-closed: rejects upload if filtering fails
- Zod validation with retry logic

**Layer 2: Detect (detect.ts)**
- Uses Roboflow Hosted API (serverless)
- Detects civic infrastructure issues with bounding boxes
- Returns normalized boxes (0-1 coordinates)
- Maps detector labels to ReportCategory enum
- 8-second timeout, fails gracefully (returns empty if API down)
- Helper functions: `getTopDetection`, `filterByConfidence`

**Layer 3: Analyze (analyze.ts)**
- Uses Groq Vision API (`qwen/qwen3.8-27b`)
- Generates comprehensive metadata:
  - Category (13 types)
  - Title (max 80 chars)
  - Description (max 400 chars)
  - Severity (LOW/MEDIUM/HIGH/CRITICAL)
  - Tags (3-6 keywords)
  - Conditions (CLEAR/RAIN/WATERLOGGED/NIGHT/OTHER)
- Can incorporate detector hints (but trusts vision over detector)
- Fallback to safe defaults if API fails

**Fusion (fuse.ts)**
- Combines VLM and Detector to pick best category
- Strategy:
  1. VLM confidence ≥ 60% → Use VLM (addresses harsh conditions)
  2. Else detector confidence ≥ 50% → Use detector
  3. Else → Use VLM + flag for review
- Tracks agreement between VLM and detector
- Calculates overall confidence (boosted if agree, penalized if disagree)

### Configuration

Environment variables required:
- `AI_API_KEY` - Groq API key
- `VISION_MODEL` - Vision model name (default: `qwen/qwen3.8-27b`)
- `ROBOFLOW_API_KEY` - Roboflow API key
- `ROBOFLOW_MODEL` - Model ID in format: `workspace/project/version`

Thresholds (in `config.ts`, starting values):
- Gate reject confidence: 0.7
- Gate review confidence: 0.5
- VLM confidence: 0.6
- Detector confidence: 0.5

### Testing

**Test individual layers:**

```bash
# Test vision layer (Gate + Analyze)
npx tsx scripts/try-vision.ts ./test-images/pothole.jpg

# Test detector only
npx tsx scripts/try-detector.ts ./test-images/pothole.jpg

# Test complete pipeline (all layers + fusion)
npx tsx scripts/try-pipeline.ts ./test-images/pothole.jpg
```

**Complete pipeline test** shows:
1. Layer 1 (Filter) - reject decision
2. Layer 2 (Detect) - bounding boxes
3. Layer 3 (Analyze) - metadata
4. Fusion - final category decision
5. Summary - timing, confidence, needs review flag

### Next Steps

**Phase 4: Location & MLA**
- Parse `ghmc-wards.geojson`
- Find constituency boundaries
- Implement ward/MLA lookup

**Phase 5: Pipeline Integration**
- Implement `fuse.ts` (category fusion)
- Implement `run.ts` (orchestrator)
- Implement `storage.ts` (Vercel Blob)
- Create streaming API endpoint

**Phase 8: Evaluation**
- Collect 150 test images
- Build evaluation script
- Measure accuracy metrics

## Important Notes

- All files import `'server-only'` - never bundled to client
- Prompts are factual and specific (no hallucinations)
- JSON responses validated with Zod schemas
- All text sanitized (trimmed, length-capped, plain text)
- Fail-closed for safety (reject on API error)
- Retry logic for transient failures
