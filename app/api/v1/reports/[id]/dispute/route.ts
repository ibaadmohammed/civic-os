import { ok, fail } from "@/server/api/respond";

import { requireServerSession } from "@/server/auth/session";
import { disputeReport } from "@/server/services/reports";

export async function POST(
  _: Request,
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
  const { id } = await params;

  const result = await disputeReport({ reportId: id, user });
  if (!result.ok) return fail(result.error, result.status);

  return ok(result.data, "Dispute submitted");
}
