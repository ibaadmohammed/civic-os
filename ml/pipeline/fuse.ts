import 'server-only';
import { ReportCategory } from '@prisma/client';
import { THRESHOLDS } from './config';
import type { AnalyzeResult, Detection, FusionResult } from './types';
import { getTopDetection } from './detect';

/**
 * Fusion: Combine VLM and Detector results to pick the best category
 * 
 * Strategy:
 * 1. If VLM confidence >= 0.6, use VLM category (VLM wins)
 * 2. Else if detector confidence >= 0.5, use detector category (Detector wins)
 * 3. Else use VLM category and flag for review (Uncertain)
 * 
 * This addresses the base paper problem: in harsh conditions (rain, waterlogging),
 * the detector is unreliable, so we trust the VLM more.
 * 
 * @param vlmResult - Analysis result from Layer 3
 * @param detections - Detections from Layer 2
 * @returns FusionResult with final category and metadata
 */
export function fuseResults(
  vlmResult: AnalyzeResult,
  detections: Detection[]
): FusionResult {
  const topDetection = getTopDetection(detections);

  // Check if VLM and detector agree on category
  const agree = topDetection
    ? topDetection.category === vlmResult.category
    : false;

  // Decision logic
  if (vlmResult.confidence >= THRESHOLDS.fusion.vlmConfidence) {
    // VLM is confident - trust it
    return {
      finalCategory: vlmResult.category,
      categorySource: 'VLM',
      needsReview: false,
      agree,
    };
  }

  if (topDetection && topDetection.confidence >= THRESHOLDS.fusion.detectorConfidence) {
    // VLM not confident, but detector is - use detector
    return {
      finalCategory: topDetection.category as ReportCategory,
      categorySource: 'DETECTOR',
      needsReview: false,
      agree,
    };
  }

  // Both have low confidence - use VLM but flag for review
  return {
    finalCategory: vlmResult.category,
    categorySource: 'VLM',
    needsReview: true,
    agree,
  };
}

/**
 * Calculate overall confidence for the pipeline result
 * Combines VLM confidence and detector confidence
 * 
 * @param vlmResult - Analysis result from Layer 3
 * @param detections - Detections from Layer 2
 * @returns Combined confidence (0-1)
 */
export function calculateOverallConfidence(
  vlmResult: AnalyzeResult,
  detections: Detection[]
): number {
  const topDetection = getTopDetection(detections);

  if (!topDetection) {
    // No detector input - return VLM confidence
    return vlmResult.confidence;
  }

  // Both VLM and detector available
  // If they agree, boost confidence
  // If they disagree, reduce confidence
  const agree = topDetection.category === vlmResult.category;

  if (agree) {
    // Agreement boosts confidence
    const combined = (vlmResult.confidence + topDetection.confidence) / 2;
    return Math.min(combined * 1.1, 1.0); // Small boost, capped at 1.0
  } else {
    // Disagreement reduces confidence
    const combined = (vlmResult.confidence + topDetection.confidence) / 2;
    return combined * 0.85; // Penalty for disagreement
  }
}
