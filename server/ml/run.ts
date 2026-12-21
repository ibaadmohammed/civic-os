/**
 * Phase 5: Pipeline Orchestrator
 * 
 * Runs the complete 4-layer ML pipeline:
 * Layer 1: Filter (gate.ts) - Is this a civic issue?
 * Layer 2: Detect (detect.ts) - What objects are present?
 * Layer 3: Analyze (analyze.ts) - Generate metadata
 * Layer 4: Location (location.ts) - Validate GPS & assign MLA
 * 
 * Flow:
 * 1. User uploads image
 * 2. Filter → reject if not civic issue
 * 3. Detect → get bounding boxes
 * 4. Analyze → generate title/description/severity/tags
 * 5. Fuse → pick best category (VLM vs Detector)
 * 6. Location → validate GPS, find ward + constituency + MLA
 * 7. Upload to Vercel Blob
 * 8. Create Report in database
 * 9. Return reportId
 */

import type { 
  GateResult, 
  DetectResult, 
  AnalyzeResult, 
  FusionResult,
  PipelineResult 
} from "./types";
import { detectObjects } from "./detect";
import { analyzeImageCombined } from "./analyze";
import { fuseResults } from "./fuse";
import { validateLocation } from "./location";
import { getMlaFromLocation } from "./mla";
import type { LocationValidationResult } from "./location";
import type { MlaInfo } from "./mla";

// ----- TYPES -----

export interface PipelineInput {
  imageBuffer: Buffer;
  mimeType: string;
  userId: string;
  
  // Optional location data
  latitude?: number;
  longitude?: number;
  locationSource?: "GPS" | "EXIF" | "MANUAL";
  accuracyMeters?: number;
}

export interface PipelineOutput {
  success: boolean;
  
  // Report data (if success)
  reportData?: {
    title: string;
    description: string;
    category: string;
    severity: string;
    tags: string[];
    
    // AI metadata
    aiConfidence: number;
    categorySource: "VLM" | "DETECTOR";
    needsReview: boolean;
    
    // Location data
    wardNo?: number;
    wardName?: string;
    areaName?: string;
    constituencyName?: string;
    mlaName?: string;
    mlaParty?: string;
    latitude?: number;
    longitude?: number;
    locationSource?: "GPS" | "EXIF" | "MANUAL";
    locationAccuracyM?: number;
    
    // Image data
    imageUrl?: string; // Will be populated after Blob upload
    detections: Array<{
      label: string;
      confidence: number;
      box: { x: number; y: number; width: number; height: number };
    }>;
  };
  
  // Rejection info (if failed)
  rejectReason?: string;
  rejectLayer?: 1 | 2 | 3 | 4;
  
  // Error info
  error?: string;
  
  // Debug info
  debug?: {
    gate: GateResult;
    detect: DetectResult;
    analyze: AnalyzeResult;
    fusion: FusionResult;
    location?: LocationValidationResult;
    mla?: MlaInfo | null;
    timings: {
      gate: number;
      detect: number;
      analyze: number;
      fusion: number;
      location: number;
      total: number;
    };
  };
}

// ----- PIPELINE ORCHESTRATOR -----

/**
 * Run the complete ML pipeline on an uploaded image
 */
