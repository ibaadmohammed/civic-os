export const AUTHORITY_TRANSITIONS: Record<string, string[]> = {
  REPORTED: ["ASSIGNED", "REJECTED"],
  ASSIGNED: ["IN_PROGRESS", "RESOLVED_PENDING_VERIFICATION", "REJECTED"],
  IN_PROGRESS: ["RESOLVED_PENDING_VERIFICATION", "REJECTED"],
  RESOLVED_PENDING_VERIFICATION: [],
  CONFIRMED_FIXED: [],
  REOPENED: ["IN_PROGRESS", "REJECTED"],
  REJECTED: [],
};

export const MLA_ACTIONS = ["ACKNOWLEDGE", "FORWARD", "FOLLOW_UP"] as const;
export type MlaAction = (typeof MLA_ACTIONS)[number];

export interface PermissionActor {
  id: string;
  role: string;
  authorityBody?: string | null;
  mlaId?: string | null;
}

export interface PermissionReport {
  status: string;
  assignedAuthorityId: string | null;
  assignedMlaId: string | null;
}

export interface AllowedActions {
  canUpdateStatus: boolean;
  statusTransitions: string[];
  canMlaAction: boolean;
  isDepartmentAssigned: boolean;
  isMlaAssigned: boolean;
}

export function getAllowedActions(
  actor: PermissionActor | null | undefined,
  report: PermissionReport
): AllowedActions {
  const none: AllowedActions = {
    canUpdateStatus: false,
    statusTransitions: [],
    canMlaAction: false,
    isDepartmentAssigned: false,
    isMlaAssigned: false,
  };
  if (!actor || actor.role !== "AUTHORITY") return none;

  const transitions = AUTHORITY_TRANSITIONS[report.status] ?? [];

  if (actor.authorityBody === "MLA") {
    const isMlaAssigned =
      !!actor.mlaId && report.assignedMlaId === actor.mlaId;
    return {
      ...none,
      canMlaAction: isMlaAssigned && report.status !== "CONFIRMED_FIXED",
      isMlaAssigned,
    };
  }

  const isDepartmentAssigned =
    report.assignedAuthorityId !== null &&
    report.assignedAuthorityId === actor.id;
  return {
    ...none,
    canUpdateStatus: isDepartmentAssigned && transitions.length > 0,
    statusTransitions: isDepartmentAssigned ? transitions : [],
    isDepartmentAssigned,
  };
}
