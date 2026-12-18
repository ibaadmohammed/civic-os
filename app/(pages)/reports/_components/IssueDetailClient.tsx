
"use client";

import { useCallback, useEffect, useState } from "react";
import { useSession } from "next-auth/react";
import { toast } from "sonner";
import { useUpvoteMutation } from "@/hooks/useUpvoteMutation";
import { useAddCommentMutation } from "@/hooks/useAddCommentMutation";
import { useUpdateStatusMutation } from "@/hooks/useUpdateStatusMutation";
import { useVerifyFixMutation } from "@/hooks/useVerifyFixMutation";
import { useUIStore } from "@/app/_store/ui";
import { getStatusStyle, type ReportStatus } from "@/lib/ui/styleHelpers";
import {
  ArrowUp,
  CheckCircle2,
  XCircle,
  Clock,
  AlertTriangle,
  Send,
  Shield,
  ChevronDown,
  Upload,
  MessageSquare,
  AlertCircle,
  MapPin,
  Users,
  Camera,
  Maximize2,
  Share2,
  Flag,
  MessageCircle,
  ExternalLink,
} from "lucide-react";
import SingleMapClient from "@/app/(pages)/reports/_components/SingleMapClient";
import AuthorityAvatar from "@/components/ui/AuthorityAvatar";
import ReportTimeline from "@/app/(pages)/reports/_components/timeline/ReportTimeline";
import {
  getAllowedActions,
  MLA_ACTIONS,
  type MlaAction,
} from "@/lib/reports/permissions";

type TimelineEntry = {
  id: string;
  actorId: string | null;
  actorName: string;
  actorRole: string;
  action: string;
  note: string | null;
  createdAt: string;
};

type Comment = {
  id: string;
  content: string;
  isOfficial: boolean;
  createdAt: string;
  user: { id: string; name: string; role: string; photoUrl?: string | null };
};

type ReportImage = {
  id: string;
  isMain: boolean;
  url: string;
};

type Report = {
  id: string;
  title: string;
  description: string;
  category: string;
  status: string;
  areaName: string;
  mlaName: string | null;
  constituencyName: string | null;
  assignedMla?: {
    id: string;
    name: string;
    photoUrl: string | null;
    constituency: string | null;
    party: string | null;
  } | null;
  assignedAuthority?: {
    id: string;
    name: string;
    authorityBody: string | null;
    photoUrl?: string | null;
  } | null;
  assignedWing?: string | null;
  assignedZone?: string | null;
  routingConfidence?: string | null;
  latitude: number | null;
  longitude: number | null;
  createdById: string;
  assignedAuthorityId: string | null;
  assignedMlaId: string | null;
  reporterName?: string | null;
  citizenPhotoUrl: string | null;
  fixPhotoUrl: string | null;
  rejectionReason: string | null;
  upvoteCount: number;
  escalated: boolean;
  escalatedAt: string | null;
  dueAt: string | null;
  mlaInformedAt: string | null;
  mlaDueAt: string | null;
  mlaAcknowledgedAt: string | null;
  citizenVerified: boolean | null;
  createdAt: string;
  updatedAt: string;
  images: ReportImage[];
  timeline: TimelineEntry[];
  comments: Comment[];
  createdBy: { id: string; name: string; role: string; photoUrl?: string | null };
};

const STATUS_CONFIG: Record<string, { label: string }> = {
  REPORTED: { label: "Reported" },
  ASSIGNED: { label: "Assigned" },
  IN_PROGRESS: { label: "In Progress" },
  RESOLVED_PENDING_VERIFICATION: {
    label: "Resolved (Awaiting Citizen Approval)",
  },
  CONFIRMED_FIXED: { label: "Confirmed Fixed" },
  REOPENED: { label: "Reopened" },
  REJECTED: { label: "Rejected" },
};

const STATUS_ACTION_LABELS: Record<string, string> = {
  ASSIGNED: "Assign to me",
  IN_PROGRESS: "Mark In Progress",
  RESOLVED_PENDING_VERIFICATION: "Resolved (Upload fix photo)",
  REJECTED: "Reject",
};

const MLA_ACTION_LABELS: Record<MlaAction, string> = {
  ACKNOWLEDGE: "Acknowledge",
  FORWARD: "Forward to department",
  FOLLOW_UP: "Follow up",
};

function formatDate(dateStr: string) {
  return new Date(dateStr).toLocaleDateString("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function daysSince(dateStr: string) {
  return Math.floor(
    (Date.now() - new Date(dateStr).getTime()) / (1000 * 60 * 60 * 24)
  );
}

function fileToDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result as string);
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(file);
  });
}

function addPhotoFiles(
  e: React.ChangeEvent<HTMLInputElement>,
  setter: React.Dispatch<
    React.SetStateAction<{ file: File; preview: string }[]>
  >
) {
  const files = Array.from(e.target.files ?? []).slice(0, 4);
  if (files.length > 0) {
    setter((prev) =>
      [
        ...prev,
        ...files.map((f) => ({
          file: f,
          preview: URL.createObjectURL(f),
        })),
      ].slice(0, 4)
    );
  }
  e.target.value = "";
}

