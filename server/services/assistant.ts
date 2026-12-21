import { prisma } from "@/server/db/prisma";

export async function getAssistantPersonalReports(input: {
  userId: string;
  role: string;
}) {
  return prisma.report.findMany({
    where:
      input.role === "AUTHORITY"
        ? { assignedAuthorityId: input.userId }
        : { createdById: input.userId },
    orderBy: { updatedAt: "desc" },
    take: 8,
    select: {
      id: true,
      title: true,
      category: true,
      status: true,
      areaName: true,
      mlaName: true,
      constituencyName: true,
      escalated: true,
      rejectionReason: true,
      createdAt: true,
      updatedAt: true,
      timeline: {
        orderBy: { createdAt: "desc" },
        take: 4,
        select: { action: true, note: true, createdAt: true },
      },
    },
  });
}

export async function listAssistantMlas() {
  return prisma.mla.findMany({
    orderBy: { constituency: "asc" },
    select: {
      name: true,
      party: true,
      constituency: true,
      ward: { select: { name: true, zone: true } },
    },
  });
}

export async function getAssistantRewards(userId: string) {
  const [user, rewards, badges] = await Promise.all([
    prisma.user.findUnique({
      where: { id: userId },
      select: { civicPoints: true },
    }),
    prisma.citizenReward.findMany({
      where: { userId },
      orderBy: { createdAt: "desc" },
      take: 8,
      select: { points: true, reason: true, createdAt: true },
    }),
    prisma.citizenBadge.findMany({
      where: { userId },
      orderBy: { earnedAt: "desc" },
      select: { badgeType: true, earnedAt: true },
    }),
  ]);

  return { user, rewards, badges };
}
