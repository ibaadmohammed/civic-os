import { ok, fail } from "@/server/api/respond";

import { requireServerSession } from "@/server/auth/session";
import { getReport } from "@/server/services/reports";

export async function GET(_: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;

  const session = await requireServerSession();
  const userId = (session?.user as { id?: string } | undefined)?.id ?? null;

  const result = await getReport(id, userId);
  if (!result.ok) return fail(result.error, result.status);

  return ok(result.data, "Report fetched");
}
