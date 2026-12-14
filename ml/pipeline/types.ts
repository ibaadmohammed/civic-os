import 'server-only';
import { ReportCategory, Severity } from '@prisma/client';

// Layer 1: Filter (Gate)
export interface GateResult {
  is_civic_issue: boolean;
  confidence: number;
  reason: string;
}

// Layer 2: Detect
export interface Detection {
  label: string;
  category: string;
  confidence: number;
  box: {
    x: number;
    y: number;
    width: number;
    height: number;
  };
}

export interface DetectResult {
  detections: Detection[];
  imageWidth: number;
  imageHeight: number;
}

// Layer 3: Analyze
export type WeatherCondition = 'CLEAR' | 'RAIN' | 'WATERLOGGED' | 'NIGHT' | 'OTHER';

export interface AnalyzeResult {
  category: ReportCategory;
  confidence: number;
  title: string;
  description: string;
  severity: Severity;
  tags: string[];
  conditions: WeatherCondition[];
}

// Fusion
export interface FusionResult {
  finalCategory: ReportCategory;
  categorySource: 'VLM' | 'DETECTOR';
  needsReview: boolean;
  agree: boolean;
}

// Pipeline events (for streaming)
export type PipelineEvent =
  | { event: 'layer'; layer: number; status: 'running' | 'passed' | 'failed' }
  | { event: 'rejected'; layer: number; reason: string }
  | { event: 'layer'; layer: number; status: 'passed'; category?: string }
  | { event: 'done'; reportId: string }
  | { event: 'error'; message: string };

// Complete pipeline result
export interface PipelineResult {
  success: boolean;
  reportId?: string;
  gate?: GateResult;
  detections?: Detection[];
  analysis?: AnalyzeResult;
  fusion?: FusionResult;
  rejectReason?: string;
  error?: string;
}
