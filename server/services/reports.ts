import { prisma } from "@/server/db/prisma";
import {
  getAllowedActions,
  MLA_ACTIONS,
  type MlaAction,
} from "@/lib/reports/permissions";
import { awardConfirmedReportReward } from "@/server/stats/rewards";
import { findMlaRecordByConstituency } from "@/server/stats/mlaStats";
import { lookupMlaByArea } from "@/server/routing/areaToMla";
import { escalateReport } from "@/server/rules/escalation";
import { notifyOnReportCreatedAsync } from "@/server/notifications/notifyOnReportCreated";
import { reopenDueAt, postAcknowledgmentDueAt } from "@/server/rules/slaConfig";
import type {
  Prisma,
  ReportCategory,
  ReportStatus,
  TimelineAction,
} from "@prisma/client";

export type ServiceResult<T> =
  | { ok: true; data: T }
  | { ok: false; error: string; status: number };

const svcOk = <T>(data: T): ServiceResult<T> => ({ ok: true, data });
const svcFail = (error: string, status: number): ServiceResult<never> => ({
  ok: false,
  error,
  status,
});

type SessionUser = {
  id: string;
  name?: string | null;
  role?: string | null;
};

const DEPARTMENT_ACTIONS = [
  "NOTE",
  "START_WORK",
  "UPLOAD_FIX_PHOTO",
  "MARK_FIXED",
  "REJECT",
] as const;

type DepartmentAction = (typeof DEPARTMENT_ACTIONS)[number];

const ACTION_TIMELINE: Record<MlaAction, TimelineAction> = {
  ACKNOWLEDGE: "MLA_ACKNOWLEDGED",
  FORWARD: "MLA_FORWARDED",
  FOLLOW_UP: "MLA_FOLLOWED_UP",
};

const ACTION_LABEL: Record<MlaAction, string> = {
  ACKNOWLEDGE: "acknowledged",
  FORWARD: "forwarded the report to the department",
  FOLLOW_UP: "followed up on the report",
};

function isImageDataUrl(value: unknown): value is string {
  return typeof value === "string" && value.startsWith("data:image/");
}

export async function listReports() {
  return prisma.report.findMany({
    orderBy: { createdAt: "desc" },
    include: {
      createdBy: { select: { id: true, name: true, role: true } },
      images: { where: { isMain: true }, take: 1 },
    },
  });
}

export async function getReport(
  id: string,
  userId: string | null,
): Promise<ServiceResult<{ report: unknown; userUpvoted: boolean }>> {
  const report = await prisma.report.findUnique({
    where: { id },
    include: {
      createdBy: { select: { id: true, name: true, role: true, photoUrl: true } },
      assignedMla: {
        select: {
          id: true,
          name: true,
          photoUrl: true,
          constituency: true,
          party: true,
        },
      },
      assignedAuthority: {
        select: { id: true, name: true, authorityBody: true, photoUrl: true },
      },
      images: true,
      timeline: { orderBy: { createdAt: "asc" } },
      comments: {
        orderBy: { createdAt: "asc" },
        include: {
          user: { select: { id: true, name: true, role: true, photoUrl: true } },
        },
      },
    },
  });

  if (!report) return svcFail("Not found", 404);

  let userUpvoted = false;
  if (userId) {
    const upvote = await prisma.upvote.findUnique({
      where: { issueId_userId: { issueId: id, userId } },
    });
    userUpvoted = !!upvote;
  }

  return svcOk({ report, userUpvoted });
}

export async function createReport(input: {
  title: string;
  areaName: string;
  description: string;
  category: ReportCategory;
  latitude: number | null;
  longitude: number | null;
  createdById: string;
  createdByName?: string | null;
}) {
  const mla = lookupMlaByArea(input.areaName);
  const dbMla = await findMlaRecordByConstituency(mla?.constituency);

  const report = await prisma.report.create({
    data: {
      title: input.title,
      areaName: input.areaName,
      description: input.description,
      category: input.category,
      latitude: input.latitude,
      longitude: input.longitude,
      assignedMlaId: dbMla?.id ?? null,
      mlaName: dbMla?.name ?? mla?.mla_name ?? null,
      constituencyName: dbMla?.constituency ?? mla?.constituency ?? null,
      createdById: input.createdById,
      reportSource: "WEB",
      images: { create: [] },
    },
    include: {
      createdBy: { select: { id: true, name: true, role: true } },
      images: true,
    },
  });

  await prisma.issueTimeline.create({
    data: {
      issueId: report.id,
      actorId: input.createdById,
      actorName: input.createdByName || "Citizen",
      actorRole: "CITIZEN",
      action: "REPORTED",
      note: `Issue reported by ${input.createdByName || "Citizen"}.`,
    },
  });

  if (mla) {
    await prisma.issueTimeline.create({
      data: {
        issueId: report.id,
        actorId: null,
        actorName: "System",
        actorRole: "SYSTEM",
        action: "ASSIGNED",
        note: `Automatically assigned to MLA ${mla.mla_name} (${mla.constituency}) based on area: ${input.areaName}.`,
      },
    });
  }

  const mainImage = report.images.find((img) => img.isMain);
  const whatsapp = await notifyOnReportCreatedAsync({
    id: report.id,
    title: report.title,
    areaName: report.areaName,
    category: report.category,
    imageUrl: mainImage?.url,
  });

  return { report, whatsapp };
}

