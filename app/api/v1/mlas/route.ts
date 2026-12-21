import { ok, fail } from "@/server/api/respond";
import { listMlas } from "@/server/services/mlas";

export async function GET() {
  try {
    const mlas = await listMlas();
    return ok(mlas, "MLAs fetched");
  } catch {
    return fail("Failed to fetch MLAs", 500);
  }
}