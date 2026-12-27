import { ok, fail } from "@/server/api/respond";
import { requireServerSession } from "@/server/auth/session";
import { prisma } from "@/server/db/prisma";
import { getReport } from "@/server/services/reports";

type SessionUser = {
  id?: string;
  role?: string;
};

export async function GET(
  _: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;

  const session = await requireServerSession();
  const userId =
    (session?.user as SessionUser | undefined)?.id ?? null;

  const result = await getReport(id, userId);

  if (!result.ok) {
    return fail(result.error, result.status);
  }

  return ok(result.data, "Report fetched");
}

export async function DELETE(
  _: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;

    // Require an authenticated user.
    const session = await requireServerSession();
    const user = session?.user as SessionUser | undefined;

    if (!user?.id) {
      return fail("You must be logged in to delete a report.", 401);
    }

    // Only citizens may delete reports.
    if (user.role !== "CITIZEN") {
      return fail("Only citizens can delete reports.", 403);
    }

    const result = await prisma.$transaction(async (tx) => {
      const report = await tx.report.findUnique({
        where: { id },
        select: { id: true, createdById: true },
      });

      if (!report) {
        return { status: "NOT_FOUND" as const };
      }

      // Only the original reporting citizen may delete this report.
      if (report.createdById !== user.id) {
        return { status: "FORBIDDEN" as const };
      }

      // Preserve the analysis history while disconnecting it
      // from the report being deleted.
      await tx.pipelineRun.updateMany({
        where: { reportId: id },
        data: { reportId: null },
      });

      // Delete only if the report still belongs to this citizen.
      const deletion = await tx.report.deleteMany({
        where: {
          id,
          createdById: user.id,
        },
      });

      if (deletion.count === 0) {
        return { status: "NOT_FOUND" as const };
      }

      return { status: "DELETED" as const };
    });

    if (result.status === "NOT_FOUND") {
      return fail("Report not found.", 404);
    }

    if (result.status === "FORBIDDEN") {
      return fail(
        "You are not authorized to delete this report.",
        403
      );
    }

    return ok(
      { deleted: true, reportId: id },
      "Report deleted successfully"
    );
  } catch (error) {
    console.error("Delete report error:", error);

    return fail("Unable to delete the report. Please try again.", 500);
  }
}