import { ok, fail } from "@/server/api/respond";

import { requireServerSession } from "@/server/auth/session";
import { submitDepartmentAction } from "@/server/services/reports";

export async function POST(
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
    authorityBody?: string | null;
    mlaId?: string | null;
  };
  const { id } = await params;
  const body = await req.json().catch(() => null);

  const result = await submitDepartmentAction({ reportId: id, user, body });
  if (!result.ok) return fail(result.error, result.status);

  return ok(result.data, "Department action completed");
}
