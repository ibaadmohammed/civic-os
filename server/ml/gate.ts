import Groq from 'groq-sdk';
import { z } from 'zod';
import { GROQ_CONFIG, THRESHOLDS } from './config';
import { FILTER_PROMPT } from './prompts';
import type { GateResult } from './types';

let groq: Groq | null = null;

function getGroqClient() {
  if (!groq) {
    groq = new Groq({ 
      apiKey: GROQ_CONFIG.apiKey,
      maxRetries: 0,
      timeout: 15000,
    });
  }
  return groq;
}

const GateSchema = z.object({
  is_civic_issue: z.boolean(),
  confidence: z.number().min(0).max(1),
  reason: z.string().max(120),
});

export async function filterImage(imageBuffer: Buffer, mimeType: string): Promise<GateResult> {
  const imageBase64 = imageBuffer.toString('base64');
  
  let lastError: Error | null = null;

  for (let attempt = 1; attempt <= 2; attempt++) {
    const wallStart = Date.now();
    try {
      const response = await getGroqClient().chat.completions.create({
        model: GROQ_CONFIG.visionModel,
        messages: [
          {
            role: 'user',
            content: [
              {
                type: 'image_url',
                image_url: {
                  url: `data:${mimeType};base64,${imageBase64}`,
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
        response_format: { type: 'json_object' },
        // @ts-ignore - reasoning_effort parameter
        reasoning_effort: 'none',
      });
      
      const wallTime = Date.now() - wallStart;

      const content = response.choices[0]?.message?.content;
      if (!content) {
        throw new Error('Empty response from vision model');
      }

      const parsed = JSON.parse(content);
      const validated = GateSchema.parse(parsed);

      console.log(`[Gate] Groq response:`, {
        model: response.model,
        usage: response.usage,
        created: response.created,
        id: response.id,
        wallTime: `${wallTime}ms`,
        groqTotalTime: response.usage?.total_time ? `${(response.usage.total_time * 1000).toFixed(0)}ms` : 'N/A',
      });

      return {
        is_civic_issue: validated.is_civic_issue,
        confidence: validated.confidence,
        reason: validated.reason.trim(),
      };
    } catch (error) {
      lastError = error instanceof Error ? error : new Error(String(error));
      
      if ('response' in lastError && lastError.response) {
        const resp = lastError.response as any;
        console.error(`[Gate] HTTP Error:`, {
          status: resp.status,
          statusText: resp.statusText,
          headers: {
            'x-ratelimit-limit': resp.headers?.get?.('x-ratelimit-limit'),
            'x-ratelimit-remaining': resp.headers?.get?.('x-ratelimit-remaining'),
            'x-ratelimit-reset': resp.headers?.get?.('x-ratelimit-reset'),
            'retry-after': resp.headers?.get?.('retry-after'),
          },
        });
      }
      
      console.error(`Gate attempt ${attempt} failed:`, lastError.message);

      if (attempt < 2 && (error instanceof z.ZodError || error instanceof SyntaxError)) {
        await new Promise(resolve => setTimeout(resolve, 500));
        continue;
      }

      break;
    }
  }

  throw new Error(
    `Image filtering service unavailable: ${lastError?.message || 'Unknown error'}. Please try again.`
  );
}

export function makeGateDecision(gateResult: GateResult): {
  shouldReject: boolean;
  needsReview: boolean;
  reason?: string;
} {
  const { is_civic_issue, confidence, reason } = gateResult;

  if (!is_civic_issue && confidence >= THRESHOLDS.gate.rejectConfidence) {
    return {
      shouldReject: true,
      needsReview: false,
      reason: `Image rejected: ${reason}`,
    };
  }

  if (!is_civic_issue && confidence >= THRESHOLDS.gate.reviewConfidence) {
    return {
      shouldReject: false,
      needsReview: true,
      reason: `Uncertain: ${reason}`,
    };
  }

  return {
    shouldReject: false,
    needsReview: false,
  };
}
