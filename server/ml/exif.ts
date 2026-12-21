import exifr from "exifr";

export interface ExifGpsData {
  latitude: number;
  longitude: number;
  accuracy?: number;
  altitude?: number;
  timestamp?: Date;
}

export async function extractGpsFromExif(
  imageBuffer: Buffer
): Promise<ExifGpsData | null> {
  try {
    const exif = await exifr.parse(imageBuffer, {
      gps: true,
      pick: ["latitude", "longitude", "GPSAltitude", "GPSDateStamp", "GPSTimeStamp"],
    });
    
    if (!exif || typeof exif.latitude !== "number" || typeof exif.longitude !== "number") {
      return null;
    }
    
    return {
      latitude: exif.latitude,
      longitude: exif.longitude,
      altitude: exif.GPSAltitude,
      timestamp: exif.GPSDateStamp && exif.GPSTimeStamp 
        ? new Date(`${exif.GPSDateStamp} ${exif.GPSTimeStamp}`)
        : undefined,
    };
  } catch (error) {
    return null;
  }
}