export async function listReportComments(reportId: string) {
  return prisma.comment.findMany({
    where: { issueId: reportId },
    orderBy: { createdAt: "asc" },
    include: {
      user: { select: { id: true, name: true, role: true } },
    },
  });
}

export async function addReportComment(input: {
  reportId: string;
  user: SessionUser;
  content: string;
}): Promise<ServiceResult<{ comment: unknown }>> {
  const { reportId, user, content } = input;

  const dbUser = await prisma.user.findUnique({
    where: { id: user.id },
    select: { id: true },
  });
  const validUserId = dbUser ? user.id : null;

  const issue = await prisma.report.findUnique({ where: { id: reportId } });
  if (!issue) return svcFail("Issue not found", 404);

  const isOfficial = user.role === "AUTHORITY";

  const [comment] = await prisma.$transaction([
    prisma.comment.create({
      data: {
        issueId: reportId,
        userId: validUserId as string,
        content,
        isOfficial,
      },
      include: {
        user: { select: { id: true, name: true, role: true } },
      },
    }),
    prisma.issueTimeline.create({
      data: {
        issueId: reportId,
        actorId: validUserId,
        actorName: user.name || (isOfficial ? "Authority" : "Citizen"),
        actorRole: isOfficial ? "AUTHORITY" : "CITIZEN",
        action: "COMMENT_ADDED",
        note: `Comment: "${content.slice(0, 120)}${content.length > 120 ? "..." : ""}"`,
      },
    }),
  ]);

  return svcOk({ comment });
}

export async function toggleReportUpvote(input: {
  reportId: string;
  userId: string;
}): Promise<ServiceResult<{ upvoted: boolean; upvoteCount: number }>> {
  const { reportId, userId } = input;

  const issue = await prisma.report.findUnique({ where: { id: reportId } });
  if (!issue) return svcFail("Issue not found", 404);

  const existing = await prisma.upvote.findUnique({
    where: { issueId_userId: { issueId: reportId, userId } },
  });

  if (existing) {
    await prisma.$transaction([
      prisma.upvote.delete({ where: { id: existing.id } }),
      prisma.report.update({
        where: { id: reportId },
        data: { upvoteCount: { decrement: 1 } },
      }),
    ]);
    return svcOk({
      upvoted: false,
      upvoteCount: issue.upvoteCount - 1,
    });
  }

  await prisma.$transaction([
    prisma.upvote.create({ data: { issueId: reportId, userId } }),
    prisma.report.update({
      where: { id: reportId },
      data: { upvoteCount: { increment: 1 } },
    }),
  ]);

  return svcOk({ upvoted: true, upvoteCount: issue.upvoteCount + 1 });
}

export async function disputeReport(input: {
  reportId: string;
  user: SessionUser;
}): Promise<ServiceResult<{ report: unknown }>> {
  const { reportId, user } = input;

  const report = await prisma.report.findUnique({ where: { id: reportId } });
  if (!report) return svcFail("Report not found", 404);
  if (report.createdById !== user.id) {
    return svcFail("Only the reporting citizen can dispute a rejection", 403);
  }
  if (report.status !== "REJECTED") {
    return svcFail("Only rejected reports can be disputed", 400);
  }

  const escalated = await escalateReport(report, {
    actor: { id: user.id, name: user.name || "Citizen", role: "CITIZEN" },
    reason: "Citizen disputed the rejection; escalated immediately.",
  });
  if (!escalated) {
    return svcFail("This report has already been escalated", 409);
  }

  await prisma.issueTimeline.create({
    data: {
      issueId: reportId,
      actorId: user.id,
      actorName: user.name || "Citizen",
      actorRole: "CITIZEN",
      action: "REJECTION_DISPUTED",
      note: "Citizen disputed the rejection.",
    },
  });

  const updated = await prisma.report.findUniqueOrThrow({ where: { id: reportId } });
  return svcOk({ report: updated });
}

