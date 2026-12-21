import { prisma } from "@/server/db/prisma";

export async function getCitizenRewards(userId: string) {
  const [citizen, confirmedReports, leaderboard] = await Promise.all([
    prisma.user.findUnique({
      where: { id: userId },
      select: {
        id: true,
        name: true,
        civicPoints: true,
        createdAt: true,
        rewardHistory: {
          orderBy: { createdAt: "desc" },
          take: 10,
          select: { id: true, points: true, reason: true, createdAt: true },
        },
        earnedBadges: {
          orderBy: { earnedAt: "asc" },
          select: { id: true, badgeType: true, earnedAt: true },
        },
      },
    }),

    prisma.report.count({
      where: {
        createdById: userId,
        status: "CONFIRMED_FIXED",
        citizenVerified: true,
      },
    }),

    prisma.user.findMany({
      where: { role: "CITIZEN", civicPoints: { gt: 0 } },
      orderBy: [
        { civicPoints: "desc" },
        { createdAt: "asc" },
        { id: "asc" },
      ],
      take: 10,
      select: { id: true, name: true, civicPoints: true },
    }),
  ]);

  if (!citizen) return null;

  let currentRank: number | null = null;
  if (citizen.civicPoints > 0) {
    const citizensAhead = await prisma.user.count({
      where: {
        role: "CITIZEN",
        civicPoints: { gt: 0 },
        OR: [
          { civicPoints: { gt: citizen.civicPoints } },
          {
            civicPoints: citizen.civicPoints,
            createdAt: { lt: citizen.createdAt },
          },
          {
            civicPoints: citizen.civicPoints,
            createdAt: citizen.createdAt,
            id: { lt: citizen.id },
          },
        ],
      },
    });
    currentRank = citizensAhead + 1;
  }

  const leaderboardWithRanks = leaderboard.map((entry, index) => ({
    rank: index + 1,
    id: entry.id,
    name: entry.name,
    civicPoints: entry.civicPoints,
  }));

  return {
    profile: {
      id: citizen.id,
      name: citizen.name,
      civicPoints: citizen.civicPoints,
      confirmedReports,
      rank: currentRank,
      level:
        citizen.civicPoints >= 500
          ? "PLATINUM"
          : citizen.civicPoints >= 250
            ? "GOLD"
            : citizen.civicPoints >= 100
              ? "SILVER"
              : "BRONZE",
    },
    badges: citizen.earnedBadges,
    recentActivity: citizen.rewardHistory,
    leaderboard: leaderboardWithRanks,
  };
}
