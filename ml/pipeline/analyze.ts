import 'server-only';
import Groq from 'groq-sdk';
import { z } from 'zod';
import { ReportCategory, Severity } from '@prisma/client';
import { GROQ_CONFIG, isValidCategory } from './config';
import { getAnalyzePrompt } from './prompts';
import type { AnalyzeResult, Detection, WeatherCondition } from './types';

const groq = new Groq({ apiKey: GROQ_CONFIG.apiKey });

// Zod schema for validation
const AnalyzeSchema = z.object({
  category: z.string(),
  confidence: z.number().min(0).max(1),
  title: z.string().max(80),
  description: z.string().max(400),
  severity: z.enum(['LOW', 'MEDIUM', 'HIGH', 'CRITICAL']),
  tags: z.array(z.string().max(24)).max(6),
  conditions: z.array(z.enum(['CLEAR', 'RAIN', 'WATERLOGGED', 'NIGHT', 'OTHER'])),
});

/**
 * Layer 3: Analyze
 * Generates comprehensive metadata about the civic issue
 * 
 * @param imageBase64 - Base64-encoded JPEG image
 * @param detectorHints - Optional hints from object detector (may be empty or wrong)
 * @returns AnalyzeResult with title, description, category, severity, tags
 * @throws Error if API fails after retry
 */
export async function analyzeImage(
  imageBase64: string,
  detectorHints?: string
): Promise<AnalyzeResult> {
  let lastError: Error | null = null;

  // Try up to 2 times
  for (let attempt = 1; attempt <= 2; attempt++) {
    try {
      const prompt = getAnalyzePrompt(detectorHints);

      const response = await groq.chat.completions.create({
        model: GROQ_CONFIG.visionModel,
        messages: [
          {
            role: 'user',
            content: [
              {
                type: 'image_url',
                image_url: {
                  url: `data:image/jpeg;base64,${imageBase64}`,
                },
              },
              {
                type: 'text',
                text: prompt,
              },
            ],
          },
        ],
        temperature: 0.5, // Slightly higher for more varied descriptions
        max_tokens: GROQ_CONFIG.maxTokens,
        response_format: { type: 'json_object' }, // JSON mode
      });

      const content = response.choices[0]?.message?.content;
      if (!content) {
        throw new Error('Empty response from vision model');
      }

      // Parse and validate JSON
      const parsed = JSON.parse(content);
      const validated = AnalyzeSchema.parse(parsed);

      // Additional validation: category must be valid
      if (!isValidCategory(validated.category)) {
        console.warn(`Invalid category from VLM: ${validated.category}, defaulting to OTHER`);
        validated.category = 'OTHER';
      }

      // Sanitize text fields (trim, plain text only)
      return {
        category: validated.category as ReportCategory,
        confidence: validated.confidence,
        title: validated.title.trim().substring(0, 80),
        description: validated.description.trim().substring(0, 400),
        severity: validated.severity as Severity,
        tags: validated.tags.map(tag => tag.trim().substring(0, 24)).slice(0, 6),
        conditions: validated.conditions as WeatherCondition[],
      };
    } catch (error) {
      lastError = error instanceof Error ? error : new Error(String(error));
      console.error(`Analyze attempt ${attempt} failed:`, lastError.message);

      // If it's a validation error (bad JSON structure), retry once
      if (attempt < 2 && (error instanceof z.ZodError || error instanceof SyntaxError)) {
        await new Promise(resolve => setTimeout(resolve, 500)); // Brief delay
        continue;
      }

      // For other errors (API failure), don't retry
      break;
    }
  }

  // If analysis fails, return fallback metadata
  console.error('Analysis failed, using fallback metadata:', lastError?.message);
  
  return {
    category: 'OTHER',
    confidence: 0.3,
    title: 'Urban infrastructure issue detected',
    description: 'An issue was detected in the uploaded image. AI analysis unavailable - manual review required.',
    severity: 'MEDIUM',
    tags: ['ai-unavailable', 'needs-review'],
    conditions: ['OTHER'],
  };
}

/**
 * Helper: Format detector hints for the analyze prompt
 * 
 * @param detections - Array of detections from Layer 2
 * @returns Formatted string or undefined if no detections
 */
export function formatDetectorHints(detections: Detection[]): string | undefined {
  if (!detections || detections.length === 0) {
    return undefined;
  }

  return detections
    .map(d => `${d.label} (${(d.confidence * 100).toFixed(0)}% confidence)`)
    .join(', ');
}