export async function updateReportStatus(input: {
  reportId: string;
  user: SessionUser;
  status: string;
  note?: string;
  fixPhotoUrl?: string;
  rejectionReason?: string;
  workPhotoUrls?: unknown;
}): Promise<ServiceResult<{ report: unknown }>> {
  const { reportId, user } = input;
  const newStatus = input.status;

  const dbUser = await prisma.user.findUnique({
    where: { id: user.id },
    select: { id: true, role: true, authorityBody: true, mlaId: true },
  });
  const validActorId = dbUser ? user.id : null;

  const issue = await prisma.report.findUnique({ where: { id: reportId } });
  if (!issue) return svcFail("Issue not found", 404);
  if (dbUser?.authorityBody === "MLA") {
    return svcFail("MLAs cannot change report status", 403);
  }

  const allowedActions = getAllowedActions(dbUser, issue);
  if (!allowedActions.canUpdateStatus) {
    return svcFail("You are not assigned to this report", 403);
  }
  if (!allowedActions.statusTransitions.includes(newStatus)) {
    return svcFail(
      `Cannot transition from ${issue.status} to ${newStatus}`,
      400,
    );
  }
  if (newStatus === "RESOLVED_PENDING_VERIFICATION" && !input.fixPhotoUrl) {
    return svcFail("Fix photo is required when marking as resolved", 400);
  }
  if (
    newStatus === "REJECTED" &&
    (!input.rejectionReason || !input.rejectionReason.trim())
  ) {
    return svcFail("Rejection reason is required", 400);
  }

  const photoUrls = Array.isArray(input.workPhotoUrls)
    ? input.workPhotoUrls
        .filter((u): u is string => isImageDataUrl(u))
        .slice(0, 4)
    : [];

  const updateData: Prisma.ReportUncheckedUpdateInput = {
    status: newStatus as ReportStatus,
    updatedAt: new Date(),
  };
  if (newStatus === "RESOLVED_PENDING_VERIFICATION") {
    updateData.fixPhotoUrl = input.fixPhotoUrl;
  }
  if (newStatus === "REJECTED") {
    updateData.rejectionReason = input.rejectionReason!.trim();
  }
  if (newStatus === "ASSIGNED" || issue.status === "REPORTED") {
    updateData.assignedAuthorityId = validActorId;
  }

  const note = input.note;
  const rejectionReason = input.rejectionReason;
  const [updatedIssue] = await prisma.$transaction([
    prisma.report.update({ where: { id: reportId }, data: updateData }),
    ...(photoUrls.length > 0
      ? [
          prisma.reportImage.createMany({
            data: photoUrls.map((url) => ({
              reportId,
              url,
              isMain: false,
            })),
          }),
        ]
      : []),
    prisma.issueTimeline.create({
      data: {
        issueId: reportId,
        actorId: validActorId,
        actorName: user.name || "Authority",
        actorRole: "AUTHORITY",
        action: newStatus === "REJECTED" ? "REJECTED" : "STATUS_CHANGED",
        note:
          newStatus === "REJECTED"
            ? `Issue rejected. Reason: ${rejectionReason!.trim()}`
            : newStatus === "RESOLVED_PENDING_VERIFICATION"
              ? `Marked as Resolved. Fix photo uploaded as proof of work. Awaiting citizen approval.${
                  note ? " Note: " + note : ""
                }`
              : `Status changed to ${newStatus.replace(/_/g, " ")}.${
                  note ? " Note: " + note : ""
                }${photoUrls.length > 0 ? ` ${photoUrls.length} work photo(s) attached.` : ""}`,
      },
    }),
  ]);

  return svcOk({ report: updatedIssue });
}

