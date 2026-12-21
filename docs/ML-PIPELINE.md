# ML Pipeline - Automated Civic Issue Detection

## Table of Contents

1. [Problem Statement](#1-problem-statement)
2. [Our Approach](#2-our-approach)
3. [Step-by-Step Pipeline](#3-step-by-step-pipeline)
4. [Architecture](#4-architecture)
5. [References](#5-references)

## 1. Problem Statement

Object detectors from the YOLO family are the standard choice for real-time
civic-issue detection, but they degrade sharply in real-world, harsh
conditions - night-time, rain, waterlogging, low light, glare, and partial
occlusion. Under these scenarios the models produce missed detections and
false positives, which makes them unreliable as the sole decision-maker for
a public reporting pipeline.

This behaviour is documented in the open-access MDPI study *Computer Vision
Based Pothole Detection under Challenging Conditions*, which benchmarks
YOLO-family detectors on pothole imagery captured in adverse conditions and
shows a clear drop in detection performance compared to controlled settings.

![Pothole detection under challenging conditions - source: MDPI Applied Sciences, Vol. 13, No. 9, Art. 5810](<assets/Computer Vision Based Pothole Detection under Challenging Conditions.png>)

**Paper:** [MDPI – Official full-text paper](https://www.mdpi.com/2076-3417/13/9/5810) ·
**DOI:** [10.3390/app13095810](https://doi.org/10.3390/app13095810)

To address this, CivicOS does not rely on a single detector. Instead, the
ML pipeline combines a vision-language model (robust to harsh visual
conditions) with a YOLO-based object detector (precise localization), and
fuses their outputs with a confidence-weighted strategy so the system stays
accurate even when lighting and weather are unfavourable.

## 2. Our Approach

The pipeline runs two complementary models in parallel:

- **Vision-language model - Qwen3-27B** (`server/ml/analyze.ts`)
  understands the scene semantically: a single call acts as the gate (is
  this a civic issue?) and generates the report metadata - category, title,
  description, severity, tags, and conditions. Vision-language models are
  far more tolerant of rain, night, and waterlogged surfaces than a pure
  detector, which is exactly the failure mode the MDPI paper highlights.
- **Object detector - YOLO via Roboflow** (`server/ml/detect.ts`)
  localizes issues with bounding boxes and per-label confidence scores,
  giving geometric evidence the vision model does not provide.

A **fusion layer** (`server/ml/fuse.ts`) then reconciles both outputs:
when the vision model is confident it wins; otherwise the detector is
trusted; if neither is confident the report is flagged for human review.
Agreement between the two models boosts confidence; disagreement penalizes
it.

## 3. Step-by-Step Pipeline

The pipeline executes as a streaming workflow. Every step emits an NDJSON
event so the client can show live progress (`resize` → `location` →
`vision` → `detector` → `fusion` → `database` → `complete`).

1. **Upload & preprocessing** - the image is resized/compressed for API
   limits, EXIF metadata is read for GPS coordinates, and the location
   source is validated (`GPS` / `EXIF` / `MANUAL`).

2. **Location resolution** - coordinates are matched against the GHMC ward
   boundaries to resolve the ward and the assigned MLA.

3. **Vision + detector (parallel)** - two calls run simultaneously:
   - *Vision (Qwen3-27B via Groq):* one call returns the gate decision
     (`is_civic_issue`) plus full metadata (category, title, description,
     severity, tags, conditions). Fail-closed: if the gate rejects, the
     detector is aborted and the upload is rejected.
   - *Detector (Roboflow YOLO):* returns bounding boxes mapped to report
     categories, with an 8-second timeout and graceful fallback.

4. **Fusion** - `fuseResults` picks the final category:
   - Vision confidence ≥ 0.6 → use the vision model
   - Else detector confidence ≥ 0.5 → use the detector
   - Else → use the vision model and set `needsReview`
   - Confidence is boosted when both agree and penalized when they differ.

5. **Report creation** - the fused result becomes a report (title,
   description, category, severity, tags, confidence, review flag), the
   image is stored in Vercel Blob, and the report + timeline entries are
   written to the database.

6. **Completion** - the final NDJSON event returns the created report ID
   and report payload to the client.

## 4. Architecture

![CivicOS ML pipeline architecture](assets/ml-architecture.svg)

## 5. References

1. *Computer Vision Based Pothole Detection under Challenging Conditions.*
   MDPI Applied Sciences, Vol. 13, No. 9, Article 5810 (2023).
   Full text: <https://www.mdpi.com/2076-3417/13/9/5810>
   DOI: <https://doi.org/10.3390/app13095810>
