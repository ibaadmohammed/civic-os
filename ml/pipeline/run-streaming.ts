
import type { PipelineInput } from "./run";
import { analyzeImageCombined } from "./analyze";
import { detectObjects } from "./detect";
import { fuseResults } from "./fuse";
import { validateLocation } from "./location";
import { getMlaFromLocation } from "./mla";

export interface PipelineEvent {
  step: string;
  status: "running" | "done" | "failed";
  message: string;
  detail?: string;
  errorType?: "rejection" | "server";
  ms?: number;
  data?: any;
}

export async function* runPipelineStreaming(
  input: PipelineInput
): AsyncGenerator<PipelineEvent> {
  const startTime = Date.now();
  let stepStart = Date.now();

  try {
    yield {
      step: "resize",
      status: "running",
      message: "Processing your photo...",
    };

    stepStart = Date.now();

    const sharp = (await import("sharp")).default;

    const originalSizeKB = (input.imageBuffer.length / 1024).toFixed(1);

    const resizedBuffer = await sharp(input.imageBuffer)
      .resize(1024, 1024, {
        fit: "inside",
        withoutEnlargement: true,
      })
      .jpeg({ quality: 85 })
      .toBuffer();

    const resizedSizeKB = (resizedBuffer.length / 1024).toFixed(1);
    const processedMimeType = "image/jpeg";

    yield {
      step: "resize",
      status: "done",
      message: "Photo processed",
      detail: `Optimized from ${originalSizeKB}KB to ${resizedSizeKB}KB`,
      ms: Date.now() - stepStart,
    };

    // ----- Location Validation -----

    if (input.latitude !== undefined && input.longitude !== undefined) {
      yield {
        step: "location",
        status: "running",
        message: "Checking location...",
      };

      stepStart = Date.now();

      const location = validateLocation(
        input.latitude,
        input.longitude,
        input.locationSource || "GPS",
        input.accuracyMeters
      );

      if (!location.isValid) {
        yield {
          step: "location",
          status: "failed",
          message: "Location outside GHMC",
          detail:
            "CivicOS only accepts reports from Greater Hyderabad Municipal Corporation area",
          errorType: "rejection",
          ms: Date.now() - stepStart,
        };
        return;
      }

      const mla = getMlaFromLocation(location);

      yield {
        step: "location",
        status: "done",
        message: "Location verified",
        detail: `${location.ward?.wardName || "Ward"} · ${
          location.constituency?.acName || "Constituency"
        }${mla ? ` · ${mla.name}` : ""}`,
        ms: Date.now() - stepStart,
        data: { location, mla },
      };
    } else {
      yield {
        step: "location",
        status: "done",
        message: "No GPS provided",
        detail: "Report will be created without location data",
      };
    }

    // ----- Vision + Detector in Parallel -----

    yield {
      step: "vision",
      status: "running",
      message: "Reading the photo with the vision model...",
    };

    yield {
      step: "detector",
      status: "running",
      message: "Detecting objects...",
    };

    stepStart = Date.now();

    const parallelStart = Date.now();
    const detectorAbort = new AbortController();

    const detectorPromise = detectObjects(
      resizedBuffer,
      detectorAbort.signal
    );

    const visionPromise = analyzeImageCombined(
      resizedBuffer,
      processedMimeType
    );

    const [detectResult, combinedVision] = await Promise.all([
      detectorPromise,
      visionPromise,
    ]);

    const parallelTime = Date.now() - parallelStart;

    // ----- Vision Rejection -----

    if (!combinedVision.is_civic_issue) {
      detectorAbort.abort();

      yield {
        step: "vision",
        status: "failed",
        message: "Not a civic issue",
        detail: combinedVision.gate_reason,
        errorType: "rejection",
        ms: parallelTime,
      };

      yield {
        step: "detector",
        status: "done",
        message: "Detector cancelled",
        detail: "Image rejected by vision model",
      };

      return;
    }

    yield {
      step: "vision",
      status: "done",
      message: "Civic issue confirmed",
      detail: `${
        combinedVision.analysis.category
      } · ${combinedVision.analysis.severity} severity · ${(
        combinedVision.analysis.confidence * 100
      ).toFixed(0)}% confidence`,
      ms: parallelTime,
      data: { analysis: combinedVision.analysis },
    };

    // ----- Detector Result -----

    if (detectResult.detections.length === 0) {
      yield {
        step: "detector",
        status: "done",
        message: "No objects detected",
        detail: "Continuing with vision model analysis",
        ms: parallelTime,
      };
    } else {
      yield {
        step: "detector",
        status: "done",
        message: "Objects detected",
        detail: `Found ${detectResult.detections.length} object${
          detectResult.detections.length > 1 ? "s" : ""
        }`,
        ms: parallelTime,
        data: { detections: detectResult.detections },
      };
    }

    // ----- Fusion -----

    yield {
      step: "fusion",
      status: "running",
      message: "Determining final category...",
    };

    stepStart = Date.now();

    const fusionResult = fuseResults(
      combinedVision.analysis,
      detectResult.detections
    );

    yield {
      step: "fusion",
      status: "done",
      message: "Category determined",
      detail: `${fusionResult.finalCategory} (${
        fusionResult.categorySource === "VLM"
          ? "vision model"
          : "object detector"
      })`,
      ms: Date.now() - stepStart,
      data: { fusion: fusionResult },
    };

    // ----- Final Result -----

    yield {
      step: "complete",
      status: "done",
      message: "Analysis complete",
      detail: `Processed in ${(
        (Date.now() - startTime) /
        1000
      ).toFixed(1)}s`,
      ms: Date.now() - startTime,
      data: {
        reportData: {
          title: combinedVision.analysis.title,
          description: combinedVision.analysis.description,
          category: fusionResult.finalCategory,
          severity: combinedVision.analysis.severity,
          tags: combinedVision.analysis.tags,
          aiConfidence: fusionResult.needsReview
            ? combinedVision.analysis.confidence * 0.8
            : combinedVision.analysis.confidence,
          categorySource: fusionResult.categorySource,
          needsReview: fusionResult.needsReview,
          detections: detectResult.detections.map((d) => ({
            label: d.label,
            confidence: d.confidence,
            box: d.box,
          })),
        },
      },
    };
  } catch (error) {
    console.error("[ML Pipeline] Pipeline failed:", error);

    yield {
      step: "error",
      status: "failed",
      message: "Something went wrong, please try again",
      errorType: "server",
    };
  }
}
