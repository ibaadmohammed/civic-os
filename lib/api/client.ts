const API_PREFIX = "/api/v1";

export class ApiError extends Error {
  status: number;
  data: unknown;

  constructor(message: string, status: number, data: unknown) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.data = data;
  }
}

export async function apiRequest(
  path: string,
  init: RequestInit = {},
): Promise<Response> {
  return fetch(`${API_PREFIX}${path}`, init);
}

export async function apiJson<T>(
  path: string,
  init: RequestInit = {},
  fallback = "Request failed",
): Promise<T> {
  const res = await apiRequest(path, init);
  const data = await res.json().catch(() => null);

  if (!res.ok) {
    const body = data as { message?: unknown; error?: unknown } | null;
    const message = body?.message ?? body?.error ?? fallback;

    throw new ApiError(String(message), res.status, data);
  }

  if (
    data &&
    typeof data === "object" &&
    "status" in data &&
    "message" in data &&
    "data" in data
  ) {
    return (data as { data: T }).data;
  }

  return data as T;
}

function jsonInit(
  method: string,
  body?: unknown,
  signal?: AbortSignal,
): RequestInit {
  return {
    method,
    headers: { "Content-Type": "application/json" },
    body: body === undefined ? undefined : JSON.stringify(body),
    signal,
  };
}

export type CreateReportResponse = {
  report: {
    id: string;
    title: string;
  } & Record<string, unknown>;
  whatsapp?: {
    sent: number;
  };
};

export type UpvoteResponse = {
  upvoted: boolean;
  upvoteCount: number;
};

export function listReports<T = unknown>(): Promise<{ reports: T[] }> {
  return apiJson("/reports", {}, "Failed to load reports");
}

export function getReport<T = unknown>(
  reportId: string,
): Promise<{ report: T; userUpvoted: boolean }> {
  return apiJson(`/reports/${reportId}`, {}, "Failed to load report");
}

export function createReport(
  formData: FormData,
): Promise<CreateReportResponse> {
  return apiJson(
    "/reports",
    { method: "POST", body: formData },
    "Failed to create report",
  );
}

export function addReportComment<T = unknown>(
  reportId: string,
  content: string,
): Promise<{ comment: T }> {
  return apiJson(
    `/reports/${reportId}/comments`,
    jsonInit("POST", { content }),
    "Failed to add comment",
  );
}

export function updateReportStatus(
  reportId: string,
  body: Record<string, unknown>,
): Promise<unknown> {
  return apiJson(
    `/reports/${reportId}/status`,
    jsonInit("PATCH", body),
    "Failed to update status",
  );
}

export function upvoteReport(reportId: string): Promise<UpvoteResponse> {
  return apiJson(
    `/reports/${reportId}/upvote`,
    { method: "POST" },
    "Failed to upvote",
  );
}

export function verifyReportFix(
  reportId: string,
  verified: boolean,
): Promise<unknown> {
  return apiJson(
    `/reports/${reportId}/verify`,
    jsonInit("POST", { verified }),
    "Verification failed",
  );
}

export function disputeReportRejection(reportId: string): Promise<unknown> {
  return apiJson(
    `/reports/${reportId}/dispute`,
    { method: "POST" },
    "Action failed",
  );
}

export function submitDepartmentAction(
  reportId: string,
  payload: Record<string, unknown>,
): Promise<unknown> {
  return apiJson(
    `/reports/${reportId}/department-actions`,
    jsonInit("POST", payload),
    "Action failed",
  );
}

export function submitMlaAction(
  reportId: string,
  payload: Record<string, unknown>,
): Promise<unknown> {
  return apiJson(
    `/reports/${reportId}/mla-actions`,
    jsonInit("POST", payload),
    "Action failed",
  );
}

export function streamAssistantChat(
  input: {
    message: string;
    history: { role: string; content: string }[];
  },
  signal?: AbortSignal,
): Promise<Response> {
  return apiRequest("/assistant/chat", jsonInit("POST", input, signal));
}

export function uploadMlImage(formData: FormData): Promise<Response> {
  return apiRequest("/ml/upload", { method: "POST", body: formData });
}

export function getDashboardCharts<T = unknown>(): Promise<T> {
  return apiJson("/dashboard/charts", {}, "Failed to load charts");
}

export function getCivicIntelligence<T = unknown>(): Promise<T> {
  return apiJson(
    "/civic-intelligence",
    { cache: "no-store" },
    "Could not load civic intelligence data.",
  );
}

export function getNearbyPlaces<T = unknown>(params: {
  lat: number;
  lng: number;
  radius: number;
}): Promise<{ places: T[] }> {
  const query = new URLSearchParams({
    lat: String(params.lat),
    lng: String(params.lng),
    radius: String(params.radius),
  });

  return apiJson(
    `/civic-intelligence/nearby?${query.toString()}`,
    { cache: "no-store" },
    "Unable to retrieve nearby places.",
  );
}

export function getRewards<T = unknown>(): Promise<T> {
  return apiJson("/rewards", { cache: "no-store" }, "Unable to load rewards.");
}

export type SmartRoutePoint = [number, number];

export type SmartRouteRoute = {
  id: string;
  routePoints: SmartRoutePoint[];
  totalDistance: number;
  totalDuration: number;
};

export type SmartRouteRouteResponse = {
  routes?: SmartRouteRoute[];
  routePoints?: SmartRoutePoint[];
  totalDistance?: number;
  totalDuration?: number;
  sourceCoords: { lat: number; lng: number };
  destCoords: { lat: number; lng: number };
};

export function calculateSmartRoute(input: {
  source: string;
  destination: string;
}): Promise<SmartRouteRouteResponse> {
  return apiJson(
    "/smart-route/directions",
    jsonInit("POST", input),
    "Unable to calculate route.",
  );
}

export function analyzeSmartRoute<T = unknown>(input: {
  routePoints: SmartRoutePoint[];
}): Promise<{ flaggedComplaints: T[] }> {
  return apiJson(
    "/smart-route/analyze",
    jsonInit("POST", input),
    "Unable to analyze route.",
  );
}

export function summarizeSmartRoute(input: {
  source: string;
  destination: string;
  flaggedComplaints: unknown[];
  totalDistance: number;
  totalDuration: number;
}): Promise<{ summary?: string }> {
  return apiJson(
    "/smart-route/summarize",
    jsonInit("POST", input),
    "Unable to summarize route.",
  );
}
