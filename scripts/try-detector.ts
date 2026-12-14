#!/usr/bin/env tsx
/**
 * Test script for detector layer
 * Usage: npx tsx scripts/try-detector.ts <image-path>
 */

import { readFileSync } from 'fs';
import { resolve } from 'path';
import { detectObjects, getTopDetection, filterByConfidence } from '../ml/pipeline/detect';

async function main() {
  const imagePath = process.argv[2];

  if (!imagePath) {
    console.error('Usage: npx tsx scripts/try-detector.ts <image-path>');
    console.error('Example: npx tsx scripts/try-detector.ts ./test-images/pothole.jpg');
    process.exit(1);
  }

  const fullPath = resolve(imagePath);
  console.log(`\n🔍 Testing detector with: ${fullPath}\n`);

  // Check environment variables
  const modelId = process.env.ROBOFLOW_MODEL;
  if (!modelId) {
    console.error('❌ Error: ROBOFLOW_MODEL not set in .env');
    console.error('   Add: ROBOFLOW_MODEL=workspace/project/version');
    process.exit(1);
  }

  console.log(`📦 Roboflow Model: ${modelId}`);
  console.log(`🔑 API Key: ${process.env.ROBOFLOW_API_KEY ? '✅ Set' : '❌ Missing'}\n`);

  // Read image
  let imageBuffer: Buffer;
  try {
    imageBuffer = readFileSync(fullPath);
  } catch (error) {
    console.error(`❌ Failed to read image: ${error}`);
    process.exit(1);
  }

  console.log(`Image size: ${(imageBuffer.length / 1024).toFixed(1)} KB\n`);

  // Test detector
  console.log('🤖 Layer 2: Object Detection');
  console.log('─'.repeat(50));

  try {
    const startTime = Date.now();
    const result = await detectObjects(imageBuffer);
    const elapsedMs = Date.now() - startTime;

    if (result.detections.length === 0) {
      console.log('⚠️  No objects detected');
      console.log(`   Image dimensions: ${result.imageWidth}x${result.imageHeight}`);
      console.log(`   Time: ${elapsedMs}ms\n`);
      
      console.log('💡 This could mean:');
      console.log('   1. Image has no detectable issues (clean road)');
      console.log('   2. Detector confidence is too low');
      console.log('   3. Issue type not in detector training data');
      console.log('   4. Poor lighting/weather affecting detection\n');
      
      return;
    }

    console.log(`✅ Found ${result.detections.length} detection(s):`);
    console.log(`   Image dimensions: ${result.imageWidth}x${result.imageHeight}`);
    console.log(`   Time: ${elapsedMs}ms\n`);

    // Show all detections
    result.detections.forEach((det, index) => {
      console.log(`Detection ${index + 1}:`);
      console.log(`   Label: ${det.label}`);
      console.log(`   Category: ${det.category}`);
      console.log(`   Confidence: ${(det.confidence * 100).toFixed(1)}%`);
      console.log(`   Box: (${det.box.x.toFixed(3)}, ${det.box.y.toFixed(3)}) ` +
                  `size ${det.box.width.toFixed(3)}x${det.box.height.toFixed(3)}`);
      console.log();
    });

    // Show top detection
    const topDet = getTopDetection(result.detections);
    if (topDet) {
      console.log('🏆 Top Detection:');
      console.log(`   ${topDet.label} (${topDet.category})`);
      console.log(`   Confidence: ${(topDet.confidence * 100).toFixed(1)}%\n`);
    }

    // Show filtered by confidence threshold
    const highConfidence = filterByConfidence(result.detections, 0.5);
    console.log(`📊 High Confidence (≥50%): ${highConfidence.length} detection(s)`);
    
    const mediumConfidence = filterByConfidence(result.detections, 0.3);
    console.log(`📊 Medium Confidence (≥30%): ${mediumConfidence.length} detection(s)`);
    console.log();

    // Category distribution
    const categories = new Map<string, number>();
    result.detections.forEach(det => {
      categories.set(det.category, (categories.get(det.category) || 0) + 1);
    });

    console.log('📈 Category Distribution:');
    categories.forEach((count, category) => {
      console.log(`   ${category}: ${count}`);
    });
    console.log();

  } catch (error) {
    console.error(`\n❌ Error: ${error}\n`);
    
    if (error instanceof Error && error.message.includes('timeout')) {
      console.log('💡 Detector timed out. This could mean:');
      console.log('   1. Roboflow API is slow/overloaded');
      console.log('   2. Network issues');
      console.log('   3. Model is processing a large image\n');
    } else if (error instanceof Error && error.message.includes('API error')) {
      console.log('💡 API error. Check:');
      console.log('   1. ROBOFLOW_API_KEY is correct');
      console.log('   2. ROBOFLOW_MODEL format: workspace/project/version');
      console.log('   3. Model is public or you have access');
      console.log('   4. Hosted API is enabled for this model\n');
    }
    
    process.exit(1);
  }
}

main();
