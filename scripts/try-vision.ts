#!/usr/bin/env tsx
/**
 * Test script for vision layer (Gate + Analyze)
 * Usage: npx tsx scripts/try-vision.ts <image-path>
 */

import { readFileSync } from 'fs';
import { resolve } from 'path';
import { filterImage, makeGateDecision } from '../ml/pipeline/gate';
import { analyzeImage } from '../ml/pipeline/analyze';

async function main() {
  const imagePath = process.argv[2];

  if (!imagePath) {
    console.error('Usage: npx tsx scripts/try-vision.ts <image-path>');
    console.error('Example: npx tsx scripts/try-vision.ts ./test-images/pothole.jpg');
    process.exit(1);
  }

  const fullPath = resolve(imagePath);
  console.log(`\n📸 Testing vision layer with: ${fullPath}\n`);

  // Read image and convert to base64
  let imageBuffer: Buffer;
  try {
    imageBuffer = readFileSync(fullPath);
  } catch (error) {
    console.error(`❌ Failed to read image: ${error}`);
    process.exit(1);
  }

  const imageBase64 = imageBuffer.toString('base64');
  console.log(`Image size: ${(imageBuffer.length / 1024).toFixed(1)} KB\n`);

  // Test Layer 1: Filter (Gate)
  console.log('🚪 Layer 1: Filter (Gate)');
  console.log('─'.repeat(50));
  
  try {
    const startGate = Date.now();
    const gateResult = await filterImage(imageBase64);
    const gateMs = Date.now() - startGate;

    console.log('✅ Filter Result:');
    console.log(`   Is civic issue: ${gateResult.is_civic_issue}`);
    console.log(`   Confidence: ${(gateResult.confidence * 100).toFixed(1)}%`);
    console.log(`   Reason: ${gateResult.reason}`);
    console.log(`   Time: ${gateMs}ms\n`);

    const decision = makeGateDecision(gateResult);
    console.log('📋 Decision:');
    console.log(`   Should reject: ${decision.shouldReject}`);
    console.log(`   Needs review: ${decision.needsReview}`);
    if (decision.reason) {
      console.log(`   Reason: ${decision.reason}`);
    }
    console.log();

    // If rejected, stop here
    if (decision.shouldReject) {
      console.log('⛔ Image would be rejected. Stopping here.\n');
      return;
    }

    // Test Layer 3: Analyze
    console.log('🔍 Layer 3: Analyze');
    console.log('─'.repeat(50));

    const startAnalyze = Date.now();
    const analyzeResult = await analyzeImage(imageBase64, undefined);
    const analyzeMs = Date.now() - startAnalyze;

    console.log('✅ Analysis Result:');
    console.log(`   Category: ${analyzeResult.category}`);
    console.log(`   Confidence: ${(analyzeResult.confidence * 100).toFixed(1)}%`);
    console.log(`   Severity: ${analyzeResult.severity}`);
    console.log(`   Title: ${analyzeResult.title}`);
    console.log(`   Description: ${analyzeResult.description}`);
    console.log(`   Tags: ${analyzeResult.tags.join(', ')}`);
    console.log(`   Conditions: ${analyzeResult.conditions.join(', ')}`);
    console.log(`   Time: ${analyzeMs}ms\n`);

    // Test with detector hints
    console.log('🔍 Layer 3: Analyze (with mock detector hints)');
    console.log('─'.repeat(50));

    const mockHints = 'pothole (87% confidence), road_damage (65% confidence)';
    const startAnalyze2 = Date.now();
    const analyzeResult2 = await analyzeImage(imageBase64, mockHints);
    const analyzeMs2 = Date.now() - startAnalyze2;

    console.log('✅ Analysis Result (with hints):');
    console.log(`   Category: ${analyzeResult2.category}`);
    console.log(`   Confidence: ${(analyzeResult2.confidence * 100).toFixed(1)}%`);
    console.log(`   Title: ${analyzeResult2.title}`);
    console.log(`   Description: ${analyzeResult2.description}`);
    console.log(`   Time: ${analyzeMs2}ms\n`);

    // Summary
    console.log('📊 Summary');
    console.log('─'.repeat(50));
    console.log(`   Total time: ${gateMs + analyzeMs + analyzeMs2}ms`);
    console.log(`   Gate: ${gateMs}ms, Analyze: ${analyzeMs}ms, Analyze w/ hints: ${analyzeMs2}ms`);
    console.log(`   Would publish: ${!decision.shouldReject}`);
    console.log(`   Needs review: ${decision.needsReview}\n`);

  } catch (error) {
    console.error(`\n❌ Error: ${error}\n`);
    process.exit(1);
  }
}

main();