export async function verifyReportFix(input: {
  reportId: string;
  user: SessionUser;
  verified: boolean;
}): Promise<ServiceResult<{ report: unknown; reward: unknown }>> {
  const { reportId, user, verified } = input;

  const result = await prisma.$transaction(async (tx) => {
    const issue = await tx.report.findUnique({ where: { id: reportId } });
    if (!issue) return { error: "Issue not found", status: 404 as const };
    if (issue.createdById !== user.id) {
      return {
        error: "Only the citizen who reported this issue can verify the fix",
        status: 403 as const,
      };
    }
    if (issue.status !== "RESOLVED_PENDING_VERIFICATION") {
      return { error: "Issue is not pending verification", status: 400 as const };
    }

    const newStatus = verified ? "CONFIRMED_FIXED" : "REOPENED";
    const noteText = verified
      ? "Fix confirmed by citizen. Issue closed."
      : "Reopened by citizen - fix not confirmed. Issue returned to In Progress.";

    const updateResult = await tx.report.updateMany({
      where: {
        id: reportId,
        createdById: user.id,
        status: "RESOLVED_PENDING_VERIFICATION",
      },
      data: {
        status: newStatus,
        citizenVerified: verified,
        dueAt: verified ? undefined : reopenDueAt(new Date()),
        updatedAt: new Date(),
      },
    });
    if (updateResult.count !== 1) {
      return {
        error: "Issue verification has already been processed",
        status: 409 as const,
      };
    }

    const updatedIssue = await tx.report.findUniqueOrThrow({
      where: { id: reportId },
    });
    await tx.issueTimeline.create({
      data: {
        issueId: reportId,
        actorId: user.id,
        actorName: user.name || "Citizen",
        actorRole: "CITIZEN",
        action: verified ? "CITIZEN_VERIFIED" : "CITIZEN_REOPENED",
        note: noteText,
      },
    });

    const reward = verified ? await awardConfirmedReportReward(tx, reportId) : null;
    return { report: updatedIssue, reward };
  });

  if ("error" in result) {
    return svcFail(result.error ?? "Verification failed", result.status ?? 500);
  }
  return svcOk({ report: result.report, reward: result.reward });
}

export async function submitDepartmentAction(input: {
  reportId: string;
  user: SessionUser & {
    authorityBody?: string | null;
    mlaId?: string | null;
  };
  body: unknown;
}): Promise<ServiceResult<{ report: unknown }>> {
  const { reportId, user } = input;
  const body =
    input.body && typeof input.body === "object"
      ? (input.body as Record<string, unknown>)
      : null;
  const action = body?.action as DepartmentAction | undefined;

  if (!action || !DEPARTMENT_ACTIONS.includes(action)) {
    return svcFail("Invalid department action", 400);
  }

  const note = typeof body?.note === "string" ? body.note.trim() : "";
  const photoUrl = isImageDataUrl(body?.photoUrl) ? body.photoUrl : null;
  const rejectionReason =
    typeof body?.rejectionReason === "string" ? body.rejectionReason.trim() : "";

  const dbUser = await prisma.user.findUnique({
    where: { id: user.id },
    select: { id: true, role: true, authorityBody: true, mlaId: true },
  });
  if (!dbUser || dbUser.role !== "AUTHORITY" || dbUser.authorityBody === "MLA") {
    return svcFail("Only assigned departments can perform this action", 403);
  }

  const report = await prisma.report.findUnique({ where: { id: reportId } });
  if (!report) return svcFail("Report not found", 404);

  const allowed = getAllowedActions(dbUser, report);
  if (!allowed.isDepartmentAssigned) {
    return svcFail("This report is not assigned to your department", 403);
  }
  if (["CONFIRMED_FIXED", "REJECTED"].includes(report.status)) {
    return svcFail("This report is already closed", 400);
  }

  const now = new Date();
  let status = report.status;
  let timelineAction:
    | "DEPARTMENT_NOTE"
    | "STATUS_CHANGED"
    | "FIX_PHOTO_UPLOADED"
    | "REJECTED";
  let timelineNote = note;
  const updateData: Record<string, unknown> = { updatedAt: now };

  if (action === "NOTE") {
    if (!note) return svcFail("A note is required", 400);
    timelineAction = "DEPARTMENT_NOTE";
    timelineNote = note;
  } else if (action === "START_WORK") {
    if (!["ASSIGNED", "REOPENED"].includes(report.status)) {
      return svcFail("The department cannot start work in the current state", 400);
    }
    status = "IN_PROGRESS";
    updateData.status = status;
    timelineAction = "STATUS_CHANGED";
    timelineNote = note || "Department started work on the report.";
  } else if (action === "UPLOAD_FIX_PHOTO") {
    if (!photoUrl) return svcFail("A fix photo is required", 400);
    timelineAction = "FIX_PHOTO_UPLOADED";
    timelineNote = note || "Fix photo uploaded as proof of work.";
  } else if (action === "MARK_FIXED") {
    if (!["ASSIGNED", "IN_PROGRESS", "REOPENED"].includes(report.status)) {
      return svcFail("The report cannot be marked fixed in the current state", 400);
    }
    if (!photoUrl) return svcFail("A fix photo is required", 400);
    status = "RESOLVED_PENDING_VERIFICATION";
    updateData.status = status;
    updateData.fixPhotoUrl = photoUrl;
    timelineAction = "FIX_PHOTO_UPLOADED";
    timelineNote = note || "Issue marked fixed. Awaiting citizen verification.";
  } else {
    if (!["ASSIGNED", "IN_PROGRESS", "REOPENED"].includes(report.status)) {
      return svcFail("The report cannot be rejected in the current state", 400);
    }
    if (!rejectionReason) return svcFail("A rejection reason is required", 400);
    status = "REJECTED";
    updateData.status = status;
    updateData.rejectionReason = rejectionReason;
    timelineAction = "REJECTED";
    timelineNote = note || `Issue rejected. Reason: ${rejectionReason}`;
  }

  const photoUrls =
    action === "UPLOAD_FIX_PHOTO" || action === "MARK_FIXED"
      ? [photoUrl!]
      : Array.isArray(body?.workPhotoUrls)
        ? body.workPhotoUrls.filter(isImageDataUrl).slice(0, 4)
        : [];

  const updated = await prisma.$transaction(async (tx) => {
    const reportUpdate = await tx.report.update({
      where: { id: reportId },
      data: updateData,
    });
    if (photoUrls.length > 0) {
      await tx.reportImage.createMany({
        data: photoUrls.map((url) => ({ reportId, url, isMain: false })),
      });
    }
    await tx.issueTimeline.create({
      data: {
        issueId: reportId,
        actorId: dbUser.id,
        actorName: user.name || "Department",
        actorRole: "AUTHORITY",
        action: timelineAction,
        note: timelineNote,
      },
    });
    return reportUpdate;
  });

  return svcOk({ report: { ...updated, status } });
}

