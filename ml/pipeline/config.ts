import { ReportCategory } from '@prisma/client';

export const GROQ_CONFIG = {
  get apiKey() { return process.env.GROQ_VISION_MODEL || process.env.AI_API_KEY! },
  get visionModel() { return 'qwen/qwen3.8-27b' },
  temperature: 0.3,
  maxTokens: 600,
} as const;

export const ROBOFLOW_CONFIG = {
  get apiKey() { return process.env.ROBOFLOW_API_KEY! },
  get model() { return process.env.ROBOFLOW_MODEL || '' },
  endpoint: 'https://serverless.roboflow.com',
  confidence: 0.5,
  overlap: 0.45,
  timeout: 8000,
} as const;

export const THRESHOLDS = {
  gate: {
    rejectConfidence: 0.7,
    reviewConfidence: 0.5,
  },
  fusion: {
    vlmConfidence: 0.6,
    detectorConfidence: 0.5,
  },
} as const;

export const DETECTOR_CATEGORY_MAP: Record<string, ReportCategory> = {
  'pothole': 'POTHOLES',
  'potholes': 'POTHOLES',
  
  'cracked': 'ROAD_DAMAGE',
  'bent': 'ROAD_DAMAGE',
  'damaged_sign': 'ROAD_DAMAGE',
  'road_damage': 'ROAD_DAMAGE',
  
  'rubbish_pile': 'GARBAGE',
  'bottle': 'GARBAGE',
  'can': 'GARBAGE',
  'bag': 'GARBAGE',
  'garbage': 'GARBAGE',
  'waste': 'GARBAGE',
  
  'illegal_parking': 'OTHER',
  'graffiti': 'OTHER',
  'rust': 'ROAD_DAMAGE',
  
  'drainage': 'DRAINAGE_SEWAGE',
  'sewage': 'DRAINAGE_SEWAGE',
  'waterlogging': 'FLOODING',
  'flooding': 'FLOODING',
};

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

export function isValidCategory(category: string): category is ReportCategory {
  return VALID_CATEGORIES.includes(category as ReportCategory);
}

export function mapDetectorLabel(label: string): ReportCategory {
  const normalized = label.toLowerCase().trim();
  return DETECTOR_CATEGORY_MAP[normalized] || 'OTHER';
}
