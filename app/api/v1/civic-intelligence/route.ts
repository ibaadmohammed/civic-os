import { ok, fail } from "@/server/api/respond";
import { getCivicIntelligence } from "@/server/services/civicIntelligence";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const data = await getCivicIntelligence();
    return ok(data, "Civic intelligence generated");
  } catch (error) {
    console.error("[CIVIC_INTELLIGENCE_GET]", error);
    return fail("Unable to generate civic hotspot intelligence.", 500);
  }
}
