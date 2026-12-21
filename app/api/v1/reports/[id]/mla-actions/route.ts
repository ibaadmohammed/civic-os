import { ok, fail } from "@/server/api/respond";

import { requireServerSession } from "@/server/auth/session";
import { submitMlaAction } from "@/server/services/reports";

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
    authorityBody?: string | null;
    mlaId?: string | null;
  };
  const { id } = await params;

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return fail("Invalid request body", 400);
  }

  const result = await submitMlaAction({ reportId: id, user, body });
  if (!result.ok) return fail(result.error, result.status);

  return ok(result.data, "MLA action completed");
}
