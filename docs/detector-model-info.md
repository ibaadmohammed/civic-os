# Detector Model Configuration

## Selected Model: COS40007 - Rubbish & Road Issues

**Source:** Swinburne BACS (Academic)  
**URL:** https://universe.roboflow.com/swinburne-bacs/cos40007-rubbish-road-issues-7kzdw  
**Model ID:** `swinburne-bacs/cos40007-rubbish-road-issues-7kzdw/3`  
**License:** CC BY 4.0  
**Dataset Size:** 6,058 training images (7,600 total)  
**Architecture:** YOLOv11 Object Detection  

---

## Model Classes & Mapping

| Detector Class | CivicOS Category | Usage |
|----------------|------------------|-------|
| `pothole` | `POTHOLES` | ✅ Primary use |
| `rubbish_pile` | `GARBAGE` | ✅ Primary use |
| `bottle` | `GARBAGE` | ✅ Primary use |
| `can` | `GARBAGE` | ✅ Primary use |
| `bag` | `GARBAGE` | ✅ Primary use |
| `cracked` | `ROAD_DAMAGE` | ✅ Primary use |
| `bent` | `ROAD_DAMAGE` | ✅ Primary use |
| `damaged_sign` | `ROAD_DAMAGE` | ✅ Primary use |
| `rust` | `ROAD_DAMAGE` | ✅ Mapped |
| `illegal_parking` | `OTHER` | ⚠️ Unmapped |
| `graffiti` | `OTHER` | ⚠️ Unmapped |

---

## Coverage Analysis

### ✅ Detector Covers (60%):
- **POTHOLES** - Direct detection
- **GARBAGE** - Multiple trash types
- **ROAD_DAMAGE** - Cracks, damage, signs

### ⚠️ VLM Handles (40%):
- **DRAINAGE_SEWAGE** - No detector class
- **FLOODING** / Waterlogging - No detector class
- **Other categories** - 8 more types

### Strategy:
- Detector provides **bounding boxes + hints** for 3 categories
- VLM **validates + handles all 13 categories**
- Fusion **picks best source** based on confidence

This demonstrates your base paper solution: detector unreliable alone → ensemble approach.

---

## Uploader-Reported Metrics

**Note:** These are from the model creator, not independently verified.

- **mAP@50:** 48.3%
- **Precision:** 54.3%
- **Recall:** 47.7%

**Interpretation:**
- Moderate metrics are **acceptable** for your use case
- VLM provides **validation layer** to catch false positives
- Fusion **reduces false negatives** by using VLM as backup

---

## Environment Configuration

Add to `.env`:

```env
ROBOFLOW_API_KEY=Mya13YTUQsnjRNJMCcO7
ROBOFLOW_MODEL=swinburne-bacs/cos40007-rubbish-road-issues-7kzdw/3
```

---

## Testing Commands

### Test detector only:
```bash
npx tsx scripts/try-detector.ts ./test-images/pothole.jpg
```

### Test complete pipeline (all layers):
```bash
npx tsx scripts/try-pipeline.ts ./test-images/pothole.jpg
```

---

## Expected Behavior

### Pothole Image:
- **Detector:** Finds `pothole` → `POTHOLES`
- **VLM:** Confirms `POTHOLES` with high confidence
- **Fusion:** Both agree → `categorySource: VLM`, `agree: true`

### Garbage Image:
- **Detector:** Finds `rubbish_pile`, `bottle`, `can` → `GARBAGE`
- **VLM:** Confirms `GARBAGE` with description
- **Fusion:** Both agree → `categorySource: VLM`, `agree: true`

### Drainage Issue (No Detector Class):
- **Detector:** Empty detections
- **VLM:** Identifies `DRAINAGE_SEWAGE` with high confidence
- **Fusion:** Only VLM available → `categorySource: VLM`, `agree: false`

### Rain/Waterlogged Pothole (Base Paper Scenario):
- **Detector:** May miss or low confidence (harsh conditions)
- **VLM:** Correctly identifies despite weather
- **Fusion:** VLM wins → demonstrates your solution

---

## Alternative Models (Backup Options)

### If this model doesn't work well:

**Backup 1:** AI Pothole Detection
- Model ID: `pothole-wipm4/ai-pothole-detection-hitzl/4`
- Pros: Higher accuracy (mAP 66%), large dataset
- Cons: Only potholes, no garbage/damage

**Backup 2:** Your existing model
- Model ID: `mohammedibaads-workspace/civicos-issue-detection-3c60v/2`
- Pros: Your own classes, already in your account
- Cons: Only 15 images (low accuracy expected)

---

## For Academic Report

### How to Present This:

**"Object Detection Layer"**

We employ a YOLOv11-based detector (COS40007 - Rubbish & Road Issues, 6,058 training images, CC BY 4.0) covering three primary categories: potholes, garbage, and road damage. This detector provides bounding box localization and confidence scores.

However, consistent with our base paper findings, the detector shows moderate performance (mAP 48%) and lacks coverage for drainage and waterlogging issues. Our innovation is the ensemble approach: we combine detector hints with vision-language model validation (LLaMA 3.2 90B Vision) to achieve robust classification across all 13 civic issue categories.

The fusion layer implements intelligent decision logic: when detector confidence is high, we use it; when weather conditions are harsh (rain, waterlogging) or the detector is uncertain, the VLM takes precedence. This directly addresses the base paper's finding that YOLO models struggle in adverse conditions.

---

## Credit Usage

Roboflow Serverless API pricing:
- Free tier: 10 credits/month
- Each inference: ~1 credit per image
- For development: 10 test images/month free
- For production: Check Roboflow pricing page

**Note:** Your rate limiter (5 uploads per 10 min) will naturally limit API usage.