export async function submitMlaAction(input: {
  reportId: string;
  user: SessionUser & {
    authorityBody?: string | null;
    mlaId?: string | null;
  };
  body: unknown;
}): Promise<ServiceResult<{ report: unknown; firstAcknowledgment: boolean }>> {
  const { reportId, user } = input;
  const body =
    input.body && typeof input.body === "object"
      ? (input.body as Record<string, unknown>)
      : null;

  const action = body?.action as MlaAction;
  if (!action || !MLA_ACTIONS.includes(action)) {
    return svcFail("Invalid action", 400);
  }

  const note = typeof body?.note === "string" ? body.note.trim() : "";
  const evidenceUrl =
    typeof body?.evidenceUrl === "string" ? body.evidenceUrl.trim() : "";
  const photoUrls = Array.isArray(body?.photoUrls)
    ? body.photoUrls.filter(isImageDataUrl).slice(0, 4)
    : [];

  const dbUser = await prisma.user.findUnique({
    where: { id: user.id },
    select: { id: true, role: true, authorityBody: true, mlaId: true },
  });
  if (!dbUser || dbUser.role !== "AUTHORITY" || dbUser.authorityBody !== "MLA") {
    return svcFail("Only MLA authorities can perform this action", 403);
  }

  const report = await prisma.report.findUnique({ where: { id: reportId } });
  if (!report) return svcFail("Report not found", 404);

  const allowed = getAllowedActions(dbUser, report);
  if (!allowed.canMlaAction) {
    return svcFail("This report is not assigned to your constituency", 403);
  }

  const now = new Date();
  const isProactive = !report.escalated;
  const actionText = isProactive
    ? `${ACTION_LABEL[action]} this report proactively.`
    : `${ACTION_LABEL[action]} this escalated report.`;
  const parts = [`${user.name ?? "MLA"} ${actionText}`];
  if (note) parts.push(note);
  if (evidenceUrl) parts.push(`Evidence: ${evidenceUrl}`);
  if (photoUrls.length > 0) parts.push(`${photoUrls.length} photo(s) attached.`);

  const outcome = await prisma.$transaction(async (tx) => {
    let firstAcknowledgment = false;
    if (action === "ACKNOWLEDGE") {
      const claim = await tx.report.updateMany({
        where: { id: reportId, mlaAcknowledgedAt: null },
        data: {
          mlaAcknowledgedAt: now,
          dueAt: postAcknowledgmentDueAt(now),
          updatedAt: now,
        },
      });
      firstAcknowledgment = claim.count === 1;
    }
    if (photoUrls.length > 0) {
      await tx.reportImage.createMany({
        data: photoUrls.map((url) => ({ reportId, url, isMain: false })),
      });
    }
    await tx.issueTimeline.create({
      data: {
        issueId: reportId,
        actorId: dbUser.id,
        actorName: user.name || "MLA",
        actorRole: "MLA",
        action: ACTION_TIMELINE[action],
        note: parts.join(" "),
      },
    });
    return {
      report: await tx.report.findUniqueOrThrow({ where: { id: reportId } }),
      firstAcknowledgment,
    };
  });

  return svcOk(outcome);
}
