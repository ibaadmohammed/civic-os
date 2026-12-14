import 'server-only';
import { ReportCategory } from '@prisma/client';

// API Configuration
export const GROQ_CONFIG = {
  apiKey: process.env.AI_API_KEY!,
  visionModel: process.env.VISION_MODEL || 'qwen/qwen3.8-27b',
  temperature: 0.3,
  maxTokens: 600,
} as const;

export const ROBOFLOW_CONFIG = {
  apiKey: process.env.ROBOFLOW_API_KEY!,
  model: process.env.ROBOFLOW_MODEL || '',
  endpoint: 'https://serverless.roboflow.com',
  confidence: 0.5,
  overlap: 0.45,
  timeout: 8000,
} as const;

// Thresholds (starting values, tune based on evaluation)
export const THRESHOLDS = {
  gate: {
    rejectConfidence: 0.7, // Reject if not civic issue and confidence >= this
    reviewConfidence: 0.5, // Set needsReview if confidence between this and rejectConfidence
  },
  fusion: {
    vlmConfidence: 0.6, // Use VLM category if confidence >= this
    detectorConfidence: 0.5, // Use detector if VLM low and detector >= this
  },
} as const;

// Category mappings from detector labels to ReportCategory enum
// Based on Roboflow model: swinburne-bacs/cos40007-rubbish-road-issues-7kzdw/3
export const DETECTOR_CATEGORY_MAP: Record<string, ReportCategory> = {
  // Potholes
  'pothole': 'POTHOLES',
  'potholes': 'POTHOLES',
  
  // Road damage
  'cracked': 'ROAD_DAMAGE',
  'bent': 'ROAD_DAMAGE',
  'damaged_sign': 'ROAD_DAMAGE',
  'road_damage': 'ROAD_DAMAGE',
  
  // Garbage
  'rubbish_pile': 'GARBAGE',
  'bottle': 'GARBAGE',
  'can': 'GARBAGE',
  'bag': 'GARBAGE',
  'garbage': 'GARBAGE',
  'waste': 'GARBAGE',
  
  // Unmapped classes (detector finds these but we don't use them)
  'illegal_parking': 'OTHER',
  'graffiti': 'OTHER',
  'rust': 'ROAD_DAMAGE', // Can map rust to road damage
  
  // Legacy mappings (for other models or future use)
  'drainage': 'DRAINAGE_SEWAGE',
  'sewage': 'DRAINAGE_SEWAGE',
  'waterlogging': 'FLOODING',
  'flooding': 'FLOODING',
};

// Valid ReportCategory values
export const VALID_CATEGORIES: ReportCategory[] = [
  'POTHOLES',
  'ROAD_DAMAGE',
  'GARBAGE',
  'DRAINAGE_SEWAGE',
  'FLOODING',
  'WATER_LEAKAGE',
  'STREETLIGHT',
  'ILLEGAL_DUMPING',
  'STRAY_ANIMALS',
  'TRAFFIC_SIGNAL',
  'ENCROACHMENT',
  'BUILDING',
  'OTHER',
];

// Validation helpers
export function isValidCategory(category: string): category is ReportCategory {
  return VALID_CATEGORIES.includes(category as ReportCategory);
}

export function mapDetectorLabel(label: string): ReportCategory {
  const normalized = label.toLowerCase().trim();
  return DETECTOR_CATEGORY_MAP[normalized] || 'OTHER';
}
