import 'server-only';
import { ROBOFLOW_CONFIG, mapDetectorLabel } from './config';
import type { Detection, DetectResult } from './types';

/**
 * Layer 2: Object Detection
 * Uses Roboflow hosted API to detect civic infrastructure issues
 * 
 * @param imageBuffer - JPEG image buffer
 * @returns DetectResult with detections and bounding boxes
 */
export async function detectObjects(imageBuffer: Buffer): Promise<DetectResult> {
  const startTime = Date.now();
  
  try {
    // Convert buffer to base64
    const imageBase64 = imageBuffer.toString('base64');

    // Build Roboflow API URL
    // Format: https://serverless.roboflow.com/{workspace}/{project}/{version}
    const apiUrl = `${ROBOFLOW_CONFIG.endpoint}/${ROBOFLOW_CONFIG.model}`;

    // Set timeout for the request
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), ROBOFLOW_CONFIG.timeout);

    try {
      const response = await fetch(apiUrl, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${ROBOFLOW_CONFIG.apiKey}`,
          'Content-Type': 'application/x-www-form-urlencoded',
        },
        body: imageBase64,
        signal: controller.signal,
      });

      clearTimeout(timeoutId);

      if (!response.ok) {
        const errorText = await response.text();
        throw new Error(`Roboflow API error (${response.status}): ${errorText}`);
      }

      const result = await response.json();

      // Parse Roboflow response format
      // Expected: { predictions: [...], image: { width, height } }
      const predictions = result.predictions || [];
      const imageWidth = result.image?.width || 640;
      const imageHeight = result.image?.height || 640;

      // Convert to our Detection format
      const detections: Detection[] = predictions.map((pred: any) => {
        // Roboflow returns boxes in different formats depending on model
        // Most common: { x, y, width, height } (center-based)
        // Some models: { x1, y1, x2, y2 } (corner-based)
        
        let normalizedBox;
        if ('x' in pred && 'width' in pred) {
          // Center-based format - convert to top-left corner
          const x = pred.x - pred.width / 2;
          const y = pred.y - pred.height / 2;
          normalizedBox = {
            x: x / imageWidth,
            y: y / imageHeight,
            width: pred.width / imageWidth,
            height: pred.height / imageHeight,
          };
        } else if ('x1' in pred && 'x2' in pred) {
          // Corner-based format
          normalizedBox = {
            x: pred.x1 / imageWidth,
            y: pred.y1 / imageHeight,
            width: (pred.x2 - pred.x1) / imageWidth,
            height: (pred.y2 - pred.y1) / imageHeight,
          };
        } else {
          console.warn('Unknown bounding box format:', pred);
          normalizedBox = { x: 0, y: 0, width: 0, height: 0 };
        }

        // Map detector label to our category system
        const label = pred.class || pred.label || 'unknown';
        const category = mapDetectorLabel(label);

        return {
          label,
          category,
          confidence: pred.confidence || 0,
          box: normalizedBox,
        };
      });

      const elapsedMs = Date.now() - startTime;
      console.log(`Detector found ${detections.length} objects in ${elapsedMs}ms`);

      return {
        detections,
        imageWidth,
        imageHeight,
      };

    } catch (fetchError) {
      clearTimeout(timeoutId);
      
      if (fetchError instanceof Error && fetchError.name === 'AbortError') {
        throw new Error(`Detector timeout after ${ROBOFLOW_CONFIG.timeout}ms`);
      }
      
      throw fetchError;
    }

  } catch (error) {
    const elapsedMs = Date.now() - startTime;
    console.error(`Detector failed after ${elapsedMs}ms:`, error);

    // A failed detector should not block the pipeline
    // Return empty detections and let VLM handle it
    return {
      detections: [],
      imageWidth: 0,
      imageHeight: 0,
    };
  }
}

/**
 * Get the highest confidence detection
 * 
 * @param detections - Array of detections
 * @returns Top detection or null if empty
 */
export function getTopDetection(detections: Detection[]): Detection | null {
  if (!detections || detections.length === 0) {
    return null;
  }

  return detections.reduce((best, current) =>
    current.confidence > best.confidence ? current : best
  );
}

/**
 * Filter detections by confidence threshold
 * 
 * @param detections - Array of detections
 * @param minConfidence - Minimum confidence (0-1)
 * @returns Filtered detections
 */
export function filterByConfidence(
  detections: Detection[],
  minConfidence: number
): Detection[] {
  return detections.filter(d => d.confidence >= minConfidence);
}
