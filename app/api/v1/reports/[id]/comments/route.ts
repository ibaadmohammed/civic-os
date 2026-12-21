import { ok, fail } from "@/server/api/respond";

import { requireServerSession } from "@/server/auth/session";
import {
  addReportComment,
  listReportComments,
} from "@/server/services/reports";

export async function GET(
  _: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const comments = await listReportComments(id);
  return ok({ comments }, "Comments fetched");
}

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
  };

  const { id } = await params;
  const body = await req.json();
  const content = (body.content ?? "").trim();

  if (!content) {
    return fail("Comment cannot be empty", 400);
  }

  const result = await addReportComment({ reportId: id, user, content });
  if (!result.ok) return fail(result.error, result.status);

  return ok(result.data, "Comment added", 201);
}
