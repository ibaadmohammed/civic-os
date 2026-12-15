import { ROBOFLOW_CONFIG, mapDetectorLabel } from './config';
import type { Detection, DetectResult } from './types';

export async function detectObjects(imageBuffer: Buffer, abortSignal?: AbortSignal): Promise<DetectResult> {
  const startTime = Date.now();
  
  try {
    const imageBase64 = imageBuffer.toString('base64');

    const [workspace, project, version] = ROBOFLOW_CONFIG.model.split('/');

    const apiUrl = `https://serverless.roboflow.com/${project}/${version}`;

    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), ROBOFLOW_CONFIG.timeout);
    
    const combinedSignal = abortSignal || controller.signal;

    try {
      const response = await fetch(apiUrl, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${ROBOFLOW_CONFIG.apiKey}`,
          'Content-Type': 'application/x-www-form-urlencoded',
        },
        body: imageBase64,
        signal: combinedSignal,
      });

      clearTimeout(timeoutId);

      if (!response.ok) {
        const errorText = await response.text();
        throw new Error(`Roboflow API error (${response.status}): ${errorText}`);
      }

      const result = await response.json();

      const predictions = result.predictions || [];
      const imageWidth = result.image?.width || 640;
      const imageHeight = result.image?.height || 640;

      const detections: Detection[] = predictions.map((pred: any) => {
        
        let normalizedBox;
        if ('x' in pred && 'width' in pred) {
          const x = pred.x - pred.width / 2;
          const y = pred.y - pred.height / 2;
          normalizedBox = {
            x: x / imageWidth,
            y: y / imageHeight,
            width: pred.width / imageWidth,
            height: pred.height / imageHeight,
          };
        } else if ('x1' in pred && 'x2' in pred) {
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

    return {
      detections: [],
      imageWidth: 0,
      imageHeight: 0,
    };
  }
}

export function getTopDetection(detections: Detection[]): Detection | null {
  if (!detections || detections.length === 0) {
    return null;
  }

  return detections.reduce((best, current) =>
    current.confidence > best.confidence ? current : best
  );
}

export function filterByConfidence(
  detections: Detection[],
  minConfidence: number
): Detection[] {
  return detections.filter(d => d.confidence >= minConfidence);
}
