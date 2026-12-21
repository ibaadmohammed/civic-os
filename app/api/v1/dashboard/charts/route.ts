import { ok } from "@/server/api/respond";
import { getDashboardCharts } from "@/server/services/dashboard";

export async function GET() {
  const charts = await getDashboardCharts();
  return ok(charts, "Charts loaded");
}
