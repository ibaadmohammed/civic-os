
"use client";

import { useCallback, useEffect, useState } from "react";
import { useSession } from "next-auth/react";
import { toast } from "sonner";
import { useUpvoteMutation } from "@/hooks/useUpvoteMutation";
import { useAddCommentMutation } from "@/hooks/useAddCommentMutation";
import { useUpdateStatusMutation } from "@/hooks/useUpdateStatusMutation";
import { useVerifyFixMutation } from "@/hooks/useVerifyFixMutation";
import { useUIStore } from "@/app/_store/ui";
import { getStatusStyle, type ReportStatus } from "@/lib/styleHelpers";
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
  History,
  FileText,
  Camera,
  Maximize2,
  Share2,
  Flag,
  HardHat,
  Wrench,
  CheckCircle,
  MessageCircle,
  ExternalLink,
  X,
} from "lucide-react";
import SingleMapClient from "@/app/(pages)/reports/_components/SingleMapClient";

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
  user: { id: string; name: string; role: string };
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
  latitude: number | null;
  longitude: number | null;
  createdById: string;
  reporterName?: string | null;
  citizenPhotoUrl: string | null;
  fixPhotoUrl: string | null;
  rejectionReason: string | null;
  upvoteCount: number;
  escalated: boolean;
  citizenVerified: boolean | null;
  createdAt: string;
  updatedAt: string;
  images: ReportImage[];
  timeline: TimelineEntry[];
  comments: Comment[];
  createdBy: { id: string; name: string; role: string };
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

const STATUS_OPTIONS_FOR_AUTHORITY: Record<
  string,
  { value: string; label: string }[]
