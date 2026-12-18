import type {
  TimelineAuthorities,
  TimelineEventInput,
  TimelineReportInput,
} from "@/lib/reports/timeline";

export interface TimelineFixture {
  id: string;
  title: string;
  report: TimelineReportInput;
  events: TimelineEventInput[];
  authorities: TimelineAuthorities;
}

const HOUR = 3_600_000;
const DAY = 86_400_000;

function ago(msAgo: number): string {
  return new Date(Date.now() - msAgo).toISOString();
}

const baseReport: TimelineReportInput = {
  status: "REPORTED",
  createdAt: ago(3 * HOUR),
  updatedAt: ago(3 * HOUR),
  escalated: false,
  escalatedAt: null,
  citizenVerified: null,
  fixPhotoUrl: null,
  rejectionReason: null,
  reporterName: "Talha Ahmed",
  mlaName: "Ravi Kumar",
  constituencyName: "Serilingampally",
  createdBy: { name: "Talha Ahmed" },
  assignedMla: {
    name: "Ravi Kumar",
    photoUrl: null,
    constituency: "Serilingampally",
  },
  assignedAuthority: null,
  citizenPhotoUrl: null,
};

const authorities: TimelineAuthorities = {
  department: { name: "GHMC Roads Wing", authorityBody: "GHMC" },
  mla: {
    name: "Ravi Kumar",
    photoUrl: null,
    constituency: "Serilingampally",
  },
};

function ev(
  action: string,
  actorRole: string,
  actorName: string,
  createdAtMsAgo: number,
  note: string | null = null
): TimelineEventInput {
  return {
    action,
    actorRole,
    actorName,
    note,
    createdAt: ago(createdAtMsAgo),
  };
}

