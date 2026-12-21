import { prisma } from "@/server/db/prisma";
import type { Prisma } from "@prisma/client";

export async function createMlReport(input: {
  data: Prisma.ReportUncheckedCreateInput;
  actorId: string;
  actorName: string;
  pipelineCategory: string;
  resolvedMlaName: string | null;
}) {
  const report = await prisma.report.create({
    data: input.data,
    include: {
      createdBy: { select: { id: true, name: true, role: true } },
      images: true,
    },
  });

  await prisma.issueTimeline.create({
    data: {
      issueId: report.id,
      actorId: input.actorId,
      actorName: input.actorName,
      actorRole: "CITIZEN",
      action: "REPORTED",
      note: `Reported via ML pipeline: ${input.pipelineCategory}`,
    },
  });

  if (input.resolvedMlaName) {
    await prisma.issueTimeline.create({
      data: {
        issueId: report.id,
        actorId: null,
        actorName: "CivicOS",
        actorRole: "SYSTEM",
        action: "MLA_INFORMED",
        note: `MLA ${input.resolvedMlaName} informed${
          report.constituencyName ? ` for ${report.constituencyName}` : ""
        }.`,
      },
    });
  }

  return report;
}