> = {
  REPORTED: [
    { value: "ASSIGNED", label: "Assign to me" },
    { value: "REJECTED", label: "Reject" },
  ],
  ASSIGNED: [
    { value: "IN_PROGRESS", label: "Mark In Progress" },
    {
      value: "RESOLVED_PENDING_VERIFICATION",
      label: "Resolved (Upload fix photo)",
    },
    { value: "REJECTED", label: "Reject" },
  ],
  IN_PROGRESS: [
    {
      value: "RESOLVED_PENDING_VERIFICATION",
      label: "Resolved (Upload fix photo)",
    },
    { value: "REJECTED", label: "Reject" },
  ],
  REOPENED: [
    { value: "IN_PROGRESS", label: "Mark In Progress" },
    {
      value: "RESOLVED_PENDING_VERIFICATION",
      label: "Resolved (Upload fix photo)",
    },
    { value: "REJECTED", label: "Reject" },
  ],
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

function getTimelineIcon(role: string, action: string) {
  if (action.includes("report") || role === "CITIZEN")
    return <FileText size={12} />;
  if (action.includes("assignment") || action.includes("ASSIGN"))
    return <HardHat size={12} />;
  if (action.includes("status") || role === "AUTHORITY")
    return <Wrench size={12} />;
  return <CheckCircle size={12} />;
}

function getTimelineColors(role: string) {
  if (role === "CITIZEN") {
    return {
      dot: "bg-green-500",
      badge: "text-green-600 dark:text-green-300 border-green-200 dark:border-green-800",
    };
  }

  if (role === "SYSTEM") {
    return {
      dot: "bg-slate-500",
      badge: "text-slate-600 dark:text-gray-300 border-slate-200 dark:border-gray-600",
    };
  }

  if (role === "AUTHORITY") {
    return {
      dot: "bg-amber-500",
      badge: "text-amber-600 dark:text-amber-300 border-amber-200 dark:border-amber-800",
    };
  }

  return {
    dot: "bg-green-600",
    badge: "text-green-600 dark:text-green-300 border-green-200 dark:border-green-800",
  };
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

  const { lightboxImage, openLightbox, closeLightbox } = useUIStore();

  const [selectedStatus, setSelectedStatus] = useState("");
  const [actionNote, setActionNote] = useState("");
  const [rejectionReason, setRejectionReason] = useState("");
  const [fixPhotoFile, setFixPhotoFile] = useState<File | null>(null);
  const [fixPhotoPreview, setFixPhotoPreview] = useState<string | null>(null);

  const [commentText, setCommentText] = useState("");
  const [comments, setComments] = useState<Comment[]>(initialReport.comments);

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
        const buf = await fixPhotoFile.arrayBuffer();
        const base64 = Buffer.from(buf).toString("base64");
        fixPhotoUrl = `data:${fixPhotoFile.type};base64,${base64}`;
      }

      updateStatusMutation.mutate(
        {
          reportId: report.id,
          status: selectedStatus,
          note: actionNote || undefined,
          fixPhotoUrl: fixPhotoUrl || undefined,
          rejectionReason:
            selectedStatus === "REJECTED" ? rejectionReason : undefined,
        },
        {
          onSuccess: () => {
            setSelectedStatus("");
            setActionNote("");
            setRejectionReason("");
            setFixPhotoFile(null);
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
  const isAuthority = user?.role === "AUTHORITY";
  const isPendingVerification =
    report.status === "RESOLVED_PENDING_VERIFICATION";
  const availableTransitions = STATUS_OPTIONS_FOR_AUTHORITY[report.status] ?? [];
  const daysOpen = daysSince(report.createdAt);
  const isEscalated =
    report.escalated ||
    (daysOpen >= 30 &&
      !["CONFIRMED_FIXED", "REJECTED"].includes(report.status));
  const reporterDisplayName =
    report.reporterName?.trim() || report.createdBy.name;

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-gray-950 transition-colors">
      {lightboxImage && (
        <div
          className="fixed inset-0 bg-black/90 z-50 flex items-center justify-center p-4"
          onClick={closeLightbox}
        >
          <button
            className="absolute top-4 right-4 text-white p-2 hover:bg-white/20 rounded-full transition-all"
            onClick={closeLightbox}
          >
            <X size={24} />
          </button>

          <img
            src={lightboxImage}
            alt="Full size"
            className="max-w-full max-h-[90vh] object-contain"
            onClick={(e) => e.stopPropagation()}
          />
        </div>
      )}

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
                    <div className="w-8 h-8 rounded-full bg-green-100 dark:bg-green-950 flex items-center justify-center text-green-600 dark:text-green-300 font-bold text-sm">
                      {reporterDisplayName.charAt(0)}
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

            {report.images.length > 0 && (
              <div className="bg-white dark:bg-gray-900 border border-slate-200 dark:border-gray-700 rounded-md p-6">
                <h3 className="text-[10px] font-bold text-slate-400 dark:text-gray-500 uppercase tracking-wider mb-4 flex items-center gap-2">
                  <Camera size={14} /> All Photos
                </h3>

                <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
                  {report.images.map((img) => (
                    <div
                      key={img.id}
                      className="aspect-square rounded-md overflow-hidden border border-slate-200 dark:border-gray-700 cursor-pointer hover:scale-105 transition-transform"
                      onClick={() => openLightbox(img.url)}
                    >
                      <img
                        src={img.url}
                        alt=""
                        className="w-full h-full object-cover"
                      />
                    </div>
                  ))}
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

            <div className="bg-white dark:bg-gray-900 border border-slate-200 dark:border-gray-700 rounded-md p-6">
              <div className="flex items-center justify-between mb-6">
                <h3 className="text-[10px] font-bold text-slate-400 dark:text-gray-500 uppercase tracking-wider flex items-center gap-2">
                  <History size={14} /> Audit Trail
                </h3>

                <div className="flex items-center gap-1.5 text-[10px] font-bold text-green-600 dark:text-green-400 uppercase tracking-wider">
                  <div className="w-1.5 h-1.5 bg-green-600 rounded-full animate-pulse" />
                  Live
                </div>
              </div>

              {report.timeline.length === 0 ? (
                <p className="text-sm text-slate-400 dark:text-gray-500">
                  No timeline entries yet.
                </p>
              ) : (
                <div className="space-y-5 relative before:absolute before:left-[11px] before:top-2 before:bottom-2 before:w-0.5 before:bg-slate-100 dark:before:bg-gray-700">
                  {report.timeline.map((entry, i) => {
                    const isLatest = i === report.timeline.length - 1;
                    const colors = getTimelineColors(entry.actorRole);

                    return (
                      <div key={entry.id} className="relative pl-8">
                        <div
                          className={`absolute left-0 top-1 w-6 h-6 rounded-md border-2 border-white dark:border-gray-900 flex items-center justify-center text-white z-10 ${colors.dot}`}
                        >
                          {getTimelineIcon(entry.actorRole, entry.action)}
                        </div>

                        <div
                          className={`p-4 rounded-md border transition-all ${
                            isLatest
                              ? "bg-green-50 dark:bg-green-950/40 border-green-200 dark:border-green-900"
                              : "bg-slate-50 dark:bg-gray-800 border-transparent dark:border-gray-700"
                          }`}
                        >
                          <div className="flex items-center justify-between mb-1 flex-wrap gap-2">
                            <div className="flex items-center gap-2">
                              <span className="text-xs font-bold text-slate-900 dark:text-gray-100">
                                {entry.actorName}
                              </span>

                              <span
                                className={`text-[8px] font-bold uppercase tracking-widest px-1.5 py-0.5 rounded border bg-white dark:bg-gray-800 ${colors.badge}`}
                              >
                                {entry.actorRole}
                              </span>
                            </div>

                            <span className="text-[9px] text-slate-400 dark:text-gray-500 font-medium">
                              {formatDate(entry.createdAt)}
                            </span>
                          </div>

                          <p
                            className={`text-xs leading-relaxed ${
                              isLatest
                                ? "text-slate-900 dark:text-gray-100 font-medium"
                                : "text-slate-500 dark:text-gray-400"
                            }`}
                          >
                            {entry.note ||
                              entry.action.replace(/_/g, " ")}
                          </p>

                          {entry.action === "STATUS_CHANGED" &&
                            entry.note?.includes(
                              "Repair work in progress"
                            ) && (
                              <div
                                className="mt-3 rounded-md overflow-hidden border border-green-100 dark:border-green-900 max-w-sm cursor-pointer"
                                onClick={() =>
                                  openLightbox(
                                    "/reports/under_working_in_progress.png"
                                  )
                                }
                              >
                                <img
                                  src="/reports/under_working_in_progress.png"
                                  alt="Work in progress"
                                  className="w-full h-32 object-cover"
                                />

                                <div className="px-3 py-1.5 bg-green-50 dark:bg-green-950/50 text-[10px] font-bold text-green-600 dark:text-green-300 flex items-center gap-1.5">
                                  <Camera size={10} /> Work In Progress Photo
                                </div>
                              </div>
                            )}

                          {((entry.action === "CITIZEN_VERIFIED" &&
                            report.citizenVerified) ||
                            (entry.action === "FIX_PHOTO_UPLOADED" &&
                              report.fixPhotoUrl)) && (
                            <div
                              className="mt-3 rounded-md overflow-hidden border border-green-100 dark:border-green-900 max-w-sm cursor-pointer"
                              onClick={() =>
                                openLightbox(report.fixPhotoUrl || "")
                              }
                            >
                              <img
                                src={report.fixPhotoUrl || ""}
                                alt="Fix confirmation"
                                className="w-full h-32 object-cover"
                              />

                              <div className="px-3 py-1.5 bg-green-50 dark:bg-green-950/50 text-[10px] font-bold text-green-600 dark:text-green-300 flex items-center gap-1.5">
                                <Camera size={10} /> Verified Resolution Photo
                              </div>
                            </div>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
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

            {report.mlaName && (
              <div className="bg-white dark:bg-gray-900 border border-slate-200 dark:border-gray-700 rounded-md p-5">
                <h3 className="text-[10px] font-bold text-slate-400 dark:text-gray-500 uppercase tracking-wider mb-4">
                  Assigned Authority
                </h3>

                <div className="flex items-center gap-3 mb-4">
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
                    <h4 className="text-sm font-bold text-slate-900 dark:text-gray-100 leading-tight line-clamp-1">
                      {report.mlaName}
                    </h4>

                    <p className="text-[10px] text-slate-500 dark:text-gray-400 font-medium">
                      {report.constituencyName ?? "MLA"}
                    </p>
                  </div>
                </div>
              </div>
            )}

            {isAuthority && availableTransitions.length > 0 && (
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
