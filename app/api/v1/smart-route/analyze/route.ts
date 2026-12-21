import { ok, fail } from "@/server/api/respond";
import { analyzeRouteComplaints } from "@/server/services/smartRoute";

export async function POST(req: Request) {
  try {
    const { routePoints } = await req.json();
    if (!routePoints?.length) {
      return fail("Route points required", 400);
    }

    const flaggedComplaints = await analyzeRouteComplaints(routePoints);
    return ok({ flaggedComplaints }, "Route analyzed");
  } catch {
    return fail("Analysis failed", 500);
  }
}
