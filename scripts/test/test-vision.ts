import { readFileSync } from 'fs';
import { resolve } from 'path';
import { filterImage, makeGateDecision } from '../../ml/pipeline/gate';
import { analyzeImage } from '../../ml/pipeline/analyze';

async function main() {
  const imagePath = process.argv[2];

  if (!imagePath) {
    console.error('Usage: npx tsx scripts/test/test-vision.ts <image-path>');
    console.error('Example: npx tsx scripts/test/test-vision.ts ./test-images/pothole.jpg');
    process.exit(1);
  }

  const fullPath = resolve(imagePath);
  console.log(`\n Testing vision layer with: ${fullPath}\n`);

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

  console.log(' Layer 1: Filter (Gate)');
  console.log('─'.repeat(50));
  
  try {
    const startGate = Date.now();
    const gateResult = await filterImage(imageBuffer, mimeType);
    const gateMs = Date.now() - startGate;

    console.log('- Filter Result:');
    console.log(`   Is civic issue: ${gateResult.is_civic_issue}`);
    console.log(`   Confidence: ${(gateResult.confidence * 100).toFixed(1)}%`);
    console.log(`   Reason: ${gateResult.reason}`);
    console.log(`   Time: ${gateMs}ms\n`);

    const decision = makeGateDecision(gateResult);
    console.log(' Decision:');
    console.log(`   Should reject: ${decision.shouldReject}`);
    console.log(`   Needs review: ${decision.needsReview}`);
    if (decision.reason) {
      console.log(`   Reason: ${decision.reason}`);
    }
    console.log();

    if (decision.shouldReject) {
      console.log(' Image would be rejected. Stopping here.\n');
      return;
    }

    console.log('- Layer 3: Analyze');
    console.log('─'.repeat(50));

    const startAnalyze = Date.now();
    const analyzeResult = await analyzeImage(imageBuffer, mimeType, undefined);
    const analyzeMs = Date.now() - startAnalyze;

    console.log('- Analysis Result:');
    console.log(`   Category: ${analyzeResult.category}`);
    console.log(`   Confidence: ${(analyzeResult.confidence * 100).toFixed(1)}%`);
    console.log(`   Severity: ${analyzeResult.severity}`);
    console.log(`   Title: ${analyzeResult.title}`);
    console.log(`   Description: ${analyzeResult.description}`);
    console.log(`   Tags: ${analyzeResult.tags.join(', ')}`);
    console.log(`   Conditions: ${analyzeResult.conditions.join(', ')}`);
    console.log(`   Time: ${analyzeMs}ms\n`);

    console.log('- Summary');
    console.log('─'.repeat(50));
    console.log(`   Total time: ${gateMs + analyzeMs}ms`);
    console.log(`   Gate: ${gateMs}ms, Analyze: ${analyzeMs}ms`);
    console.log(`   Would publish: ${!decision.shouldReject}`);
    console.log(`   Needs review: ${decision.needsReview}\n`);

  } catch (error) {
    console.error(`\n- Error: ${error}\n`);
    process.exit(1);
  }
}

main();
