
import { Prisma, type BadgeType } from "@prisma/client";

const POINTS_PER_CONFIRMED_REPORT = 20;

const BADGE_THRESHOLDS: Partial<Record<BadgeType, number>> = {
  FIRST_REPORT: 1,
  PROBLEM_SOLVER: 3,
  CIVIC_HERO: 5,
  COMMUNITY_CHAMPION: 10,
};

type RewardResult = {
  awarded: boolean;
  points: number;
  confirmedReports: number;
  eligibleBadges: BadgeType[];
};

/**
 * Awards points after a citizen confirms that their reported issue
 * has been fixed.
 *
 * Must be called inside the same Prisma transaction that confirms
 * the report, so the status update and reward remain atomic.
 */
export async function awardConfirmedReportReward(
  tx: Prisma.TransactionClient,
  reportId: string
): Promise<RewardResult> {
  const report = await tx.report.findUnique({
    where: { id: reportId },
    select: {
      id: true,
      createdById: true,
      status: true,
      citizenVerified: true,
    },
  });

  if (
    !report ||
    report.status !== "CONFIRMED_FIXED" ||
    report.citizenVerified !== true
  ) {
    return {
      awarded: false,
      points: 0,
      confirmedReports: 0,
      eligibleBadges: [],
    };
  }

  const citizen = await tx.user.findUnique({
    where: { id: report.createdById },
    select: { id: true, role: true },
  });

  if (!citizen || citizen.role !== "CITIZEN") {
    return {
      awarded: false,
      points: 0,
      confirmedReports: 0,
      eligibleBadges: [],
    };
  }

  // The unique eventKey and skipDuplicates prevent repeat awards.
  const reward = await tx.citizenReward.createMany({
    data: [
      {
        userId: citizen.id,
        points: POINTS_PER_CONFIRMED_REPORT,
        reason: "Issue successfully verified as fixed",
        eventKey: `report:${report.id}:citizen-confirmed`,
      },
    ],
    skipDuplicates: true,
  });

  if (reward.count === 0) {
    return {
      awarded: false,
      points: 0,
      confirmedReports: 0,
      eligibleBadges: [],
    };
  }

  await tx.user.update({
    where: { id: citizen.id },
    data: {
      civicPoints: { increment: POINTS_PER_CONFIRMED_REPORT },
    },
  });

  const confirmedReports = await tx.report.count({
    where: {
      createdById: citizen.id,
      status: "CONFIRMED_FIXED",
      citizenVerified: true,
    },
  });

  const eligibleBadges = (
    Object.entries(BADGE_THRESHOLDS) as [BadgeType, number][]
  )
    .filter(([, threshold]) => confirmedReports >= threshold)
    .map(([badgeType]) => badgeType);

  if (eligibleBadges.length > 0) {
    await tx.citizenBadge.createMany({
      data: eligibleBadges.map((badgeType) => ({
        userId: citizen.id,
        badgeType,
      })),
      skipDuplicates: true,
    });
  }

  return {
    awarded: true,
    points: POINTS_PER_CONFIRMED_REPORT,
    confirmedReports,
    eligibleBadges,
  };
}
