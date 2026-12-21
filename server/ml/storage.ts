/**
 * Phase 5: Image Storage (Vercel Blob)
 * 
 * Uploads processed images to Vercel Blob Storage
 */

import { put } from "@vercel/blob";

// ----- TYPES -----

export interface UploadResult {
  url: string;
  pathname: string;
  contentType: string;
}

// ----- UPLOAD -----

/**
 * Upload image to Vercel Blob Storage
 * 
 * @param buffer Image buffer
 * @param mimeType MIME type (e.g., "image/jpeg", "image/png")
 * @param userId User ID (for path organization)
 * @returns Upload result with URL
 */
export async function uploadImage(
  buffer: Buffer,
  mimeType: string,
  userId: string
): Promise<UploadResult> {
  if (!process.env.BLOB_READ_WRITE_TOKEN) {
    throw new Error("BLOB_READ_WRITE_TOKEN not configured");
  }
  
  // Generate unique filename
  const timestamp = Date.now();
  const extension = mimeType === "image/png" ? "png" : "jpg";
  const filename = `reports/${userId}/${timestamp}.${extension}`;
  
  // Upload to Vercel Blob
  const blob = await put(filename, buffer, {
    access: "public",
    contentType: mimeType,
  });
  
  return {
    url: blob.url,
    pathname: blob.pathname,
    contentType: blob.contentType,
  };
}

/**
 * Upload multiple images (main + body images)
 */
export async function uploadImages(
  images: Array<{ buffer: Buffer; mimeType: string; isMain: boolean }>,
  userId: string
): Promise<Array<UploadResult & { isMain: boolean }>> {
  const uploads = await Promise.all(
    images.map(async (img) => {
      const result = await uploadImage(img.buffer, img.mimeType, userId);
      return { ...result, isMain: img.isMain };
    })
  );
  
  return uploads;
}
