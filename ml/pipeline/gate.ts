import 'server-only';
import Groq from 'groq-sdk';
import { z } from 'zod';
import { GROQ_CONFIG, THRESHOLDS } from './config';
import { FILTER_PROMPT } from './prompts';
import type { GateResult } from './types';

const groq = new Groq({ apiKey: GROQ_CONFIG.apiKey });

// Zod schema for validation
const GateSchema = z.object({
  is_civic_issue: z.boolean(),
  confidence: z.number().min(0).max(1),
  reason: z.string().max(120),
});

/**
 * Layer 1: Filter
 * Determines if an image shows a civic infrastructure issue
 * 
 * @param imageBase64 - Base64-encoded JPEG image
 * @returns GateResult with decision and confidence
 * @throws Error if API fails after retry
 */
export async function filterImage(imageBase64: string): Promise<GateResult> {
  let lastError: Error | null = null;

  // Try up to 2 times
  for (let attempt = 1; attempt <= 2; attempt++) {
    try {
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
                text: FILTER_PROMPT,
              },
            ],
          },
        ],
        temperature: GROQ_CONFIG.temperature,
        max_tokens: 150,
        response_format: { type: 'json_object' }, // JSON mode
      });

      const content = response.choices[0]?.message?.content;
      if (!content) {
        throw new Error('Empty response from vision model');
      }

      // Parse and validate JSON
      const parsed = JSON.parse(content);
      const validated = GateSchema.parse(parsed);

      return {
        is_civic_issue: validated.is_civic_issue,
        confidence: validated.confidence,
        reason: validated.reason.trim(),
      };
    } catch (error) {
      lastError = error instanceof Error ? error : new Error(String(error));
      console.error(`Gate attempt ${attempt} failed:`, lastError.message);

      // If it's a validation error (bad JSON structure), retry once
      if (attempt < 2 && (error instanceof z.ZodError || error instanceof SyntaxError)) {
        await new Promise(resolve => setTimeout(resolve, 500)); // Brief delay
        continue;
      }

      // For other errors (API failure), don't retry
      break;
    }
  }

  // Fail closed: reject the upload if filtering fails
  throw new Error(
    `Image filtering service unavailable: ${lastError?.message || 'Unknown error'}. Please try again.`
  );
}

/**
 * Decides if an image should be rejected, allowed, or flagged for review
 * 
 * @param gateResult - Result from filterImage
 * @returns Decision object
 */
export function makeGateDecision(gateResult: GateResult): {
  shouldReject: boolean;
  needsReview: boolean;
  reason?: string;
} {
  const { is_civic_issue, confidence, reason } = gateResult;

  // Not a civic issue and high confidence → reject
  if (!is_civic_issue && confidence >= THRESHOLDS.gate.rejectConfidence) {
    return {
      shouldReject: true,
      needsReview: false,
      reason: `Image rejected: ${reason}`,
    };
  }

  // Not a civic issue but lower confidence → flag for review
  if (!is_civic_issue && confidence >= THRESHOLDS.gate.reviewConfidence) {
    return {
      shouldReject: false,
      needsReview: true,
      reason: `Uncertain: ${reason}`,
    };
  }

  // Looks like a civic issue → proceed
  return {
    shouldReject: false,
    needsReview: false,
  };
}
