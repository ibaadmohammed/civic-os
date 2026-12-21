import { ReportCategory } from '@prisma/client';
import { THRESHOLDS } from './config';
import type { AnalyzeResult, Detection, FusionResult } from './types';
import { getTopDetection } from './detect';

export function fuseResults(
  vlmResult: AnalyzeResult,
  detections: Detection[]
): FusionResult {
  const topDetection = getTopDetection(detections);

  const agree = topDetection
    ? topDetection.category === vlmResult.category
    : false;

  if (vlmResult.confidence >= THRESHOLDS.fusion.vlmConfidence) {
    return {
      finalCategory: vlmResult.category,
      categorySource: 'VLM',
      needsReview: false,
      agree,
    };
  }

  if (topDetection && topDetection.confidence >= THRESHOLDS.fusion.detectorConfidence) {
    return {
      finalCategory: topDetection.category as ReportCategory,
      categorySource: 'DETECTOR',
      needsReview: false,
      agree,
    };
  }

  return {
    finalCategory: vlmResult.category,
    categorySource: 'VLM',
    needsReview: true,
    agree,
  };
}

export function calculateOverallConfidence(
  vlmResult: AnalyzeResult,
  detections: Detection[]
): number {
  const topDetection = getTopDetection(detections);

  if (!topDetection) {
    return vlmResult.confidence;
  }

  const agree = topDetection.category === vlmResult.category;

  if (agree) {
    const combined = (vlmResult.confidence + topDetection.confidence) / 2;
    return Math.min(combined * 1.1, 1.0);
  } else {
    const combined = (vlmResult.confidence + topDetection.confidence) / 2;
    return combined * 0.85;
  }
}