function removePhotoAt(
  index: number,
  setter: React.Dispatch<
    React.SetStateAction<{ file: File; preview: string }[]>
  >
) {
  setter((prev) => {
    const removed = prev[index];
    if (removed) URL.revokeObjectURL(removed.preview);
    return prev.filter((_, i) => i !== index);
  });
}

function clearPhotos(
  setter: React.Dispatch<
    React.SetStateAction<{ file: File; preview: string }[]>
  >
) {
  setter((prev) => {
    prev.forEach((p) => URL.revokeObjectURL(p.preview));
    return [];
  });
}

function PhotoPicker({
  photos,
  onAdd,
  onRemove,
  borderClass,
  textClass,
}: {
  photos: { file: File; preview: string }[];
  onAdd: (e: React.ChangeEvent<HTMLInputElement>) => void;
  onRemove: (index: number) => void;
  borderClass: string;
  textClass: string;
}) {
  return (
    <div>
      <label
        className={`flex cursor-pointer items-center justify-center gap-2 rounded-md border-2 border-dashed ${borderClass} p-3 transition-colors hover:opacity-80`}
      >
        <Camera size={14} className={textClass} />
        <span className={`text-xs font-bold ${textClass}`}>
          {photos.length > 0
            ? `${photos.length}/4 photos selected - add more`
            : "Add work photos (optional, max 4)"}
        </span>
        <input
          type="file"
          accept="image/*"
          multiple
          className="hidden"
          onChange={onAdd}
        />
      </label>
      {photos.length > 0 && (
        <div className="mt-2 flex gap-2 flex-wrap">
          {photos.map((p, i) => (
            <div key={p.preview} className="relative">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={p.preview}
                alt={`Work photo ${i + 1}`}
                className="h-14 w-14 rounded-md object-cover border border-slate-200 dark:border-gray-700"
              />
              <button
                type="button"
                onClick={() => onRemove(i)}
                className="absolute -right-1.5 -top-1.5 flex h-4 w-4 items-center justify-center rounded-full bg-red-500 text-white text-[9px] font-bold"
                aria-label="Remove photo"
              >
                ×
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export default function IssueDetailClient({
  initialReport,
  initialUserUpvoted,
}: {
  initialReport: Report;
  initialUserUpvoted: boolean;
}) {
  const { data: session } = useSession();
  const user = session?.user as any;

  const [report, setReport] = useState<Report>(initialReport);
  const [userUpvoted, setUserUpvoted] = useState(initialUserUpvoted);
  const [upvoteCount, setUpvoteCount] = useState(initialReport.upvoteCount);

  const { openLightbox } = useUIStore();

  const [selectedStatus, setSelectedStatus] = useState("");
  const [actionNote, setActionNote] = useState("");
  const [rejectionReason, setRejectionReason] = useState("");
  const [fixPhotoFile, setFixPhotoFile] = useState<File | null>(null);
  const [fixPhotoPreview, setFixPhotoPreview] = useState<string | null>(null);

  const [commentText, setCommentText] = useState("");
  const [comments, setComments] = useState<Comment[]>(initialReport.comments);

  const [mlaAction, setMlaAction] = useState<MlaAction | "">("");
  const [mlaNote, setMlaNote] = useState("");
  const [mlaEvidenceUrl, setMlaEvidenceUrl] = useState("");
  const [mlaPending, setMlaPending] = useState(false);
  const [disputePending, setDisputePending] = useState(false);

  const [workPhotos, setWorkPhotos] = useState<
    { file: File; preview: string }[]
  >([]);
  const [mlaPhotos, setMlaPhotos] = useState<
    { file: File; preview: string }[]
  >([]);

  const upvoteMutation = useUpvoteMutation(report.id);
  const addCommentMutation = useAddCommentMutation();
  const updateStatusMutation = useUpdateStatusMutation();
  const verifyFixMutation = useVerifyFixMutation();

  useEffect(() => {
    if (upvoteMutation.data) {
      setUpvoteCount(upvoteMutation.data.upvoteCount);
      setUserUpvoted(upvoteMutation.data.upvoted);
    }
  }, [upvoteMutation.data]);

  useEffect(() => {
    if (addCommentMutation.isSuccess) {
      refreshReport();
    }
  }, [addCommentMutation.isSuccess]);

  useEffect(() => {
    if (!fixPhotoFile) {
      setFixPhotoPreview(null);
      return;
    }

    const url = URL.createObjectURL(fixPhotoFile);
    setFixPhotoPreview(url);

    return () => URL.revokeObjectURL(url);
  }, [fixPhotoFile]);

  const refreshReport = useCallback(async () => {
    const res = await fetch(`/api/reports/${report.id}`);

    if (res.ok) {
      const data = await res.json();
      setReport(data.report);
      setComments(data.report.comments);
      setUpvoteCount(data.report.upvoteCount);
      setUserUpvoted(data.userUpvoted);
    }
  }, [report.id]);

  async function handleUpvote() {
    setUserUpvoted((prev) => !prev);
    setUpvoteCount((prev) => (userUpvoted ? prev - 1 : prev + 1));

    upvoteMutation.mutate();
  }

  useEffect(() => {
    if (upvoteMutation.isError) {
      setUpvoteCount(initialReport.upvoteCount);
      setUserUpvoted(initialUserUpvoted);
    }
  }, [
    upvoteMutation.isError,
    initialReport.upvoteCount,
    initialUserUpvoted,
  ]);

  async function handleStatusUpdate() {
    if (!selectedStatus) return;

    if (
      selectedStatus === "RESOLVED_PENDING_VERIFICATION" &&
      !fixPhotoFile
    ) {
      toast.error("Please upload a fix photo");
      return;
    }

    try {
      let fixPhotoUrl: string | null = null;

      if (
        selectedStatus === "RESOLVED_PENDING_VERIFICATION" &&
        fixPhotoFile
      ) {
        fixPhotoUrl = await fileToDataUrl(fixPhotoFile);
      }

      const workPhotoUrls = workPhotos.length
        ? await Promise.all(workPhotos.map((p) => fileToDataUrl(p.file)))
        : undefined;

      updateStatusMutation.mutate(
        {
          reportId: report.id,
          status: selectedStatus,
          note: actionNote || undefined,
          fixPhotoUrl: fixPhotoUrl || undefined,
          rejectionReason:
            selectedStatus === "REJECTED" ? rejectionReason : undefined,
          workPhotoUrls,
        },
        {
          onSuccess: () => {
            setSelectedStatus("");
            setActionNote("");
            setRejectionReason("");
            setFixPhotoFile(null);
            clearPhotos(setWorkPhotos);
            refreshReport();
          },
        }
      );
    } catch (err: any) {
      toast.error(err.message || "Failed to update status");
    }
  }

  async function handleVerify(verified: boolean) {
    verifyFixMutation.mutate(
      { reportId: report.id, verified },
      {
        onSuccess: () => {
          refreshReport();
        },
      }
    );
  }

  async function handleMlaAction() {
    if (!mlaAction || mlaPending) return;
    setMlaPending(true);
    try {
      const photoUrls = mlaPhotos.length
        ? await Promise.all(mlaPhotos.map((p) => fileToDataUrl(p.file)))
        : undefined;
      const res = await fetch(`/api/reports/${report.id}/mla-actions`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: mlaAction,
          note: mlaNote || undefined,
          evidenceUrl: mlaEvidenceUrl || undefined,
          photoUrls,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        toast.error(data.error || "Action failed");
        return;
      }
      setMlaAction("");
      setMlaNote("");
      setMlaEvidenceUrl("");
      clearPhotos(setMlaPhotos);
      refreshReport();
    } finally {
      setMlaPending(false);
    }
  }

  async function handleDispute() {
    if (disputePending) return;
    setDisputePending(true);
    try {
      const res = await fetch(`/api/reports/${report.id}/dispute`, {
        method: "POST",
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        toast.error(data.error || "Dispute failed");
        return;
      }
      toast.success("Rejection disputed - escalated to the MLA");
      refreshReport();
    } finally {
      setDisputePending(false);
    }
  }

  async function handleAddComment(e: React.FormEvent) {
    e.preventDefault();
    if (!commentText.trim()) return;

    addCommentMutation.mutate(
      { reportId: report.id, content: commentText },
      {
        onSuccess: () => {
          setCommentText("");
        },
      }
    );
  }

  const mainImage = report.images.find((x) => x.isMain);
  const mainSrc = mainImage ? mainImage.url : null;
  const statusConfig = STATUS_CONFIG[report.status] ?? {
    label: report.status,
  };
  const statusStyle = getStatusStyle(report.status as ReportStatus);
  const isReporter = user?.id === report.createdById;
  const allowedActions = getAllowedActions(user, report);
  const isPendingVerification =
    report.status === "RESOLVED_PENDING_VERIFICATION";
  const availableTransitions = allowedActions.statusTransitions.map((v) => ({
    value: v,
    label: STATUS_ACTION_LABELS[v] ?? v,
  }));
  const daysOpen = daysSince(report.createdAt);
  const isEscalated =
    report.escalated ||
    (daysOpen >= 30 &&
      !["CONFIRMED_FIXED", "REJECTED"].includes(report.status));
  const reporterDisplayName =
    report.reporterName?.trim() || report.createdBy.name;

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-gray-950 transition-colors">
      <header className="sticky top-0 z-10 border-b border-slate-200 dark:border-gray-700 bg-white dark:bg-gray-900 transition-colors">
        <div className="max-w-7xl mx-auto px-4 lg:px-6 py-3 lg:py-4 flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex items-start gap-3 min-w-0 flex-1">
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-2 mb-0.5 flex-wrap">
                <span className="text-[10px] font-bold text-slate-400 dark:text-gray-500 uppercase tracking-wider">
                  {report.id.slice(0, 8).toUpperCase()}
                </span>

                <span className="w-1 h-1 bg-slate-300 dark:bg-gray-600 rounded-full" />

                <span className="text-[10px] font-bold text-green-600 dark:text-green-400 uppercase tracking-wider">
                  {report.category.replaceAll("_", " ")}
                </span>

                {report.areaName && (
                  <>
                    <span className="w-1 h-1 bg-slate-300 dark:bg-gray-600 rounded-full" />
                    <span className="text-[10px] font-bold text-slate-400 dark:text-gray-500 uppercase tracking-wider flex items-center gap-1">
                      <MapPin size={10} /> {report.areaName}
                    </span>
                  </>
                )}
              </div>

              <h1 className="text-sm lg:text-base font-bold text-slate-900 dark:text-gray-100 leading-tight line-clamp-2 lg:truncate lg:max-w-lg">
                {report.title}
              </h1>
            </div>
          </div>

          <div className="flex items-center gap-2 lg:gap-3 flex-shrink-0 flex-wrap">
            <button
              onClick={handleUpvote}
              disabled={upvoteMutation.isPending}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-md border text-sm font-bold transition-all ${
                userUpvoted
                  ? "bg-green-50 dark:bg-green-950/40 border-green-300 dark:border-green-800 text-green-600 dark:text-green-300"
                  : "bg-white dark:bg-gray-800 border-slate-200 dark:border-gray-700 text-slate-500 dark:text-gray-300 hover:border-green-300"
              } ${upvoteMutation.isPending ? "opacity-70 cursor-wait" : ""}`}
            >
              <ArrowUp
                className={`h-4 w-4 ${
                  upvoteMutation.isPending ? "animate-pulse" : ""
                }`}
              />
              {upvoteCount}
            </button>

            <div
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-md text-[10px] font-bold uppercase tracking-wider border"
              style={statusStyle}
            >
              <Clock size={11} />
              {statusConfig.label}
            </div>

            {isEscalated && (
              <div className="flex items-center gap-1.5 px-3 py-1.5 bg-red-100 dark:bg-red-950/50 text-red-700 dark:text-red-300 rounded-md text-[10px] font-bold uppercase tracking-wider border border-red-200 dark:border-red-900">
                <AlertCircle size={11} /> Escalated · {daysOpen}d
              </div>
            )}
          </div>
        </div>
      </header>

      <div className="max-w-7xl mx-auto px-4 lg:px-6 py-4 lg:py-6 overflow-x-hidden">
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="lg:col-span-2 space-y-6">
            {mainSrc && (
              <div className="bg-white dark:bg-gray-900 border border-slate-200 dark:border-gray-700 rounded-md overflow-hidden">
                <div
                  className="aspect-video relative group cursor-pointer"
                  onClick={() => mainSrc && openLightbox(mainSrc)}
                >
                  <img
                    src={mainSrc}
                    alt="Before - Citizen's Report"
                    className="w-full h-full object-cover"
                  />

                  <div className="absolute bottom-4 right-4 flex gap-2">
                    <button
                      className="p-2 bg-white/90 dark:bg-gray-800/90 backdrop-blur rounded-md text-slate-700 dark:text-gray-200 hover:text-green-600 transition-colors"
                      onClick={(e) => {
                        e.stopPropagation();
                        if (mainSrc) openLightbox(mainSrc);
                      }}
                    >
                      <Maximize2 size={18} />
                    </button>

                    <button className="p-2 bg-white/90 dark:bg-gray-800/90 backdrop-blur rounded-md text-slate-700 dark:text-gray-200 hover:text-green-600 transition-colors">
                      <Camera size={18} />
                    </button>
                  </div>
                </div>

                <div className="p-4 bg-slate-50 dark:bg-gray-800 border-t border-slate-100 dark:border-gray-700 flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <div className="w-8 h-8 rounded-full bg-green-100 dark:bg-green-950 flex items-center justify-center text-green-600 dark:text-green-300 font-bold text-sm overflow-hidden">
                      {report.createdBy.photoUrl ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={report.createdBy.photoUrl}
                          alt={reporterDisplayName}
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        reporterDisplayName.charAt(0)
                      )}
                    </div>

                    <div>
                      <p className="text-xs font-bold text-slate-900 dark:text-gray-100">
                        {reporterDisplayName}
                      </p>
                      <p className="text-[10px] text-slate-500 dark:text-gray-400">
                        {formatDate(report.createdAt)}
                      </p>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {report.fixPhotoUrl && (
              <div className="bg-white dark:bg-gray-900 border border-green-200 dark:border-green-900 rounded-md overflow-hidden">
                <div className="px-5 py-3 bg-green-50 dark:bg-green-950/40 border-b border-green-100 dark:border-green-900 flex items-center gap-2">
                  <CheckCircle2 size={16} className="text-green-600 dark:text-green-400" />
                  <span className="text-xs font-bold text-green-700 dark:text-green-300">
                    After - Authority's Fix (Proof of Work)
                  </span>
                </div>

                <div
                  className="aspect-video cursor-pointer"
                  onClick={() =>
                    report.fixPhotoUrl && openLightbox(report.fixPhotoUrl)
                  }
                >
                  <img
                    src={report.fixPhotoUrl}
                    alt="After fix"
                    className="w-full h-full object-cover"
                  />
                </div>
              </div>
            )}

            {report.status === "REJECTED" && report.rejectionReason && (
              <div className="bg-red-50 dark:bg-red-950/30 border border-red-200 dark:border-red-900 rounded-md p-5">
                <p className="text-xs font-bold text-red-600 dark:text-red-300 mb-1">
                  Rejection Reason (Public)
                </p>
                <p className="text-sm text-red-800 dark:text-red-200">
                  {report.rejectionReason}
                </p>
              </div>
            )}

            <div className="bg-white dark:bg-gray-900 border border-slate-200 dark:border-gray-700 rounded-md p-6">
              <h3 className="text-[10px] font-bold text-slate-400 dark:text-gray-500 uppercase tracking-wider mb-4 flex items-center gap-2">
                <MessageCircle size={14} /> Citizen Testimony
              </h3>

              <p className="text-slate-700 dark:text-gray-300 leading-relaxed text-sm italic border-l-4 border-green-200 dark:border-green-800 pl-4 py-1">
                &ldquo;{report.description}&rdquo;
              </p>
            </div>

            {isPendingVerification && isReporter && (
              <div className="bg-purple-50 dark:bg-purple-950/30 border border-purple-200 dark:border-purple-900 rounded-md p-6">
                <h2 className="text-base font-bold text-purple-900 dark:text-purple-200 mb-2">
                  Your Approval Required - Verify the Fix
                </h2>

                <p className="text-sm text-purple-700 dark:text-purple-300 mb-5 leading-relaxed">
                  The authority has marked this issue as resolved and uploaded a fix photo. Is the fix satisfactory?
                </p>

                <div className="flex gap-3 flex-wrap">
                  <button
                    onClick={() => handleVerify(true)}
                    disabled={verifyFixMutation.isPending}
                    className="flex items-center gap-2 px-8 py-4 bg-green-600 text-white text-sm font-bold rounded-md shadow-sm disabled:opacity-50 disabled:cursor-wait"
                  >
                    <CheckCircle2 size={16} />
                    {verifyFixMutation.isPending
                      ? "Confirming..."
                      : "Confirmed Fixed"}
                  </button>

                  <button
                    onClick={() => handleVerify(false)}
                    disabled={verifyFixMutation.isPending}
                    className="flex items-center gap-2 px-8 py-4 bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900 text-red-600 dark:text-red-300 text-sm font-bold rounded-md disabled:opacity-50 disabled:cursor-wait"
                  >
                    <XCircle size={16} />
                    {verifyFixMutation.isPending
                      ? "Processing..."
                      : "Still Broken"}
                  </button>
                </div>
              </div>
            )}

            <ReportTimeline
              report={report}
              events={report.timeline}
              authorities={{
                department: report.assignedAuthority ?? null,
                mla:
                  report.assignedMla ??
                  (report.mlaName
                    ? {
                        name: report.mlaName,
                        photoUrl: null,
                        constituency: report.constituencyName,
                      }
                    : null),
              }}
            />
          </div>

          <div className="space-y-5">
            <div className="bg-white dark:bg-gray-900 border border-slate-200 dark:border-gray-700 rounded-md overflow-hidden">
              <div className="h-44 bg-slate-100 dark:bg-gray-800 relative">
                {report.latitude && report.longitude ? (
                  <SingleMapClient
                    lat={report.latitude}
                    lng={report.longitude}
                    category={report.category}
                  />
                ) : (
                  <div className="absolute inset-0 flex items-center justify-center text-xs font-bold text-slate-400 dark:text-gray-500">
                    No coordinates available
                  </div>
                )}

                <div className="absolute bottom-3 right-3 pointer-events-none z-10">
                  <button className="p-2 bg-white/90 dark:bg-gray-800/90 backdrop-blur rounded-md text-slate-700 dark:text-gray-200 hover:text-green-600 transition-colors pointer-events-auto">
                    <ExternalLink size={15} />
                  </button>
                </div>
              </div>

              <div className="p-4 space-y-3">
                <div className="flex items-center gap-3">
                  <div className="w-8 h-8 bg-slate-100 dark:bg-gray-800 rounded-md flex items-center justify-center text-slate-500 dark:text-gray-400">
                    <MapPin size={15} />
                  </div>

                  <div>
                    <p className="text-[9px] font-bold text-slate-400 dark:text-gray-500 uppercase tracking-wider">
                      Area
                    </p>
                    <p className="text-xs font-bold text-slate-900 dark:text-gray-100">
                      {report.areaName}
                    </p>
                  </div>
                </div>

                {report.constituencyName && (
                  <div className="flex items-center gap-3">
                    <div className="w-8 h-8 bg-slate-100 dark:bg-gray-800 rounded-md flex items-center justify-center text-slate-500 dark:text-gray-400">
                      <Users size={15} />
                    </div>

                    <div>
                      <p className="text-[9px] font-bold text-slate-400 dark:text-gray-500 uppercase tracking-wider">
                        Constituency
                      </p>
                      <p className="text-xs font-bold text-slate-900 dark:text-gray-100">
                        {report.constituencyName}
                      </p>
                    </div>
                  </div>
                )}
              </div>
            </div>

            {(report.assignedAuthority || report.mlaName) && (
              <div className="bg-white dark:bg-gray-900 border border-slate-200 dark:border-gray-700 rounded-md p-5">
                <h3 className="text-[10px] font-bold text-slate-400 dark:text-gray-500 uppercase tracking-wider mb-4">
                  Assigned Authority
                </h3>

                {report.assignedAuthority && (
                  <div className="flex items-center gap-3 mb-4">
                    <AuthorityAvatar
                      name={report.assignedAuthority.name}
                      src={report.assignedAuthority.photoUrl ?? null}
                      size={44}
                    />

                    <div className="min-w-0">
                      <h4 className="text-sm font-bold text-slate-900 dark:text-gray-100 leading-tight line-clamp-1">
                        {report.assignedAuthority.name}
                      </h4>

                      <p className="text-[10px] text-slate-500 dark:text-gray-400 font-medium">
                        {[
                          report.assignedWing,
                          report.assignedZone ? `Zone ${report.assignedZone}` : null,
                        ]
                          .filter(Boolean)
                          .join(" · ") || "Department"}
                      </p>
                    </div>
                  </div>
                )}

                {report.mlaName && (
                  <div className="flex items-center gap-3">
                    <div className="w-11 h-11 bg-green-600 rounded-md overflow-hidden flex items-center justify-center text-white text-lg font-bold shrink-0">
                      {report.assignedMla?.photoUrl ? (
                        <img
                          src={report.assignedMla.photoUrl}
                          alt={report.mlaName}
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        report.mlaName.charAt(0)
                      )}
                    </div>

                    <div className="min-w-0">
                      <p className="text-[9px] font-bold text-slate-400 dark:text-gray-500 uppercase tracking-wider">
                        MLA
                      </p>
                      <h4 className="text-sm font-bold text-slate-900 dark:text-gray-100 leading-tight line-clamp-1">
                        {report.mlaName}
                      </h4>

                      <p className="text-[10px] text-slate-500 dark:text-gray-400 font-medium">
                        {report.constituencyName ?? "Constituency"}
                      </p>
                    </div>
                  </div>
                )}
              </div>
            )}

            {allowedActions.canUpdateStatus && (
              <div className="bg-green-50 dark:bg-green-950/30 border border-green-200 dark:border-green-900 rounded-md p-5">
                <div className="flex items-center gap-2 mb-4">
                  <Shield size={16} className="text-green-600 dark:text-green-400" />

                  <h3 className="text-sm font-bold text-green-900 dark:text-green-200">
                    Authority Actions
                  </h3>
                </div>

                <div className="space-y-3">
                  <div className="relative">
                    <select
                      className="w-full h-10 appearance-none rounded-md border border-green-200 dark:border-green-900 bg-white dark:bg-gray-800 text-slate-900 dark:text-gray-100 px-3 pr-10 text-sm outline-none focus:border-green-500 focus:ring-1 focus:ring-green-200 dark:focus:ring-green-900"
                      value={selectedStatus}
                      onChange={(e) => setSelectedStatus(e.target.value)}
                    >
                      <option value="">- Select action -</option>

                      {availableTransitions.map((opt) => (
                        <option key={opt.value} value={opt.value}>
                          {opt.label}
                        </option>
                      ))}
                    </select>

                    <ChevronDown className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400 dark:text-gray-500" />
                  </div>

                  {selectedStatus ===
                    "RESOLVED_PENDING_VERIFICATION" && (
                    <label className="block rounded-md border-2 border-dashed border-green-200 dark:border-green-900 p-3 bg-green-50/50 dark:bg-green-950/30">
                      <span className="flex items-center gap-1 font-bold text-green-700 dark:text-green-300 text-xs mb-1">
                        <Upload size={13} /> Fix Photo (required)
                      </span>

                      <input
                        type="file"
                        accept="image/*"
                        onChange={(e) =>
                          setFixPhotoFile(e.target.files?.[0] ?? null)
                        }
                        className="w-full rounded-md border border-green-200 dark:border-green-900 bg-white dark:bg-gray-800 text-slate-700 dark:text-gray-200 px-2 py-1.5 text-sm file:mr-3 file:rounded file:border-0 file:bg-green-100 dark:file:bg-green-950 file:px-2 file:py-1 file:text-green-700 dark:file:text-green-300"
                      />

                      {fixPhotoPreview && (
                        <div className="mt-2 overflow-hidden rounded-md">
                          <img
                            src={fixPhotoPreview}
                            alt="Fix preview"
                            className="h-32 w-full object-cover"
                          />
                        </div>
                      )}
                    </label>
                  )}

                  {selectedStatus === "REJECTED" && (
                    <textarea
                      className="w-full min-h-[70px] rounded-md border border-green-200 dark:border-green-900 bg-white dark:bg-gray-800 text-slate-900 dark:text-gray-100 px-3 py-2 text-sm outline-none focus:border-green-500 placeholder:text-slate-400 dark:placeholder:text-gray-500"
                      value={rejectionReason}
                      onChange={(e) => setRejectionReason(e.target.value)}
                      placeholder="Reason for rejection (will be public)..."
                    />
                  )}

                  <input
                    className="w-full h-9 rounded-md border border-green-200 dark:border-green-900 bg-white dark:bg-gray-800 text-slate-900 dark:text-gray-100 px-3 text-sm outline-none focus:border-green-500 placeholder:text-slate-400 dark:placeholder:text-gray-500"
                    value={actionNote}
                    onChange={(e) => setActionNote(e.target.value)}
                    placeholder="Optional note..."
                  />

                  <PhotoPicker
                    photos={workPhotos}
                    onAdd={(e) => addPhotoFiles(e, setWorkPhotos)}
                    onRemove={(i) => removePhotoAt(i, setWorkPhotos)}
                    borderClass="border-green-200 dark:border-green-900"
                    textClass="text-green-700 dark:text-green-300"
                  />

                  {updateStatusMutation.isError && (
                    <p className="text-xs text-red-600 dark:text-red-400 font-medium">
                      {updateStatusMutation.error instanceof Error
                        ? updateStatusMutation.error.message
                        : "Failed to update status"}
                    </p>
                  )}

                  <button
                    onClick={handleStatusUpdate}
                    disabled={
                      !selectedStatus || updateStatusMutation.isPending
                    }
                    className="w-full h-10 bg-green-600 hover:bg-green-700 text-white text-sm font-bold rounded-md transition-colors disabled:opacity-50 disabled:cursor-wait"
                  >
                    {updateStatusMutation.isPending
                      ? "Updating..."
                      : "Submit Update"}
                  </button>
                </div>
              </div>
            )}

            {allowedActions.canMlaAction && (
              <div className="bg-violet-50 dark:bg-violet-950/30 border border-violet-200 dark:border-violet-900 rounded-md p-5">
                <div className="flex items-center gap-2 mb-4">
                  <Users size={16} className="text-violet-600 dark:text-violet-400" />
                  <h3 className="text-sm font-bold text-violet-900 dark:text-violet-200">
                    MLA Actions
                  </h3>
                </div>

                <div className="space-y-3">
                  <div className="relative">
                    <select
                      className="w-full h-10 appearance-none rounded-md border border-violet-200 dark:border-violet-900 bg-white dark:bg-gray-800 text-slate-900 dark:text-gray-100 px-3 pr-10 text-sm outline-none focus:border-violet-500 focus:ring-1 focus:ring-violet-200 dark:focus:ring-violet-900"
                      value={mlaAction}
                      onChange={(e) => setMlaAction(e.target.value as MlaAction | "")}
                    >
                      <option value="">- Select action -</option>
                      {MLA_ACTIONS.map((a) => (
                        <option key={a} value={a}>
                          {MLA_ACTION_LABELS[a]}
                        </option>
                      ))}
                    </select>
                    <ChevronDown className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400 dark:text-gray-500" />
                  </div>

                  <textarea
                    className="w-full min-h-[70px] rounded-md border border-violet-200 dark:border-violet-900 bg-white dark:bg-gray-800 text-slate-900 dark:text-gray-100 px-3 py-2 text-sm outline-none focus:border-violet-500 placeholder:text-slate-400 dark:placeholder:text-gray-500"
                    value={mlaNote}
                    onChange={(e) => setMlaNote(e.target.value)}
                    placeholder="Note for the record (optional)..."
                  />

                  <input
                    className="w-full h-9 rounded-md border border-violet-200 dark:border-violet-900 bg-white dark:bg-gray-800 text-slate-900 dark:text-gray-100 px-3 text-sm outline-none focus:border-violet-500 placeholder:text-slate-400 dark:placeholder:text-gray-500"
                    value={mlaEvidenceUrl}
                    onChange={(e) => setMlaEvidenceUrl(e.target.value)}
                    placeholder="Evidence link (optional)..."
                  />

                  <PhotoPicker
                    photos={mlaPhotos}
                    onAdd={(e) => addPhotoFiles(e, setMlaPhotos)}
                    onRemove={(i) => removePhotoAt(i, setMlaPhotos)}
                    borderClass="border-violet-200 dark:border-violet-900"
                    textClass="text-violet-700 dark:text-violet-300"
                  />

                  <button
                    onClick={handleMlaAction}
                    disabled={!mlaAction || mlaPending}
                    className="w-full h-10 bg-violet-600 hover:bg-violet-700 text-white text-sm font-bold rounded-md transition-colors disabled:opacity-50 disabled:cursor-wait"
                  >
                    {mlaPending ? "Submitting..." : "Submit MLA Action"}
                  </button>
                </div>
              </div>
            )}

            {isReporter && report.status === "REJECTED" && !report.escalated && (
              <div className="bg-red-50 dark:bg-red-950/30 border border-red-200 dark:border-red-900 rounded-md p-5">
                <h3 className="text-sm font-bold text-red-900 dark:text-red-200 mb-1">
                  Dispute this rejection
                </h3>
                <p className="text-xs text-red-700 dark:text-red-300 mb-3">
                  Escalate this report to your MLA immediately.
                </p>
                <button
                  onClick={handleDispute}
                  disabled={disputePending}
                  className="w-full h-10 bg-red-600 hover:bg-red-700 text-white text-sm font-bold rounded-md transition-colors disabled:opacity-50 disabled:cursor-wait"
                >
                  {disputePending ? "Escalating..." : "Dispute rejection"}
                </button>
              </div>
            )}

            <div className="bg-slate-900 dark:bg-gray-900 border border-transparent dark:border-gray-700 rounded-md p-5 text-white">
              <h3 className="text-[10px] font-bold text-slate-400 dark:text-gray-500 uppercase tracking-wider mb-4">
                Actions
              </h3>

              <div className="space-y-2">
                <button className="w-full py-2.5 bg-green-600 text-white font-bold text-xs rounded-md flex items-center justify-center gap-2 hover:opacity-90 transition-all">
                  <Share2 size={15} /> Share Report
                </button>

                <button className="w-full py-2.5 bg-white/10 hover:bg-white/20 text-white font-bold text-xs rounded-md transition-all flex items-center justify-center gap-2">
                  <Flag size={15} /> Report Error
                </button>

                <button className="w-full py-2.5 bg-red-500/20 hover:bg-red-500/30 text-red-400 font-bold text-xs rounded-md transition-all flex items-center justify-center gap-2 border border-red-500/20">
                  <AlertTriangle size={15} /> Escalate Issue
                </button>
              </div>
            </div>

            <div className="bg-white dark:bg-gray-900 border border-slate-200 dark:border-gray-700 rounded-md p-5">
              <div className="flex items-center justify-between mb-4">
                <h3 className="text-[10px] font-bold text-slate-400 dark:text-gray-500 uppercase tracking-wider flex items-center gap-2">
                  <MessageSquare size={13} /> Comments
                </h3>

                <span className="text-[10px] font-bold text-slate-400 dark:text-gray-500">
                  {comments.length}
                </span>
              </div>

              {comments.length > 0 && (
                <div className="space-y-3 mb-4">
                  {comments.map((c) => {
                    const isPending = c.id.startsWith("temp-");

                    return (
                      <div
                        key={c.id}
                        className={`rounded-md border px-3 py-2.5 ${
                          c.isOfficial
                            ? "border-green-200 dark:border-green-900 bg-green-50 dark:bg-green-950/40"
                            : isPending
                              ? "border-green-200 dark:border-green-900 bg-green-50/50 dark:bg-green-950/30 opacity-70"
                              : "border-slate-100 dark:border-gray-700 bg-slate-50 dark:bg-gray-800"
                        }`}
                      >
                        <div className="flex items-center gap-2 mb-1 flex-wrap">
                          <span className="w-6 h-6 rounded-full bg-green-100 dark:bg-green-950 flex items-center justify-center text-green-700 dark:text-green-300 text-[10px] font-bold overflow-hidden shrink-0">
                            {c.user.photoUrl ? (
                              // eslint-disable-next-line @next/next/no-img-element
                              <img
                                src={c.user.photoUrl}
                                alt={c.user.name}
                                className="w-full h-full object-cover"
                              />
                            ) : (
                              c.user.name.charAt(0)
                            )}
                          </span>
                          <span className="text-xs font-bold text-slate-900 dark:text-gray-100">
                            {c.user.name}
                          </span>

                          {c.isOfficial && (
                            <span className="text-[9px] font-bold px-1.5 py-0.5 bg-green-100 dark:bg-green-950 text-green-700 dark:text-green-300 rounded border border-green-200 dark:border-green-900">
                              Official
                            </span>
                          )}

                          {isPending && (
                            <span className="text-[9px] font-bold px-1.5 py-0.5 bg-green-100 dark:bg-green-950 text-green-700 dark:text-green-300 rounded border border-green-200 dark:border-green-900 animate-pulse">
                              Sending...
                            </span>
                          )}

                          <span className="text-[9px] text-slate-400 dark:text-gray-500">
                            {formatDate(c.createdAt)}
                          </span>
                        </div>

                        <p className="text-xs text-slate-600 dark:text-gray-300 leading-relaxed">
                          {c.content}
                        </p>
                      </div>
                    );
                  })}
                </div>
              )}

              {comments.length === 0 && (
                <p className="text-xs text-slate-400 dark:text-gray-500 mb-4">
                  No comments yet. Be the first.
                </p>
              )}

              {user && (
                <form onSubmit={handleAddComment} className="flex gap-2">
                  <input
                    className="flex-1 h-9 bg-slate-50 dark:bg-gray-800 border border-slate-200 dark:border-gray-700 text-slate-900 dark:text-gray-100 rounded-md px-3 text-xs font-medium outline-none focus:border-green-400 transition-colors placeholder:text-slate-400 dark:placeholder:text-gray-500"
                    placeholder="Add a comment..."
                    value={commentText}
                    onChange={(e) => setCommentText(e.target.value)}
                  />

                  <button
                    type="submit"
                    disabled={
                      addCommentMutation.isPending || !commentText.trim()
                    }
                    className="w-9 h-9 bg-green-600 text-white rounded-md flex items-center justify-center disabled:opacity-50 disabled:cursor-wait"
                  >
                    <Send
                      size={14}
                      className={
                        addCommentMutation.isPending ? "animate-pulse" : ""
                      }
                    />
                  </button>
                </form>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
