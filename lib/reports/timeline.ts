export type TimelineStepState =
  | "done"
  | "current"
  | "upcoming"
  | "overdue"
  | "failed";

export type TimelineActorType = "citizen" | "department" | "mla" | "system";

export interface TimelineActor {
  type: TimelineActorType;
  name: string;
  imageUrl: string | null;
  icon?: string | null;
}

export interface TimelineStep {
  id: string;
  state: TimelineStepState;
  actor: TimelineActor;
  title: string;
  description: string;
  timestamp: string | null;
  expectedBy: string | null;
  durationMs: number | null;
  photoUrl: string | null;
  chip: string | null;
  accent: "mla" | null;
  terminal: boolean;
}

export interface TimelineDeadline {
  kind:
    | "department"
    | "mla_response"
    | "citizen_verify"
    | "resolved"
    | "none";
  label: string;
  endsAt: string | null;
  startedAt: string | null;
  windowMs: number;
  resolvedMs: number | null;
}

export interface TimelineViewModel {
  steps: TimelineStep[];
  statusLabel: string;
  statusKey: string;
  reportAgeMs: number;
  deadline: TimelineDeadline | null;
  reopened: boolean;
  departmentName: string;
}

export interface TimelineEventInput {
  actorName: string;
  actorRole: string;
  action: string;
  note: string | null;
  createdAt: string;
}

export interface TimelineReportInput {
  status: string;
  createdAt: string;
  updatedAt: string;
  escalated: boolean;
  escalatedAt: string | null;
  citizenVerified: boolean | null;
  fixPhotoUrl: string | null;
  rejectionReason: string | null;
  dueAt?: string | null;
  mlaInformedAt?: string | null;
  mlaDueAt?: string | null;
  mlaAcknowledgedAt?: string | null;
  assignedWing?: string | null;
  assignedZone?: string | null;
  routingConfidence?: string | null;
  reporterName?: string | null;
  mlaName?: string | null;
  constituencyName?: string | null;
  createdBy: { id?: string; name: string };
  assignedMla?: {
    name: string;
    photoUrl: string | null;
    constituency?: string | null;
  } | null;
  assignedAuthority?: {
    name: string;
    authorityBody?: string | null;
    photoUrl?: string | null;
  } | null;
  citizenPhotoUrl?: string | null;
}

export interface TimelineAuthorities {
  department?: {
    name: string;
    authorityBody?: string | null;
    photoUrl?: string | null;
  } | null;
  mla?: {
    name: string;
    photoUrl?: string | null;
    constituency?: string | null;
  } | null;
}

export const DERIVED_TIMINGS = {
  departmentSlaDays: 7,
  assignmentWindowHours: 24,
  mlaResponseWindowHours: 48,
  citizenVerificationWindowDays: 7,
} as const;

const MINUTE = 60_000;
const HOUR = 3_600_000;
const DAY = 86_400_000;

const STATUS_LABELS: Record<string, string> = {
  REPORTED: "Reported",
  ASSIGNED: "Assigned",
  IN_PROGRESS: "In Progress",
  RESOLVED_PENDING_VERIFICATION: "Resolved - Awaiting Verification",
  CONFIRMED_FIXED: "Confirmed Fixed",
  REOPENED: "Reopened",
  REJECTED: "Rejected",
};

const STATUS_RANK: Record<string, number> = {
  REPORTED: 0,
  ASSIGNED: 1,
  IN_PROGRESS: 2,
  RESOLVED_PENDING_VERIFICATION: 3,
  CONFIRMED_FIXED: 4,
};

function authorityIconKey(body?: string | null): string {
  switch (body) {
    case "HMWSSB":
      return "droplets";
    case "HYDRAA":
      return "shield";
    case "TRAFFIC_POLICE":
      return "traffic";
    case "MLA":
      return "landmark";
    default:
      return "building";
  }
}

function ms(iso: string | null | undefined): number | null {
  if (!iso) return null;
  const t = new Date(iso).getTime();
  return Number.isNaN(t) ? null : t;
}

function iso(t: number): string {
  return new Date(t).toISOString();
}

