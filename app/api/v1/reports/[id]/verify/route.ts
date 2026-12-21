import { ok, fail } from "@/server/api/respond";

import { requireServerSession } from "@/server/auth/session";
import { verifyReportFix } from "@/server/services/reports";

export async function POST(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await requireServerSession();

  if (!session?.user?.id) {
    return fail("Unauthorized", 401);
  }

  const user = session.user as {
    id: string;
    name?: string | null;
    role?: string;
  };
  if (user.role !== "CITIZEN") {
    return fail("Only citizens can verify their reported issues", 403);
  }

  const { id } = await params;

  let body: { verified?: unknown };
  try {
    body = await req.json();
  } catch {
    return fail("Invalid request body", 400);
  }

  const { verified } = body;
  if (typeof verified !== "boolean") {
    return fail("verified must be true or false", 400);
  }

  const result = await verifyReportFix({ reportId: id, user, verified });
  if (!result.ok) return fail(result.error, result.status);

  return ok(result.data, "Verification updated");
}
