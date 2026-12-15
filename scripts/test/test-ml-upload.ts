import { config } from 'dotenv';
config();

import fs from "fs";
import path from "path";
import { runPipeline } from "../../ml/pipeline/run";

async function main() {
  const args = process.argv.slice(2);
  
  if (args.length === 0) {
    console.log("Usage: npx tsx scripts/test/test-ml-upload.ts <image-path> [latitude] [longitude]");
    console.log("\nExample:");
    console.log("  npx tsx scripts/test/test-ml-upload.ts ./test.jpg");
    console.log("  npx tsx scripts/test/test-ml-upload.ts ./test.jpg 17.3616 78.4747");
    process.exit(1);
  }
  
  const imagePath = args[0];
  const latitude = args[1] ? Number(args[1]) : undefined;
  const longitude = args[2] ? Number(args[2]) : undefined;
  
  if (!fs.existsSync(imagePath)) {
    console.error(`Error: Image file not found: ${imagePath}`);
    process.exit(1);
  }
  
  console.log("- Testing ML Pipeline Upload");
  console.log("=" .repeat(80));
  console.log(`Image: ${imagePath}`);
  if (latitude && longitude) {
    console.log(`Location: ${latitude}, ${longitude}`);
  } else {
    console.log("Location: Not provided");
  }
  console.log();
  
  const imageBuffer = fs.readFileSync(imagePath);
  const ext = path.extname(imagePath).toLowerCase();
  const mimeType = ext === ".png" ? "image/png" : "image/jpeg";
  
  console.log(`Image size: ${(imageBuffer.length / 1024).toFixed(2)} KB`);
  console.log(`MIME type: ${mimeType}`);
  console.log();
  
  console.log("⏳ Running pipeline...\n");
  
  const result = await runPipeline({
    imageBuffer,
    mimeType,
    userId: "test-user-id",
    latitude,
    longitude,
    locationSource: latitude && longitude ? "GPS" : undefined,
  });
  
  console.log("=" .repeat(80));
  
  if (!result.success) {
    console.log("- PIPELINE REJECTED\n");
    
    if (result.rejectLayer) {
      const layerNames = ["", "Filter", "Detect", "Analyze", "Location"];
      console.log(`Rejected at: Layer ${result.rejectLayer} (${layerNames[result.rejectLayer]})`);
    }
    
    if (result.rejectReason) {
      console.log(`Reason: ${result.rejectReason}`);
    }
    
    if (result.error) {
      console.log(`Error: ${result.error}`);
    }
    
    console.log();
  } else {
    console.log("- PIPELINE SUCCESS\n");
    
    const data = result.reportData!;
    
    console.log("- Report Data:");
    console.log(`   Title: ${data.title}`);
    console.log(`   Category: ${data.category} (${data.categorySource})`);
    console.log(`   Severity: ${data.severity}`);
    console.log(`   Confidence: ${(data.aiConfidence * 100).toFixed(1)}%`);
    console.log(`   Needs Review: ${data.needsReview ? "Yes" : "No"}`);
    console.log();
    
    console.log(" Description:");
    console.log(`   ${data.description}`);
    console.log();
    
    console.log("  Tags:");
    console.log(`   ${data.tags.join(", ")}`);
    console.log();
    
    if (data.wardName) {
      console.log("- Location:");
      console.log(`   Ward: ${data.wardNo} - ${data.wardName}`);
      console.log(`   Area: ${data.areaName}`);
      if (data.constituencyName) {
        console.log(`   Constituency: ${data.constituencyName}`);
      }
      if (data.mlaName) {
        console.log(`   MLA: ${data.mlaName} (${data.mlaParty})`);
      }
      console.log(`   Coordinates: ${data.latitude}, ${data.longitude}`);
      console.log(`   Source: ${data.locationSource}`);
      console.log();
    }
    
    if (data.detections.length > 0) {
      console.log("- Detections:");
      data.detections.slice(0, 3).forEach((d, i) => {
        console.log(`   ${i + 1}. ${d.label} (${(d.confidence * 100).toFixed(1)}%)`);
      });
      if (data.detections.length > 3) {
        console.log(`   ... and ${data.detections.length - 3} more`);
      }
      console.log();
    }
  }
  
  if (result.debug) {
    console.log("-  Timings:");
    console.log(`   Layer 1 (Filter): ${result.debug.timings.gate}ms`);
    console.log(`   Layer 2 (Detect): ${result.debug.timings.detect}ms`);
    console.log(`   Layer 3 (Analyze): ${result.debug.timings.analyze}ms`);
    console.log(`   Fusion: ${result.debug.timings.fusion}ms`);
    if (latitude && longitude) {
      console.log(`   Layer 4 (Location): ${result.debug.timings.location}ms`);
    }
    console.log(`   Total: ${result.debug.timings.total}ms`);
    console.log();
  }
  
  console.log("=" .repeat(80));
  
  if (result.success) {
    console.log("\n- Ready to create report in database");
    console.log("- Next: Call POST /api/ml/upload with this image");
  } else {
    console.log("\n- This image would be rejected by the pipeline");
  }
}

main().catch(console.error);
