import { ok, fail } from "@/server/api/respond";
import type { ReportCategory } from "@prisma/client";
import { requireServerSession } from "@/server/auth/session";
import { createReport, listReports } from "@/server/services/reports";

const REPORT_CATEGORY_VALUES = [
  "POTHOLES",
  "GARBAGE",
  "WATER_LEAKAGE",
  "DRAINAGE_SEWAGE",
  "STREETLIGHT",
  "ROAD_DAMAGE",
  "ILLEGAL_DUMPING",
  "STRAY_ANIMALS",
  "TRAFFIC_SIGNAL",
  "ENCROACHMENT",
  "BUILDING",
  "FLOODING",
  "OTHER",
] as const;

type ReportCategoryValue = (typeof REPORT_CATEGORY_VALUES)[number];

export async function GET() {
  const reports = await listReports();
  return ok({ reports }, "Reports fetched");
}

export async function POST(req: Request) {
  const session = await requireServerSession();
  if (!session?.user?.id) {
    return fail("Unauthorized", 401);
  }

  const contentType = req.headers.get("content-type") ?? "";
  if (!contentType.includes("multipart/form-data")) {
    return fail("Expected multipart/form-data", 415);
  }

  const form = await req.formData();

  const title = String(form.get("title") ?? "").trim();
  const areaName = String(form.get("areaName") ?? "").trim();
  const description = String(form.get("description") ?? "").trim();
  const category = String(form.get("category") ?? "").trim();
  const latRaw = String(form.get("latitude") ?? "").trim();
  const lngRaw = String(form.get("longitude") ?? "").trim();

  const latitude = latRaw ? Number(latRaw) : null;
  const longitude = lngRaw ? Number(lngRaw) : null;

  if (!title || !areaName || !description || !category) {
    return fail("Missing required fields", 400);
  }
  if (!REPORT_CATEGORY_VALUES.includes(category as ReportCategoryValue)) {
    return fail("Invalid category", 400);
  }

  const { report, whatsapp } = await createReport({
    title,
    areaName,
    description,
    category: category as ReportCategory,
    latitude,
    longitude,
    createdById: session.user.id,
    createdByName: session.user.name,
  });

  return ok({ report, whatsapp }, "Report created", 201);
}
