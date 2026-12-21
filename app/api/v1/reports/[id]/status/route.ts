import { ok, fail } from "@/server/api/respond";

import { requireServerSession } from "@/server/auth/session";
import { updateReportStatus } from "@/server/services/reports";

export async function PATCH(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await requireServerSession();
  if (!session?.user) {
    return fail("Unauthorized", 401);
  }

  const user = session.user as {
    id: string;
    name?: string | null;
    role?: string;
  };
  if (user.role !== "AUTHORITY") {
    return fail("Only authorities can update issue status", 403);
  }

  const { id } = await params;
  const body = await req.json();
  const {
    status: newStatus,
    note,
    fixPhotoUrl,
    rejectionReason,
    workPhotoUrls,
  } = body;

  if (!newStatus) {
    return fail("Status is required", 400);
  }

  const result = await updateReportStatus({
    reportId: id,
    user,
    status: newStatus,
    note,
    fixPhotoUrl,
    rejectionReason,
    workPhotoUrls,
  });
  if (!result.ok) return fail(result.error, result.status);

  return ok(result.data, "Status updated");
}