function fmtDate(t: number): string {
  return new Date(t).toLocaleDateString("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

function pad(n: number, len = 2): string {
  return String(n).padStart(len, "0");
}

export function formatClockParts(totalMs: number): {
  d: string;
  h: string;
  m: string;
  s: string;
} {
  const clamped = Math.max(0, Math.floor(totalMs / 1000));
  const d = Math.floor(clamped / 86400);
  const h = Math.floor((clamped % 86400) / 3600);
  const m = Math.floor((clamped % 3600) / 60);
  const s = clamped % 60;
  return { d: pad(d), h: pad(h), m: pad(m), s: pad(s) };
}

export function formatDurationShort(totalMs: number): string {
  const abs = Math.abs(totalMs);
  const d = Math.floor(abs / DAY);
  const h = Math.floor((abs % DAY) / HOUR);
  const m = Math.floor((abs % HOUR) / MINUTE);
  if (d > 0) return `${d}d ${h}h`;
  if (h > 0) return `${h}h ${m}m`;
  return `${Math.max(m, 1)}m`;
}

export function formatExact(isoStr: string): string {
  return new Date(isoStr).toLocaleString("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export function formatRelative(isoStr: string, nowMs: number): string {
  const diff = nowMs - ms(isoStr)!;
  const abs = Math.abs(diff);
  const suffix = diff >= 0 ? "ago" : "from now";
  if (abs < MINUTE) return diff >= 0 ? "just now" : "in under a minute";
  if (abs < HOUR) return `${Math.floor(abs / MINUTE)}m ${suffix}`;
  if (abs < DAY) return `${Math.floor(abs / HOUR)}h ${suffix}`;
  return `${Math.floor(abs / DAY)}d ${suffix}`;
}

export function buildTimeline(
  report: TimelineReportInput,
  events: TimelineEventInput[],
  authorities: TimelineAuthorities | undefined,
  now: Date
): TimelineViewModel {
  const nowMs = now.getTime();
  const createdMs = ms(report.createdAt) ?? nowMs;
  const updatedMs = ms(report.updatedAt) ?? nowMs;
  const status = report.status;
  const rank = STATUS_RANK[status] ?? -1;

  const department = authorities?.department ?? report.assignedAuthority ?? null;
  const departmentName =
    department?.authorityBody === "MLA"
      ? `${department.name} (MLA Office)`
      : (department?.name ?? "Municipal Corporation");

  const mlaInfo =
    authorities?.mla ??
    report.assignedMla ??
    (report.mlaName ? { name: report.mlaName, photoUrl: null } : null);
  const mlaName =
    mlaInfo?.name ?? report.mlaName ?? report.constituencyName ?? "the MLA";

  const citizenName =
    report.reporterName?.trim() || report.createdBy.name || "Citizen";
  const citizenImage = report.citizenPhotoUrl ?? null;

  const citizenActor: TimelineActor = {
    type: "citizen",
    name: citizenName,
    imageUrl: citizenImage,
  };
  const departmentActor: TimelineActor = {
    type: "department",
    name: departmentName,
    imageUrl: department?.photoUrl ?? null,
    icon: authorityIconKey(department?.authorityBody),
  };
  const mlaActor: TimelineActor = {
    type: "mla",
    name: mlaName,
    imageUrl: mlaInfo?.photoUrl ?? null,
  };

  const sortedEvents = [...events].sort(
    (a, b) => (ms(a.createdAt) ?? 0) - (ms(b.createdAt) ?? 0)
  );
  const findEvent = (pred: (e: TimelineEventInput) => boolean) =>
    sortedEvents.find(pred) ?? null;

  const reportedEvent = findEvent((e) => e.action === "REPORTED");
  const progressEvents = sortedEvents.filter(
    (e) => e.action === "ASSIGNED" || e.action === "STATUS_CHANGED"
  );
  const assignedEvent =
    findEvent((e) => e.action === "ASSIGNED") ?? progressEvents[0] ?? null;
  const rejectedEvent = findEvent((e) => e.action === "REJECTED");
  const fixEvent = findEvent((e) => e.action === "FIX_PHOTO_UPLOADED");
  const verifiedEvent = findEvent((e) => e.action === "CITIZEN_VERIFIED");
  const reopenedEvent = findEvent((e) => e.action === "CITIZEN_REOPENED");
  const mlaAckEvent = findEvent(
    (e) =>
      e.action === "MLA_ACKNOWLEDGED" ||
      e.actorRole === "MLA" ||
      /\bmla\b/i.test(e.actorRole)
  );
  const tMlaAcknowledged = ms(report.mlaAcknowledgedAt);

  const tReported = ms(reportedEvent?.createdAt) ?? createdMs;
  const tAssigned = ms(assignedEvent?.createdAt);
  const tRejected = ms(rejectedEvent?.createdAt) ?? (status === "REJECTED" ? updatedMs : null);
  const tFixed =
    ms(fixEvent?.createdAt) ??
    (report.fixPhotoUrl || rank >= 3 ? updatedMs : null);
  const tVerified =
    ms(verifiedEvent?.createdAt) ??
    (status === "CONFIRMED_FIXED" ? updatedMs : null);
  const tReopened =
    ms(reopenedEvent?.createdAt) ?? (status === "REOPENED" ? updatedMs : null);
  const tEscalated = ms(report.escalatedAt) ?? null;
  const hasEscalated = report.escalated || tEscalated !== null;

  const isResolved = status === "CONFIRMED_FIXED";
  const isRejected = status === "REJECTED";
  const isReopened = status === "REOPENED" || tReopened !== null;
  const awaitingVerify = status === "RESOLVED_PENDING_VERIFICATION";

  const ackDone = mlaAckEvent !== null || tMlaAcknowledged !== null;
  const ackTimestamp =
    mlaAckEvent !== null
      ? iso(ms(mlaAckEvent.createdAt) ?? nowMs)
      : tMlaAcknowledged !== null
        ? iso(tMlaAcknowledged)
        : null;
  const ackRestartMs =
    tMlaAcknowledged ??
    (mlaAckEvent !== null ? ms(mlaAckEvent.createdAt) : null);

  const deptPending = !isResolved && !isRejected && !hasEscalated;
  const escalationPendingAck = hasEscalated && !ackDone;
  const deptClockRunning = !hasEscalated || ackDone || isReopened;

  const deptDueMs =
    ms(report.dueAt) ??
    createdMs + DERIVED_TIMINGS.departmentSlaDays * DAY;
  const assignDueMs = createdMs + DERIVED_TIMINGS.assignmentWindowHours * HOUR;
  const reopenDueMs =
    (isReopened ? ms(report.dueAt) : null) ??
    (tReopened ?? updatedMs) + DERIVED_TIMINGS.departmentSlaDays * DAY;
  const activeDeptDueMs = isReopened ? reopenDueMs : deptDueMs;
  const escBaseMs = tEscalated ?? activeDeptDueMs;
  const mlaDueMs =
    ms(report.mlaDueAt) ??
    escBaseMs + DERIVED_TIMINGS.mlaResponseWindowHours * HOUR;
  const verifyDueMs =
    (tFixed ?? updatedMs) + DERIVED_TIMINGS.citizenVerificationWindowDays * DAY;

  const steps: TimelineStep[] = [];

  steps.push({
    id: "reported",
    state: "done",
    actor: citizenActor,
    title: "Reported",
    description: `${citizenName} reported this issue${report.constituencyName ? ` in ${report.constituencyName}` : ""}.`,
    timestamp: iso(tReported),
    expectedBy: null,
    durationMs: null,
    photoUrl: citizenImage,
    chip: null,
    accent: null,
    terminal: false,
  });

  const assignedDone = tAssigned !== null || rank >= 1;
  const assignedState: TimelineStepState = assignedDone
    ? "done"
    : status === "REPORTED" || isRejected
      ? "current"
      : "upcoming";
  const routingDetail = [
    report.assignedWing,
    report.assignedZone ? `${report.assignedZone} zone` : null,
  ]
    .filter(Boolean)
    .join(" · ");

  steps.push({
    id: "assigned",
    state: assignedState,
    actor: departmentActor,
    title: "Assigned to department",
    description: assignedDone
      ? `Routed to ${departmentName}${routingDetail ? ` - ${routingDetail}` : ""}.`
      : `Awaiting assignment to ${departmentName}.`,
    timestamp: tAssigned !== null ? iso(tAssigned) : null,
    expectedBy: iso(assignDueMs),
    durationMs: null,
    photoUrl: null,
    chip: assignedDone ? "MLA informed" : null,
    accent: null,
    terminal: false,
  });

  const deptDone = tFixed !== null || rank >= 3 || isResolved;
  const deptWorking =
    !isResolved &&
    !isRejected &&
    (rank >= 1 || tAssigned !== null || isReopened);
  const deptState: TimelineStepState = deptDone
    ? "done"
    : deptWorking
      ? deptClockRunning && nowMs > activeDeptDueMs
        ? "overdue"
        : "current"
      : "upcoming";
  steps.push({
    id: "department-working",
    state: deptState,
    actor: departmentActor,
    title: "Department working",
    description: deptDone
      ? `Work in progress by ${departmentName}.`
      : `${departmentName} is inspecting and resolving the issue.`,
    timestamp:
      deptState === "done" && tFixed !== null
        ? iso(tFixed)
        : tAssigned !== null
          ? iso(tAssigned)
          : null,
    expectedBy: iso(isReopened ? reopenDueMs : deptDueMs),
    durationMs: null,
    photoUrl: null,
    chip: null,
    accent: null,
    terminal: false,
  });

  const escDone = hasEscalated;
  const escState: TimelineStepState = escDone
    ? "done"
    : nowMs > activeDeptDueMs && deptPending
      ? "overdue"
      : "upcoming";
  steps.push({
    id: "escalation",
    state: escState,
    actor: mlaActor,
    title: "Escalation to MLA",
    description: escDone
      ? `Escalated to ${mlaName}.`
      : `If unresolved by ${fmtDate(activeDeptDueMs)}, escalates to ${mlaName}.`,
    timestamp: tEscalated !== null ? iso(tEscalated) : null,
    expectedBy: iso(activeDeptDueMs),
    durationMs: null,
    photoUrl: null,
    chip: null,
    accent: "mla",
    terminal: false,
  });

  const ackState: TimelineStepState = ackDone
    ? "done"
    : escalationPendingAck
      ? nowMs > mlaDueMs
        ? "overdue"
        : "current"
      : "upcoming";
  steps.push({
    id: "mla-acknowledged",
    state: ackState,
    actor: mlaActor,
    title: "MLA acknowledged",
    description: ackDone
      ? `${mlaName} acknowledged or followed up on the escalation.`
      : escalationPendingAck
        ? `Awaiting response from ${mlaName}.`
        : `${mlaName} reviews escalated issues.`,
    timestamp: ackTimestamp,
    expectedBy: iso(mlaDueMs),
    durationMs: null,
    photoUrl: null,
    chip: null,
    accent: null,
    terminal: false,
  });

  const fixedDone = tFixed !== null || rank >= 3 || isReopened || isResolved;
  const fixedState: TimelineStepState = fixedDone ? "done" : "upcoming";
  steps.push({
    id: "fixed",
    state: fixedState,
    actor: departmentActor,
    title: "Fixed by department",
    description: fixedDone
      ? `Resolution photographed by ${departmentName}.`
      : `${departmentName} uploads photographic proof of the fix.`,
    timestamp: tFixed !== null ? iso(tFixed) : null,
    expectedBy: null,
    durationMs: null,
    photoUrl: report.fixPhotoUrl ?? null,
    chip: null,
    accent: null,
    terminal: false,
  });

  const verifiedDone = tVerified !== null || isResolved || isReopened;
  const verifiedState: TimelineStepState = isResolved
    ? "done"
    : isReopened
      ? "done"
      : awaitingVerify
        ? "current"
        : verifiedDone
          ? "done"
          : "upcoming";
  const verifiedTimestamp = isReopened
    ? tReopened
    : (tVerified ?? (awaitingVerify ? tFixed : null));
  steps.push({
    id: "verified",
    state: verifiedState,
    actor: citizenActor,
    title: isReopened ? "Reopened by citizen" : "Citizen verified",
    description: isReopened
      ? `${citizenName} reported the fix was not satisfactory.`
      : isResolved
        ? `${citizenName} confirmed the fix.`
        : awaitingVerify
          ? `${citizenName} reviews the fix photo and approves or reopens.`
          : `${citizenName} confirms whether the fix worked.`,
    timestamp: verifiedTimestamp !== null ? iso(verifiedTimestamp) : null,
    expectedBy: iso(verifyDueMs),
    durationMs: null,
    photoUrl: report.fixPhotoUrl ?? null,
    chip: null,
    accent: null,
    terminal: false,
  });

  if (isRejected) {
    const kept: TimelineStep[] = [];
    let insertedTerminal = false;
    for (const s of steps) {
      if (s.state === "done") {
        kept.push(s);
        continue;
      }
      if (!insertedTerminal) {
        kept.push({ ...s, state: "current" });
        kept.push({
          id: "rejected",
          state: "failed",
          actor: {
            type: "department",
            name: departmentName,
            imageUrl: null,
          },
          title: "Rejected",
          description:
            report.rejectionReason?.trim() ||
            "The department rejected this report.",
          timestamp: tRejected !== null ? iso(tRejected) : iso(updatedMs),
          expectedBy: null,
          durationMs: null,
          photoUrl: null,
          chip: null,
          accent: null,
          terminal: true,
        });
        insertedTerminal = true;
      }
    }
    if (!insertedTerminal) {
      kept.push({
        id: "rejected",
        state: "failed",
        actor: { type: "department", name: departmentName, imageUrl: null },
        title: "Rejected",
        description:
          report.rejectionReason?.trim() || "The department rejected this report.",
        timestamp: tRejected !== null ? iso(tRejected) : iso(updatedMs),
        expectedBy: null,
        durationMs: null,
        photoUrl: null,
        chip: null,
        accent: null,
        terminal: true,
      });
    }
    finalizeDurations(kept, nowMs);
    return {
      steps: kept,
      statusLabel: STATUS_LABELS[status] ?? status,
      statusKey: status,
      reportAgeMs: nowMs - createdMs,
      deadline: { kind: "none", label: "", endsAt: null, startedAt: null, windowMs: 0, resolvedMs: null },
      reopened: false,
      departmentName,
    };
  }

  if (isReopened) {
    for (const s of steps) {
      if (s.id === "department-working") {
        s.state = "current";
        s.timestamp = iso(tReopened ?? updatedMs);
        s.description = `${departmentName} is re-inspecting and resolving the issue.`;
      }
    }
  }

  finalizeDurations(steps, nowMs);

  let deadline: TimelineDeadline;
  if (isResolved) {
    const resolvedEnd = tVerified ?? updatedMs;
    deadline = {
      kind: "resolved",
      label: "Resolved in",
      endsAt: null,
      startedAt: iso(createdMs),
      windowMs: Math.max(resolvedEnd - createdMs, 0),
      resolvedMs: Math.max(resolvedEnd - createdMs, 0),
    };
  } else if (awaitingVerify) {
    deadline = {
      kind: "citizen_verify",
      label: "Citizen verification due",
      endsAt: iso(verifyDueMs),
      startedAt: tFixed !== null ? iso(tFixed) : null,
      windowMs: DERIVED_TIMINGS.citizenVerificationWindowDays * DAY,
      resolvedMs: null,
    };
  } else if (escalationPendingAck) {
    deadline = {
      kind: "mla_response",
      label: `Response due from ${mlaName}`,
      endsAt: iso(mlaDueMs),
      startedAt: iso(escBaseMs),
      windowMs: DERIVED_TIMINGS.mlaResponseWindowHours * HOUR,
      resolvedMs: null,
    };
  } else {
    const dueMs = isReopened ? reopenDueMs : deptDueMs;
    const restarted =
      !isReopened &&
      ackDone &&
      ackRestartMs !== null &&
      ms(report.dueAt) !== null;
    const startedMs = isReopened
      ? (tReopened ?? updatedMs)
      : restarted && ackRestartMs !== null
        ? ackRestartMs
        : createdMs;
    deadline = {
      kind: "department",
      label: restarted
        ? "Department deadline (restarted)"
        : "Department deadline",
      endsAt: iso(dueMs),
      startedAt: iso(startedMs),
      windowMs: Math.max(dueMs - startedMs, 0),
      resolvedMs: null,
    };
  }

  return {
    steps,
    statusLabel: STATUS_LABELS[status] ?? status,
    statusKey: status,
    reportAgeMs: nowMs - createdMs,
    deadline,
    reopened: isReopened,
    departmentName,
  };
}

function finalizeDurations(steps: TimelineStep[], nowMs: number) {
  let prevTs: number | null = null;
  for (const s of steps) {
    const ts = ms(s.timestamp);
    if (ts !== null && prevTs !== null) {
      s.durationMs = Math.max(ts - prevTs, 0);
    } else if (s.state === "current" && ts !== null) {
      s.durationMs = Math.max(nowMs - ts, 0);
    } else {
      s.durationMs = null;
    }
    if (ts !== null) prevTs = ts;
  }
}
