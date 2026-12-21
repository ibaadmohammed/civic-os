import { ok, fail } from "@/server/api/respond";

import { requireServerSession } from "@/server/auth/session";
import { toggleReportUpvote } from "@/server/services/reports";

export async function POST(
  _: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await requireServerSession();
  if (!session?.user) {
    return fail("Unauthorized", 401);
  }

  const user = session.user as { id: string };
  const { id } = await params;

  const result = await toggleReportUpvote({ reportId: id, userId: user.id });
  if (!result.ok) return fail(result.error, result.status);

  return ok(result.data, result.data.upvoted ? "Upvoted" : "Upvote removed");
}
