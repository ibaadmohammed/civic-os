
import { config } from 'dotenv';
config();

import { readFileSync } from 'fs';
import { resolve } from 'path';
import { analyzeImageCombined } from '../../ml/pipeline/analyze';
import { detectObjects, getTopDetection } from '../../ml/pipeline/detect';
import { fuseResults, calculateOverallConfidence } from '../../ml/pipeline/fuse';

async function main() {
  const imagePath = process.argv[2];

  if (!imagePath) {
    console.error('Usage: npx tsx scripts/test/test-pipeline.ts <image-path>');
    console.error('Example: npx tsx scripts/test/test-pipeline.ts ./test-images/pothole.jpg');
    process.exit(1);
  }

  const fullPath = resolve(imagePath);
  console.log(`\n- Testing complete pipeline with: ${fullPath}\n`);

  let imageBuffer: Buffer;
  let mimeType: string;
  try {
    imageBuffer = readFileSync(fullPath);
    if (fullPath.endsWith('.png')) {
      mimeType = 'image/png';
    } else if (fullPath.endsWith('.webp')) {
      mimeType = 'image/webp';
    } else {
      mimeType = 'image/jpeg';
    }
  } catch (error) {
    console.error(`- Failed to read image: ${error}`);
    process.exit(1);
  }

  console.log(`Image size: ${(imageBuffer.length / 1024).toFixed(1)} KB\n`);

  const timings: Record<string, number> = {};

  try {
    console.log('- Running Gate + Detection in Parallel...');
    console.log('─'.repeat(60));

    const parallelStart = Date.now();

    const [detectResult, combinedVision] = await Promise.all([
      detectObjects(imageBuffer),
      analyzeImageCombined(imageBuffer, mimeType),
    ]);

    const parallelTime = Date.now() - parallelStart;

    console.log(`- Parallel execution completed in ${parallelTime}ms\n`);

    console.log(' Layer 1: Gate Result');
    console.log('─'.repeat(60));
    console.log(`   Is civic issue: ${combinedVision.is_civic_issue} (${(combinedVision.analysis.confidence * 100).toFixed(0)}%)`);
    console.log(`   Reason: ${combinedVision.gate_reason}\n`);

    if (!combinedVision.is_civic_issue) {
      console.log(` REJECTED: ${combinedVision.gate_reason}\n`);
      console.log('Pipeline stopped. Image would not be published.\n');
      return;
    }

    console.log(' Layer 2: Detection Result');
    console.log('─'.repeat(60));

    if (detectResult.detections.length === 0) {
      console.log(`-  No objects detected\n`);
    } else {
      const topDet = getTopDetection(detectResult.detections);
      console.log(`- Found ${detectResult.detections.length} detection(s)`);
      if (topDet) {
        console.log(`   Top: ${topDet.label} → ${topDet.category} (${(topDet.confidence * 100).toFixed(0)}%)`);
      }
      console.log();
    }

    console.log('- Layer 3: Analysis Result');
    console.log('─'.repeat(60));
    const analyzeResult = combinedVision.analysis;

    console.log(`- Category: ${analyzeResult.category} (${(analyzeResult.confidence * 100).toFixed(0)}%)`);
    console.log(`   Severity: ${analyzeResult.severity}`);
    console.log(`   Title: ${analyzeResult.title}`);
    console.log(`   Description: ${analyzeResult.description}`);
    console.log(`   Tags: ${analyzeResult.tags.join(', ')}`);
    console.log(`   Conditions: ${analyzeResult.conditions.join(', ')}\n`);

    console.log(' Fusion: Category Decision');
    console.log('─'.repeat(60));

    const fusionResult = fuseResults(analyzeResult, detectResult.detections);
    const overallConfidence = calculateOverallConfidence(analyzeResult, detectResult.detections);

    console.log(`- Final Category: ${fusionResult.finalCategory}`);
    console.log(`   Source: ${fusionResult.categorySource}`);
    console.log(`   VLM & Detector Agree: ${fusionResult.agree ? 'Yes ✓' : 'No ✗'}`);
    console.log(`   Overall Confidence: ${(overallConfidence * 100).toFixed(0)}%`);
    console.log(`   Needs Review: ${fusionResult.needsReview ? 'Yes-' : 'No'}\n`);

    console.log('- Pipeline Summary');
    console.log('─'.repeat(60));
    console.log(`   Total time: ${parallelTime}ms`);
    console.log();
    console.log('   Would Publish:  Yes');
    console.log(`   Final Category: ${fusionResult.finalCategory}`);
    console.log(`   Severity: ${analyzeResult.severity}`);
    console.log(`   Needs Review: ${fusionResult.needsReview ? '-  Yes' : '- No'}`);
    console.log();

    console.log('- Report Metadata (would be saved to database)');
    console.log('─'.repeat(60));
    console.log(JSON.stringify({
      title: analyzeResult.title,
      description: analyzeResult.description,
      category: fusionResult.finalCategory,
      categorySource: fusionResult.categorySource,
      severity: analyzeResult.severity,
      tags: analyzeResult.tags,
      aiConfidence: overallConfidence,
      needsReview: fusionResult.needsReview,
      conditions: analyzeResult.conditions,
      detections: detectResult.detections.length,
    }, null, 2));
    console.log();

  } catch (error) {
    console.error(`\n- Pipeline Error: ${error}\n`);
    process.exit(1);
  }
}

main();
