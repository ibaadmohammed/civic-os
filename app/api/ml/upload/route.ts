/**
 * ML Pipeline Upload API
 * 
 * POST /api/ml/upload
 * 
 * Accepts:
 * - image (required) - Main image file
 * - latitude (optional) - GPS latitude
 * - longitude (optional) - GPS longitude
 * - locationSource (optional) - "GPS" | "EXIF" | "MANUAL"
 * - accuracyMeters (optional) - GPS accuracy
 * 
 * Returns (streaming NDJSON):
 * - Multiple progress events as NDJSON lines
 * - Final line contains success result or error
 */

import { NextRequest } from "next/server";
import { requireServerSession } from "@/lib/authServer";
import { prisma } from "@/lib/prisma";
import { checkRateLimit, recordPipelineRun } from "@/ml/pipeline/run";
import { runPipelineStreaming } from "@/ml/pipeline/run-streaming";
import { uploadImage } from "@/ml/pipeline/storage";
import { extractGpsFromExif } from "@/ml/pipeline/exif";
import { notifyOnReportCreatedAsync } from "@/lib/notifications/notifyOnReportCreated";

export const maxDuration = 60; // Allow up to 60 seconds for ML processing

export async function POST(req: NextRequest) {
  try {
    // ----- Authentication -----
    const session = await requireServerSession();
    if (!session?.user?.id) {
      return new Response(
        JSON.stringify({ error: "Unauthorized" }) + '\n',
        { 
          status: 401,
          headers: { 'Content-Type': 'application/x-ndjson' },
        }
      );
    }
    
    const userId = session.user.id;
    
    // ----- Rate Limiting -----
    const rateLimit = await checkRateLimit(userId);
    if (!rateLimit.allowed) {
      return new Response(
        JSON.stringify({ 
          error: "Rate limit exceeded",
          message: "You can only upload 10 images per hour. Please try again later.",
          resetAt: rateLimit.resetAt.toISOString(),
        }) + '\n',
        { 
          status: 429,
          headers: {
            'Content-Type': 'application/x-ndjson',
            "X-RateLimit-Limit": "10",
            "X-RateLimit-Remaining": "0",
            "X-RateLimit-Reset": rateLimit.resetAt.toISOString(),
          },
        }
      );
    }
    
    // ----- Parse Form Data -----
    const formData = await req.formData();
    
    const imageFile = formData.get("image") as File | null;
    if (!imageFile) {
      return new Response(
        JSON.stringify({ error: "No image file provided" }) + '\n',
        { 
          status: 400,
          headers: { 'Content-Type': 'application/x-ndjson' },
        }
      );
    }
    
    // Validate file type
    const allowedTypes = ["image/jpeg", "image/jpg", "image/png", "image/webp"];
    if (!allowedTypes.includes(imageFile.type)) {
      return new Response(
        JSON.stringify({ error: "Invalid file type. Only JPEG, PNG, and WebP images are allowed." }) + '\n',
        { 
          status: 400,
          headers: { 'Content-Type': 'application/x-ndjson' },
        }
      );
    }
    
    // Validate file size (max 10MB)
    const maxSize = 10 * 1024 * 1024; // 10MB
    if (imageFile.size > maxSize) {
      return new Response(
        JSON.stringify({ error: "File too large. Maximum size is 10MB." }) + '\n',
        { 
          status: 400,
          headers: { 'Content-Type': 'application/x-ndjson' },
        }
      );
    }
    
    // Convert to buffer
    const arrayBuffer = await imageFile.arrayBuffer();
    const imageBuffer = Buffer.from(arrayBuffer);
    
    // Parse location data (from form or EXIF)
    let latitude = formData.get("latitude") ? Number(formData.get("latitude")) : undefined;
    let longitude = formData.get("longitude") ? Number(formData.get("longitude")) : undefined;
    let locationSource = (formData.get("locationSource") as "GPS" | "EXIF" | "MANUAL") || undefined;
    const accuracyMeters = formData.get("accuracyMeters") ? Number(formData.get("accuracyMeters")) : undefined;
    
    // If no GPS provided, try to extract from EXIF
    if (latitude === undefined || longitude === undefined) {
      const exifGps = await extractGpsFromExif(imageBuffer);
      if (exifGps) {
        latitude = exifGps.latitude;
        longitude = exifGps.longitude;
        locationSource = "EXIF";
      }
    }
    
    // ----- Stream Pipeline Events -----
    const encoder = new TextEncoder();
    const stream = new ReadableStream({
      async start(controller) {
        try {
          let reportData: any = null;
          let locationData: any = null;
          let mlaData: any = null;
          
          // Run streaming pipeline
          for await (const event of runPipelineStreaming({
            imageBuffer,
            mimeType: imageFile.type,
            userId,
            latitude,
            longitude,
            locationSource,
            accuracyMeters,
          })) {
            // Send event as NDJSON line
            controller.enqueue(encoder.encode(JSON.stringify(event) + '\n'));
            
            // Store data for database
            if (event.data?.reportData) {
              reportData = event.data.reportData;
            }
            if (event.data?.location) {
              locationData = event.data.location;
            }
            if (event.data?.mla) {
              mlaData = event.data.mla;
            }
            
            // If failed, stop here
            if (event.status === 'failed' && event.step !== 'detector') {
              await recordPipelineRun(userId, false);
              controller.close();
              return;
            }
          }
          
          // If we don't have report data, pipeline failed
          if (!reportData) {
            await recordPipelineRun(userId, false);
            controller.enqueue(encoder.encode(JSON.stringify({
              step: 'error',
              status: 'failed',
              message: 'Pipeline failed',
              detail: 'No report data generated',
            }) + '\n'));
            controller.close();
            return;
          }
          
          // ----- Upload Image -----
          controller.enqueue(encoder.encode(JSON.stringify({
            step: 'upload',
            status: 'running',
            message: 'Saving photo...',
          }) + '\n'));
          
          let imageUrl: string | undefined;
          const uploadStart = Date.now();
          
          if (process.env.BLOB_READ_WRITE_TOKEN) {
            try {
              const uploadResult = await uploadImage(imageBuffer, imageFile.type, userId);
              imageUrl = uploadResult.url;
              
              controller.enqueue(encoder.encode(JSON.stringify({
                step: 'upload',
                status: 'done',
                message: 'Photo saved',
                ms: Date.now() - uploadStart,
              }) + '\n'));
            } catch (uploadError) {
              console.error("Failed to upload image:", uploadError);
              controller.enqueue(encoder.encode(JSON.stringify({
                step: 'upload',
                status: 'done',
                message: 'Photo upload skipped',
                detail: 'Continuing without image storage',
              }) + '\n'));
            }
          } else {
            controller.enqueue(encoder.encode(JSON.stringify({
              step: 'upload',
              status: 'done',
              message: 'Photo upload unavailable',
              detail: 'Storage not configured',
            }) + '\n'));
          }
          
          // ----- Create Report -----
          controller.enqueue(encoder.encode(JSON.stringify({
            step: 'database',
            status: 'running',
            message: 'Publishing report...',
          }) + '\n'));
          
          const dbStart = Date.now();
          const report = await prisma.report.create({
            data: {
              title: reportData.title,
              description: reportData.description,
              category: reportData.category as any,
              severity: reportData.severity as any,
              tags: reportData.tags,
              
              areaName: locationData?.ward?.wardName || "Unknown",
              constituencyName: locationData?.constituency?.acName,
              mlaName: mlaData?.name,
              latitude,
              longitude,
              locationSource: locationSource as any,
              locationAccuracyM: accuracyMeters,
              
              aiConfidence: reportData.aiConfidence,
              categorySource: reportData.categorySource as any,
              needsReview: reportData.needsReview,
              
              createdById: userId,
              reportSource: "WEB",
              
              images: imageUrl ? {
                create: [{
                  url: imageUrl,
                  isMain: true,
                }]
              } : undefined,
            },
            include: {
              createdBy: {
                select: {
                  id: true,
                  name: true,
                  role: true,
                },
              },
              images: true,
            },
          });
          
          // Create timeline entry
          await prisma.issueTimeline.create({
            data: {
              issueId: report.id,
              actorId: userId,
              actorName: session.user.name || "Citizen",
              actorRole: "CITIZEN",
              action: "REPORTED",
              note: `Reported via ML pipeline: ${reportData.category}`,
            },
          });
          
          await recordPipelineRun(userId, true, report.id);
          
          controller.enqueue(encoder.encode(JSON.stringify({
            step: 'database',
            status: 'done',
            message: 'Report published',
            detail: `Created report #${report.id}`,
            ms: Date.now() - dbStart,
          }) + '\n'));
          
          // Send notifications (async)
          notifyOnReportCreatedAsync(report).catch((err) => {
            console.error("Failed to send notification:", err);
          });
          
          // ----- Final Success Event -----
          controller.enqueue(encoder.encode(JSON.stringify({
            step: 'success',
            status: 'done',
            message: 'Report created successfully!',
            data: {
              success: true,
              reportId: report.id,
              report: {
                id: report.id,
                title: report.title,
                description: report.description,
                category: report.category,
                severity: report.severity,
                areaName: report.areaName,
                constituencyName: report.constituencyName,
                mlaName: report.mlaName,
                wardName: locationData?.ward?.wardName,
                wardNo: locationData?.ward?.wardNo,
                aiConfidence: report.aiConfidence,
                needsReview: report.needsReview,
                imageUrl: imageUrl,
                tags: reportData.tags,
                createdAt: report.createdAt,
              },
            },
          }) + '\n'));
          
          controller.close();
          
        } catch (error) {
          console.error("Stream error:", error);
          controller.enqueue(encoder.encode(JSON.stringify({
            step: 'error',
            status: 'failed',
            message: 'Server error',
            detail: error instanceof Error ? error.message : 'Unknown error',
          }) + '\n'));
          controller.close();
        }
      },
    });
    
    return new Response(stream, {
      headers: {
        'Content-Type': 'application/x-ndjson',
        'Transfer-Encoding': 'chunked',
        'X-RateLimit-Remaining': String(rateLimit.remaining - 1),
        'X-RateLimit-Reset': rateLimit.resetAt.toISOString(),
      },
    });
    
  } catch (error) {
    console.error("ML Upload Error:", error);
    return new Response(
      JSON.stringify({
        step: 'error',
        status: 'failed',
        message: 'Server error',
        detail: error instanceof Error ? error.message : "Internal server error",
      }) + '\n',
      { 
        status: 500,
        headers: { 'Content-Type': 'application/x-ndjson' },
      }
    );
  }
}