export async function runPipeline(input: PipelineInput): Promise<PipelineOutput> {
  const startTime = Date.now();
  const timings = {
    resize: 0,
    gate: 0,
    detect: 0,
    analyze: 0,
    fusion: 0,
    location: 0,
    total: 0,
  };
  
  try {
    // ----- Resize Image -----
    const resizeStart = Date.now();
    const sharp = (await import('sharp')).default;
    
    const resizedBuffer = await sharp(input.imageBuffer)
      .resize(1024, 1024, {
        fit: 'inside',
        withoutEnlargement: true,
      })
      .jpeg({ quality: 85 })
      .toBuffer();
    
    timings.resize = Date.now() - resizeStart;
    const processedMimeType = 'image/jpeg';
    
    // ----- Run Layer 2 (Detect) and Combined Vision (1+3) in Parallel -----
    const parallelStart = Date.now();
    
    // Create AbortController for detector
    const detectorAbort = new AbortController();
    
    const [detectResult, combinedVision] = await Promise.all([
      detectObjects(resizedBuffer, detectorAbort.signal).catch((err) => {
        if (err.name === 'AbortError') {
          console.log('Detector aborted due to gate rejection');
        }
        return { detections: [], imageWidth: 0, imageHeight: 0 };
      }),
      analyzeImageCombined(resizedBuffer, processedMimeType),
    ]);
    
    timings.detect = Date.now() - parallelStart;
    timings.gate = Date.now() - parallelStart; // Combined vision includes gate
    timings.analyze = Date.now() - parallelStart;
    
    // Check gate result - if rejected, abort detector
    if (!combinedVision.is_civic_issue) {
      detectorAbort.abort();
      
      return {
        success: false,
        rejectReason: combinedVision.gate_reason,
        rejectLayer: 1,
        debug: {
          gate: {
            is_civic_issue: false,
            confidence: combinedVision.analysis.confidence,
            reason: combinedVision.gate_reason,
          },
          detect: { detections: [], imageWidth: 0, imageHeight: 0 },
          analyze: combinedVision.analysis,
          fusion: {
            finalCategory: combinedVision.analysis.category,
            categorySource: 'VLM',
            needsReview: false,
            agree: false,
          },
          timings: { ...timings, total: Date.now() - startTime },
        },
      };
    }
    
    // Gate passed - use the analysis from combined vision
    
    const analyzeResult = combinedVision.analysis;
    
    // ----- Fusion: Pick best category -----
    const fusionStart = Date.now();
    const fusionResult = fuseResults(
      analyzeResult,
      detectResult.detections
    );
    timings.fusion = Date.now() - fusionStart;
    
    // ----- Layer 4: Location & MLA -----
    const locationStart = Date.now();
    let location: LocationValidationResult | undefined;
    let mla: MlaInfo | null = null;
    
    if (input.latitude !== undefined && input.longitude !== undefined) {
      location = validateLocation(
        input.latitude,
        input.longitude,
        input.locationSource || "GPS",
        input.accuracyMeters
      );
      
      if (!location.isValid) {
        return {
          success: false,
          rejectReason: "Location is outside GHMC boundaries. CivicOS only accepts reports from Greater Hyderabad Municipal Corporation area.",
          rejectLayer: 4,
          debug: {
            gate: {
              is_civic_issue: true,
              confidence: combinedVision.analysis.confidence,
              reason: combinedVision.gate_reason,
            },
            detect: detectResult,
            analyze: analyzeResult,
            fusion: fusionResult,
            location,
            timings: { ...timings, location: Date.now() - locationStart, total: Date.now() - startTime },
          },
        };
      }
      
      // Get MLA from location
      mla = getMlaFromLocation(location);
    }
    
    timings.location = Date.now() - locationStart;
    timings.total = Date.now() - startTime;
    
    // ----- Build report data -----
    return {
      success: true,
      reportData: {
        title: analyzeResult.title,
        description: analyzeResult.description,
        category: fusionResult.finalCategory,
        severity: analyzeResult.severity,
        tags: analyzeResult.tags,
        
        aiConfidence: fusionResult.needsReview ? analyzeResult.confidence * 0.8 : analyzeResult.confidence,
        categorySource: fusionResult.categorySource,
        needsReview: fusionResult.needsReview,
        
        wardNo: location?.ward?.wardNo,
        wardName: location?.ward?.wardName,
        areaName: location?.ward?.wardName, // Use ward name as area
        constituencyName: location?.constituency?.acName,
        mlaName: mla?.name,
        mlaParty: mla?.party,
        latitude: input.latitude,
        longitude: input.longitude,
        locationSource: location?.locationSource || input.locationSource,
        locationAccuracyM: input.accuracyMeters,
        
        detections: detectResult.detections.map((d) => ({
          label: d.label,
          confidence: d.confidence,
          box: d.box,
        })),
      },
      debug: {
        gate: {
          is_civic_issue: true,
          confidence: combinedVision.analysis.confidence,
          reason: combinedVision.gate_reason,
        },
        detect: detectResult,
        analyze: analyzeResult,
        fusion: fusionResult,
        location,
        mla,
        timings,
      },
    };
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : "Unknown error",
      debug: {
        gate: { is_civic_issue: false, confidence: 0, reason: "Error before gate" },
        detect: { detections: [], imageWidth: 0, imageHeight: 0 },
        analyze: {
          category: "OTHER" as any,
          confidence: 0,
          title: "",
          description: "",
          severity: "LOW" as any,
          tags: [],
          conditions: [],
        },
        fusion: {
          finalCategory: "OTHER" as any,
          categorySource: "VLM",
          needsReview: false,
          agree: false,
        },
        timings: { ...timings, total: Date.now() - startTime },
      },
    };
  }
}

/**
 * Check if user has exceeded rate limit
 * 10 uploads per hour per user
 */
export async function checkRateLimit(userId: string): Promise<{ allowed: boolean; remaining: number; resetAt: Date }> {
  const { prisma } = await import("@/server/db/prisma");
  
  const oneHourAgo = new Date(Date.now() - 60 * 60 * 1000);
  
  const recentRuns = await prisma.pipelineRun.count({
    where: {
      userId,
      createdAt: { gte: oneHourAgo },
    },
  });
  
  const limit = 10;
  const remaining = Math.max(0, limit - recentRuns);
  const resetAt = new Date(Date.now() + 60 * 60 * 1000);
  
  return {
    allowed: recentRuns < limit,
    remaining,
    resetAt,
  };
}

/**
 * Record pipeline run in database (for rate limiting)
 */
export async function recordPipelineRun(userId: string, success: boolean, reportId?: string): Promise<void> {
  const { prisma } = await import("@/server/db/prisma");
  
  await prisma.pipelineRun.create({
    data: {
      userId,
      outcome: success ? "ACCEPTED" : "REJECTED",
      reportId,
    },
  });
}
