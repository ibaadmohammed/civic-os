#!/usr/bin/env tsx
/**
 * Test script for complete pipeline (Gate + Detect + Analyze + Fuse)
 * Usage: npx tsx scripts/try-pipeline.ts <image-path>
 */

import { readFileSync } from 'fs';
import { resolve } from 'path';
import { filterImage, makeGateDecision } from '../ml/pipeline/gate';
import { detectObjects, getTopDetection } from '../ml/pipeline/detect';
import { analyzeImage, formatDetectorHints } from '../ml/pipeline/analyze';
import { fuseResults, calculateOverallConfidence } from '../ml/pipeline/fuse';

async function main() {
  const imagePath = process.argv[2];

  if (!imagePath) {
    console.error('Usage: npx tsx scripts/try-pipeline.ts <image-path>');
    console.error('Example: npx tsx scripts/try-pipeline.ts ./test-images/pothole.jpg');
    process.exit(1);
  }

  const fullPath = resolve(imagePath);
  console.log(`\n🚀 Testing complete pipeline with: ${fullPath}\n`);

  // Read image
  let imageBuffer: Buffer;
  try {
    imageBuffer = readFileSync(fullPath);
  } catch (error) {
    console.error(`❌ Failed to read image: ${error}`);
    process.exit(1);
  }

  const imageBase64 = imageBuffer.toString('base64');
  console.log(`Image size: ${(imageBuffer.length / 1024).toFixed(1)} KB\n`);

  const timings: Record<string, number> = {};

  try {
    // === LAYER 1: FILTER ===
    console.log('🚪 Layer 1: Filter (Gate)');
    console.log('─'.repeat(60));
    
    const t1 = Date.now();
    const gateResult = await filterImage(imageBase64);
    timings.gate = Date.now() - t1;

    console.log(`✅ Is civic issue: ${gateResult.is_civic_issue} (${(gateResult.confidence * 100).toFixed(0)}%)`);
    console.log(`   Reason: ${gateResult.reason}`);
    console.log(`   Time: ${timings.gate}ms\n`);

    const gateDecision = makeGateDecision(gateResult);
    
    if (gateDecision.shouldReject) {
      console.log(`⛔ REJECTED: ${gateDecision.reason}\n`);
      console.log('Pipeline stopped. Image would not be published.\n');
      return;
    }

    // === LAYER 2: DETECT (in parallel with Layer 1 in real pipeline) ===
    console.log('🤖 Layer 2: Object Detection');
    console.log('─'.repeat(60));

    const t2 = Date.now();
    const detectResult = await detectObjects(imageBuffer);
    timings.detect = Date.now() - t2;

    if (detectResult.detections.length === 0) {
      console.log(`⚠️  No objects detected (${timings.detect}ms)\n`);
    } else {
      const topDet = getTopDetection(detectResult.detections);
      console.log(`✅ Found ${detectResult.detections.length} detection(s) (${timings.detect}ms)`);
      if (topDet) {
        console.log(`   Top: ${topDet.label} → ${topDet.category} (${(topDet.confidence * 100).toFixed(0)}%)`);
      }
      console.log();
    }

    // === LAYER 3: ANALYZE ===
    console.log('🔍 Layer 3: Analyze (with detector hints)');
    console.log('─'.repeat(60));

    const detectorHints = formatDetectorHints(detectResult.detections);
    const t3 = Date.now();
    const analyzeResult = await analyzeImage(imageBase64, detectorHints);
    timings.analyze = Date.now() - t3;

    console.log(`✅ Category: ${analyzeResult.category} (${(analyzeResult.confidence * 100).toFixed(0)}%)`);
    console.log(`   Severity: ${analyzeResult.severity}`);
    console.log(`   Title: ${analyzeResult.title}`);
    console.log(`   Description: ${analyzeResult.description}`);
    console.log(`   Tags: ${analyzeResult.tags.join(', ')}`);
    console.log(`   Conditions: ${analyzeResult.conditions.join(', ')}`);
    console.log(`   Time: ${timings.analyze}ms\n`);

    // === FUSION ===
    console.log('🔀 Fusion: Category Decision');
    console.log('─'.repeat(60));

    const fusionResult = fuseResults(analyzeResult, detectResult.detections);
    const overallConfidence = calculateOverallConfidence(analyzeResult, detectResult.detections);

    console.log(`✅ Final Category: ${fusionResult.finalCategory}`);
    console.log(`   Source: ${fusionResult.categorySource}`);
    console.log(`   VLM & Detector Agree: ${fusionResult.agree ? 'Yes ✓' : 'No ✗'}`);
    console.log(`   Overall Confidence: ${(overallConfidence * 100).toFixed(0)}%`);
    console.log(`   Needs Review: ${fusionResult.needsReview ? 'Yes ⚠️' : 'No'}\n`);

    // === SUMMARY ===
    console.log('📊 Pipeline Summary');
    console.log('─'.repeat(60));
    console.log(`   Total time: ${Object.values(timings).reduce((a, b) => a + b, 0)}ms`);
    console.log(`   Gate: ${timings.gate}ms | Detect: ${timings.detect}ms | Analyze: ${timings.analyze}ms`);
    console.log();
    console.log('   Would Publish: ✅ Yes');
    console.log(`   Final Category: ${fusionResult.finalCategory}`);
    console.log(`   Severity: ${analyzeResult.severity}`);
    console.log(`   Needs Review: ${fusionResult.needsReview ? '⚠️  Yes' : '✅ No'}`);
    console.log();

    // === METADATA FOR REPORT ===
    console.log('📝 Report Metadata (would be saved to database)');
    console.log('─'.repeat(60));
    console.log(JSON.stringify({
      title: analyzeResult.title,
      description: analyzeResult.description,
      category: fusionResult.finalCategory,
      categorySource: fusionResult.categorySource,
      severity: analyzeResult.severity,
      tags: analyzeResult.tags,
      aiConfidence: overallConfidence,
      needsReview: fusionResult.needsReview || gateDecision.needsReview,
      conditions: analyzeResult.conditions,
      detections: detectResult.detections.length,
    }, null, 2));
    console.log();

  } catch (error) {
    console.error(`\n❌ Pipeline Error: ${error}\n`);
    process.exit(1);
  }
}

main();