export function buildFixtures(): TimelineFixture[] {
  const justReported: TimelineFixture = {
    id: "just-reported",
    title: "Just reported",
    report: {
      ...baseReport,
      createdAt: ago(3 * HOUR),
      updatedAt: ago(3 * HOUR),
    },
    events: [ev("REPORTED", "CITIZEN", "Talha Ahmed", 3 * HOUR)],
    authorities,
  };

  const inProgress: TimelineFixture = {
    id: "in-progress",
    title: "In progress, on time",
    report: {
      ...baseReport,
      status: "IN_PROGRESS",
      createdAt: ago(2 * DAY),
      updatedAt: ago(DAY),
      assignedAuthority: { name: "GHMC Roads Wing", authorityBody: "GHMC" },
    },
    events: [
      ev("REPORTED", "CITIZEN", "Talha Ahmed", 2 * DAY),
      ev("STATUS_CHANGED", "AUTHORITY", "R. Sharma", 2 * DAY - 20 * HOUR, "Status changed to ASSIGNED."),
      ev("STATUS_CHANGED", "AUTHORITY", "R. Sharma", DAY, "Status changed to IN_PROGRESS."),
    ],
    authorities: {
      ...authorities,
      department: { name: "GHMC Roads Wing", authorityBody: "GHMC" },
    },
  };

  const overdueEscalated: TimelineFixture = {
    id: "overdue-escalated",
    title: "Overdue and escalated",
    report: {
      ...baseReport,
      status: "IN_PROGRESS",
      createdAt: ago(12 * DAY),
      updatedAt: ago(4 * DAY),
      escalated: true,
      escalatedAt: ago(5 * DAY),
      assignedAuthority: { name: "GHMC Roads Wing", authorityBody: "GHMC" },
    },
    events: [
      ev("REPORTED", "CITIZEN", "Talha Ahmed", 12 * DAY),
      ev("STATUS_CHANGED", "AUTHORITY", "R. Sharma", 12 * DAY - 22 * HOUR, "Status changed to ASSIGNED."),
      ev("STATUS_CHANGED", "AUTHORITY", "R. Sharma", 11 * DAY, "Status changed to IN_PROGRESS."),
      ev("ESCALATED", "SYSTEM", "CivicOS", 5 * DAY, "Escalated to MLA after department deadline."),
    ],
    authorities,
  };

  const mlaAcknowledged: TimelineFixture = {
    id: "mla-acknowledged",
    title: "MLA acknowledged",
    report: {
      ...baseReport,
      status: "IN_PROGRESS",
      createdAt: ago(9 * DAY),
      updatedAt: ago(6 * DAY),
      escalated: true,
      escalatedAt: ago(7 * DAY),
      assignedAuthority: { name: "GHMC Roads Wing", authorityBody: "GHMC" },
    },
    events: [
      ev("REPORTED", "CITIZEN", "Talha Ahmed", 9 * DAY),
      ev("STATUS_CHANGED", "AUTHORITY", "R. Sharma", 9 * DAY - 20 * HOUR, "Status changed to ASSIGNED."),
      ev("STATUS_CHANGED", "AUTHORITY", "R. Sharma", 8 * DAY, "Status changed to IN_PROGRESS."),
      ev("ESCALATED", "SYSTEM", "CivicOS", 7 * DAY, "Escalated to MLA after department deadline."),
      ev("MLA_ACKNOWLEDGED", "MLA", "Ravi Kumar", 6 * DAY, "MLA office reviewed the escalation and directed the department to expedite."),
    ],
    authorities,
  };

  const fixedVerified: TimelineFixture = {
    id: "fixed-verified",
    title: "Fixed and verified",
    report: {
      ...baseReport,
      status: "CONFIRMED_FIXED",
      createdAt: ago(6 * DAY),
      updatedAt: ago(4 * DAY),
      citizenVerified: true,
      fixPhotoUrl: "/reports/after_fix_1.png",
      assignedAuthority: { name: "GHMC Roads Wing", authorityBody: "GHMC" },
    },
    events: [
      ev("REPORTED", "CITIZEN", "Talha Ahmed", 6 * DAY),
      ev("STATUS_CHANGED", "AUTHORITY", "R. Sharma", 5 * DAY, "Status changed to ASSIGNED."),
      ev("STATUS_CHANGED", "AUTHORITY", "R. Sharma", 4 * DAY + 4 * HOUR, "Status changed to IN_PROGRESS."),
      ev("FIX_PHOTO_UPLOADED", "AUTHORITY", "R. Sharma", 4 * DAY + 3 * HOUR, "Fix photo uploaded as proof of work."),
      ev("STATUS_CHANGED", "AUTHORITY", "R. Sharma", 4 * DAY + 3 * HOUR, "Status changed to RESOLVED_PENDING_VERIFICATION."),
      ev("CITIZEN_VERIFIED", "CITIZEN", "Talha Ahmed", 4 * DAY, "Fix confirmed by citizen. Issue closed."),
    ],
    authorities,
  };

  const reopened: TimelineFixture = {
    id: "reopened",
    title: "Reopened",
    report: {
      ...baseReport,
      status: "REOPENED",
      createdAt: ago(8 * DAY),
      updatedAt: ago(2 * DAY),
      citizenVerified: false,
      fixPhotoUrl: "/reports/after_fix_2.png",
      assignedAuthority: { name: "GHMC Roads Wing", authorityBody: "GHMC" },
    },
    events: [
      ev("REPORTED", "CITIZEN", "Talha Ahmed", 8 * DAY),
      ev("STATUS_CHANGED", "AUTHORITY", "R. Sharma", 8 * DAY - 16 * HOUR, "Status changed to ASSIGNED."),
      ev("STATUS_CHANGED", "AUTHORITY", "R. Sharma", 7 * DAY, "Status changed to IN_PROGRESS."),
      ev("FIX_PHOTO_UPLOADED", "AUTHORITY", "R. Sharma", 6 * DAY, "Fix photo uploaded as proof of work."),
      ev("STATUS_CHANGED", "AUTHORITY", "R. Sharma", 6 * DAY, "Status changed to RESOLVED_PENDING_VERIFICATION."),
      ev("CITIZEN_REOPENED", "CITIZEN", "Talha Ahmed", 5 * DAY, "Reopened by citizen - fix not confirmed. Issue returned to In Progress."),
      ev("STATUS_CHANGED", "AUTHORITY", "R. Sharma", 2 * DAY, "Status changed to IN_PROGRESS."),
    ],
    authorities,
  };

  const rejected: TimelineFixture = {
    id: "rejected",
    title: "Rejected",
    report: {
      ...baseReport,
      status: "REJECTED",
      createdAt: ago(4 * DAY),
      updatedAt: ago(2 * DAY),
      rejectionReason: "Duplicate of an existing report already under resolution.",
      assignedAuthority: { name: "GHMC Roads Wing", authorityBody: "GHMC" },
    },
    events: [
      ev("REPORTED", "CITIZEN", "Talha Ahmed", 4 * DAY),
      ev("STATUS_CHANGED", "AUTHORITY", "R. Sharma", 4 * DAY - 20 * HOUR, "Status changed to ASSIGNED."),
      ev("REJECTED", "AUTHORITY", "R. Sharma", 2 * DAY, "Issue rejected. Reason: Duplicate of an existing report already under resolution."),
    ],
    authorities,
  };

  const awaitingVerification: TimelineFixture = {
    id: "awaiting-verification",
    title: "Awaiting citizen verification",
    report: {
      ...baseReport,
      status: "RESOLVED_PENDING_VERIFICATION",
      createdAt: ago(5 * DAY),
      updatedAt: ago(DAY),
      fixPhotoUrl: "/reports/before.webp",
      assignedAuthority: { name: "GHMC Roads Wing", authorityBody: "GHMC" },
    },
    events: [
      ev("REPORTED", "CITIZEN", "Talha Ahmed", 5 * DAY),
      ev("STATUS_CHANGED", "AUTHORITY", "R. Sharma", 5 * DAY - 18 * HOUR, "Status changed to ASSIGNED."),
      ev("STATUS_CHANGED", "AUTHORITY", "R. Sharma", 4 * DAY, "Status changed to IN_PROGRESS."),
      ev("FIX_PHOTO_UPLOADED", "AUTHORITY", "R. Sharma", DAY, "Fix photo uploaded as proof of work."),
      ev("STATUS_CHANGED", "AUTHORITY", "R. Sharma", DAY, "Status changed to RESOLVED_PENDING_VERIFICATION."),
    ],
    authorities,
  };

  return [
    justReported,
    inProgress,
    overdueEscalated,
    mlaAcknowledged,
    fixedVerified,
    awaitingVerification,
    reopened,
    rejected,
  ];
}
