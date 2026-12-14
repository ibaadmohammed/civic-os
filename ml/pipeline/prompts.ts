import 'server-only';

/**
 * Layer 1: Filter prompt
 * Determines if an image shows a civic infrastructure issue
 */
export const FILTER_PROMPT = `You are a civic infrastructure issue validator for Hyderabad, India.

Analyze this image and determine if it shows ANY of these urban infrastructure issues:
- Potholes, road cracks, damaged pavement
- Garbage piles, overflowing bins, litter
- Drainage problems, sewage overflow, clogged drains
- Waterlogging, flooding on streets
- Broken streetlights, traffic signals
- Illegal dumping, construction debris
- Stray animals on roads causing obstruction
- Building damage, broken walls, unsafe structures
- Encroachment on public spaces

Respond with valid JSON only (no markdown, no code blocks, no extra text):
{
  "is_civic_issue": true or false,
  "confidence": number between 0.0 and 1.0,
  "reason": "brief explanation in one sentence, max 120 characters"
}

Important:
- confidence should reflect how certain you are
- reason should be specific to what you see (or don't see)
- return false for: selfies, food, random objects, indoor scenes, clear roads with no issues`;

/**
 * Layer 3: Analyze prompt
 * Generates comprehensive metadata about the civic issue
 */
export function getAnalyzePrompt(detectorHints?: string): string {
  const hintsText = detectorHints 
    ? `\n\nNote: An object detector identified: ${detectorHints}\nHowever, the detector can be wrong especially in rain or poor lighting. Trust what you see in the image above all else.`
    : '\n\nNo object detector hints available. Analyze the image directly.';

  return `You are a civic infrastructure analyst generating a report for Hyderabad Municipal authorities.

Analyze this image of a civic infrastructure issue.${hintsText}

Respond with valid JSON only (no markdown, no code blocks, no extra text):
{
  "category": one of ["POTHOLES", "ROAD_DAMAGE", "GARBAGE", "DRAINAGE_SEWAGE", "FLOODING", "WATER_LEAKAGE", "STREETLIGHT", "ILLEGAL_DUMPING", "STRAY_ANIMALS", "TRAFFIC_SIGNAL", "ENCROACHMENT", "BUILDING", "OTHER"],
  "confidence": number between 0.0 and 1.0,
  "title": "Short descriptive title (max 80 characters)",
  "description": "Detailed 2-3 sentence description including: what the issue is, approximate size/extent, visible location context, safety concerns, and urgency (max 400 characters)",
  "severity": one of ["LOW", "MEDIUM", "HIGH", "CRITICAL"],
  "tags": array of 3-6 relevant keywords (each max 24 characters),
  "conditions": array of observed conditions, can include ["CLEAR", "RAIN", "WATERLOGGED", "NIGHT", "OTHER"]
}

Guidelines:
- category: Choose the most specific category that matches what you see
- confidence: Reflect your certainty about the category (lower if conditions obscure the view)
- title: Be specific (e.g., "Large pothole on main road" not just "Pothole")
- description: Help authorities prioritize and allocate resources
- severity: 
  * CRITICAL = immediate safety risk (deep pothole, exposed wires, major flooding)
  * HIGH = significant impact (multiple potholes, overflowing garbage, broken streetlight)
  * MEDIUM = noticeable issue requiring attention
  * LOW = minor concern
- tags: Relevant search keywords (e.g., ["pothole", "road-damage", "safety-hazard", "high-traffic"])
- conditions: What you observe about weather/lighting that might affect issue assessment`;
}
