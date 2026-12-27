
"use client";

import { useEffect, useState } from "react";
import { useSession } from "next-auth/react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import {
  useUpvoteMutation,
  useAddCommentMutation,
} from "@/hooks";
import { useUIStore } from "@/store/ui";
import {
  getStatusStyle,
  type ReportStatus,
} from "@/lib/reports/styleHelpers";
import {
  ArrowUp,
  CheckCircle2,
  Clock,
  AlertTriangle,
  Send,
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
  HardHat,
  Trash2,
} from "lucide-react";
import { AuthorityAvatar } from "@/app/_components/global";

import type { PermissionActor } from "@/lib/reports/permissions";
import { getReport } from "@/lib/api/client";
import ReportTimeline from "./timeline/ReportTimeline";
import NextStepPanel from "./timeline/NextStepPanel";
import SingleMapClient from "./map/SingleMapClient";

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
  user: {
    id: string;
    name: string;
    role: string;
    photoUrl?: string | null;
  };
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
  severity?: string | null;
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
  createdBy: {
    id: string;
    name: string;
    role: string;
    photoUrl?: string | null;
  };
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

const SURFACE =
  "bg-white border border-slate-200 transition-colors";

const HEADING = "text-slate-900";
const MUTED = "text-slate-500";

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
    (Date.now() - new Date(dateStr).getTime()) /
      (1000 * 60 * 60 * 24)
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
  const user = session?.user;

  const router = useRouter();

  const [report, setReport] = useState<Report>(initialReport);
  const [userUpvoted, setUserUpvoted] = useState(initialUserUpvoted);
  const [upvoteCount, setUpvoteCount] = useState(
    initialReport.upvoteCount
  );

  const [isDeleting, setIsDeleting] = useState(false);

  const canDeleteReport =
    user?.role === "CITIZEN" &&
    user?.id === report.createdById;

  const { openLightbox } = useUIStore();

  const [commentText, setCommentText] = useState("");
  const [comments, setComments] = useState<Comment[]>(
    initialReport.comments
  );

  const upvoteMutation = useUpvoteMutation(report.id);
  const addCommentMutation = useAddCommentMutation();

  useEffect(() => {
    if (addCommentMutation.isSuccess) {
      refreshReport();
    }
  }, [addCommentMutation.isSuccess]);

  async function refreshReport() {
    const data = await getReport<Report>(report.id).catch(() => null);

    if (data) {
      setReport(data.report);
      setComments(data.report.comments);
      setUpvoteCount(data.report.upvoteCount);
      setUserUpvoted(data.userUpvoted);
    }
  }

  function handleUpvote() {
    const nextUpvoted = !userUpvoted;

    setUserUpvoted(nextUpvoted);
    setUpvoteCount((prev) =>
      nextUpvoted ? prev + 1 : prev - 1
    );

    upvoteMutation.mutate(undefined, {
      onSuccess: (data) => {
        setUpvoteCount(data.upvoteCount);
        setUserUpvoted(data.upvoted);
      },
      onError: () => {
        setUpvoteCount(initialReport.upvoteCount);
        setUserUpvoted(initialUserUpvoted);
      },
    });
  }

  async function handleAddComment(e: React.FormEvent) {
    e.preventDefault();

    if (!commentText.trim()) return;

    addCommentMutation.mutate(
      {
        reportId: report.id,
        content: commentText,
      },
      {
        onSuccess: () => {
          setCommentText("");
        },
      }
    );
  }

  // Delete report - only the original reporting citizen can proceed.
  async function handleDeleteReport() {
    if (!canDeleteReport || isDeleting) return;

    const confirmed = window.confirm(
      "Are you sure you want to permanently delete this report? This action cannot be undone."
    );

    if (!confirmed) return;

    try {
      setIsDeleting(true);

      const response = await fetch(
        `/api/v1/reports/${encodeURIComponent(report.id)}`,
        {
          method: "DELETE",
        }
      );

      const data = await response.json().catch(() => null);

      if (!response.ok) {
        throw new Error(
          data?.error ||
            data?.message ||
            "Failed to delete the report."
        );
      }

      toast.success("Report deleted successfully.");

      router.replace("/feed");
      router.refresh();
    } catch (error) {
      toast.error(
        error instanceof Error
          ? error.message
          : "Something went wrong while deleting the report."
      );

      setIsDeleting(false);
    }
  }

  const mainImage = report.images.find((x) => x.isMain);
  const mainSrc = mainImage ? mainImage.url : null;

  const workImages = report.images.filter(
    (x) => !x.isMain && x.url !== report.fixPhotoUrl
  );

  const statusConfig = STATUS_CONFIG[report.status] ?? {
    label: report.status,
  };

  const statusStyle = getStatusStyle(
    report.status as ReportStatus
  );

  const actor: PermissionActor | null = user?.id
    ? {
        id: user.id,
        role: user.role,
        authorityBody: user.authorityBody ?? null,
        mlaId: user.mlaId ?? null,
      }
    : null;

  const daysOpen = daysSince(report.createdAt);

  const isEscalated =
    report.escalated ||
    (daysOpen >= 30 &&
      !["CONFIRMED_FIXED", "REJECTED"].includes(report.status));

  const reporterDisplayName =
    report.reporterName?.trim() || report.createdBy.name;

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 transition-colors">

      {/* Header */}
      <header className="sticky top-0 z-10 border-b border-slate-200 bg-white transition-colors">
        <div className="mx-auto flex max-w-7xl flex-col gap-3 px-4 py-3 lg:flex-row lg:items-center lg:justify-between lg:px-6 lg:py-4">

          <div className="flex min-w-0 flex-1 items-start gap-3">
            <div className="min-w-0 flex-1">

              <div className="mb-0.5 flex flex-wrap items-center gap-2">
                <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                  {report.id.slice(0, 8).toUpperCase()}
                </span>

                <span className="h-1 w-1 rounded-full bg-slate-300" />

                <span className="text-[10px] font-bold uppercase tracking-wider text-green-600">
                  {report.category.replaceAll("_", " ")}
                </span>

                {report.areaName && (
                  <>
                    <span className="h-1 w-1 rounded-full bg-slate-300" />

                    <span className="flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                      <MapPin size={10} />
                      {report.areaName}
                    </span>
                  </>
                )}
              </div>

              <h1 className={`line-clamp-2 text-sm font-bold leading-tight lg:max-w-lg lg:truncate lg:text-base ${HEADING}`}>
                {report.title}
              </h1>
            </div>
          </div>

          <div className="flex flex-shrink-0 flex-wrap items-center gap-2 lg:gap-3">
            <button
              onClick={handleUpvote}
              disabled={upvoteMutation.isPending}
              className={`flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-sm font-bold transition-all disabled:cursor-wait disabled:opacity-70 ${
                userUpvoted
                  ? "border-green-300 bg-green-50 text-green-700"
                  : "border-slate-200 bg-white text-slate-500 hover:border-green-400 hover:text-green-600"
              }`}
            >
              <ArrowUp
                className={`h-4 w-4 ${
                  upvoteMutation.isPending ? "animate-pulse" : ""
                }`}
              />
              {upvoteCount}
            </button>

            <div
              className="flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-[10px] font-bold uppercase tracking-wider"
              style={statusStyle}
            >
              <Clock size={11} />
              {statusConfig.label}
            </div>

            {isEscalated && (
              <div className="flex items-center gap-1.5 rounded-lg border border-red-200 bg-red-100 px-3 py-1.5 text-[10px] font-bold uppercase tracking-wider text-red-700">
                <AlertCircle size={11} />
                Escalated · {daysOpen}d
              </div>
            )}
          </div>
        </div>
      </header>

      {/* Main Content */}
      <div className="mx-auto max-w-7xl overflow-x-hidden px-4 py-4 lg:px-6 lg:py-6">
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">

          {/* LEFT COLUMN */}
          <div className="space-y-6 lg:col-span-2">

            {/* Main Report Image */}
            {mainSrc && (
              <div className={`${SURFACE} overflow-hidden rounded-xl`}>
                <div
                  className="group relative aspect-video cursor-pointer"
                  onClick={() => openLightbox(mainSrc)}
                >
                  <img
                    src={mainSrc}
                    alt="Before - Citizen's Report"
                    className="h-full w-full object-cover"
                  />

                  <div className="absolute bottom-4 right-4 flex gap-2">
                    <button
                      aria-label="View full image"
                      className="rounded-lg bg-white/90 p-2 text-slate-700 backdrop-blur transition-colors hover:text-green-600"
                      onClick={(e) => {
                        e.stopPropagation();
                        openLightbox(mainSrc);
                      }}
                    >
                      <Maximize2 size={18} />
                    </button>

                    <button
                      aria-label="Image details"
                      className="rounded-lg bg-white/90 p-2 text-slate-700 backdrop-blur transition-colors hover:text-green-600"
                    >
                      <Camera size={18} />
                    </button>
                  </div>
                </div>

                <div className="flex items-center justify-between border-t border-slate-100 bg-slate-50 p-4">
                  <div className="flex items-center gap-3">
                    <div className="flex h-8 w-8 items-center justify-center overflow-hidden rounded-full bg-green-100 text-sm font-bold text-green-700">
                      {report.createdBy.photoUrl ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={report.createdBy.photoUrl}
                          alt={reporterDisplayName}
                          className="h-full w-full object-cover"
                        />
                      ) : (
                        reporterDisplayName.charAt(0)
                      )}
                    </div>

                    <div>
                      <p className={`text-xs font-bold ${HEADING}`}>
                        {reporterDisplayName}
                      </p>

                      <p className={`text-[10px] ${MUTED}`}>
                        {formatDate(report.createdAt)}
                      </p>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* Department Progress Photos */}
            {workImages.length > 0 && (
              <div className={`${SURFACE} overflow-hidden rounded-xl border-amber-200`}>
                <div className="flex items-center gap-2 border-b border-amber-100 bg-amber-50 px-5 py-3">
                  <HardHat size={16} className="text-amber-600" />

                  <span className="text-xs font-bold text-amber-700">
                    {report.status === "IN_PROGRESS" || report.status === "REOPENED"
                      ? "Work in Progress - Department Photos"
                      : "Progress Photos - Department Updates"}
                  </span>
                </div>

                <div className="grid grid-cols-2 gap-2 p-4">
                  {workImages.map((img) => (
                    <div
                      key={img.id}
                      className="group aspect-video cursor-pointer overflow-hidden rounded-lg"
                      onClick={() => openLightbox(img.url)}
                    >
                      <img
                        src={img.url}
                        alt="Department progress photo"
                        className="h-full w-full object-cover transition-transform group-hover:scale-105"
                      />
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Resolution Photo */}
            {report.fixPhotoUrl && (
              <div className={`${SURFACE} overflow-hidden rounded-xl border-green-200`}>
                <div className="flex items-center gap-2 border-b border-green-100 bg-green-50 px-5 py-3">
                  <CheckCircle2 size={16} className="text-green-600" />

                  <span className="text-xs font-bold text-green-700">
                    After - Authority&apos;s Fix (Proof of Work)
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
                    className="h-full w-full object-cover"
                  />
                </div>
              </div>
            )}

            {/* Rejection Reason */}
            {report.status === "REJECTED" && report.rejectionReason && (
              <div className="rounded-xl border border-red-200 bg-red-50 p-5">
                <p className="mb-1 text-xs font-bold text-red-600">
                  Rejection Reason (Public)
                </p>

                <p className="text-sm text-red-800">
                  {report.rejectionReason}
                </p>
              </div>
            )}

            {/* Citizen Testimony */}
            <div className={`${SURFACE} rounded-xl p-6`}>
              <h3 className="mb-4 flex items-center gap-2 text-[10px] font-bold uppercase tracking-wider text-slate-600">
                <MessageCircle size={14} />
                Citizen Testimony
              </h3>

              <p className="border-l-4 border-green-300 py-1 pl-4 text-sm italic leading-relaxed text-slate-700">
                &ldquo;{report.description}&rdquo;
              </p>
            </div>

            {/* Report Timeline */}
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

            {/* Next Step Panel */}
            <NextStepPanel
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
              actor={actor}
              onChanged={refreshReport}
            />
          </div>

          {/* RIGHT COLUMN */}
          <div className="space-y-5">

            {/* Location Card */}
            <div className={`${SURFACE} overflow-hidden rounded-xl`}>
              <div className="relative h-44 bg-slate-100">
                {report.latitude !== null && report.longitude !== null ? (
                  <SingleMapClient
                    lat={report.latitude}
                    lng={report.longitude}
                    category={report.category}
                  />
                ) : (
                  <div className={`absolute inset-0 flex items-center justify-center text-xs font-bold ${MUTED}`}>
                    No coordinates available
                  </div>
                )}

                <div className="pointer-events-none absolute bottom-3 right-3 z-10">
                  <button
                    aria-label="Open map"
                    className="pointer-events-auto rounded-lg bg-white/90 p-2 text-slate-700 backdrop-blur transition-colors hover:text-green-600"
                  >
                    <ExternalLink size={15} />
                  </button>
                </div>
              </div>

              <div className="space-y-3 p-4">
                <div className="flex items-center gap-3">
                  <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-slate-100 text-slate-500">
                    <MapPin size={15} />
                  </div>

                  <div>
                    <p className={`text-[9px] font-bold uppercase tracking-wider ${MUTED}`}>
                      Area
                    </p>

                    <p className={`text-xs font-bold ${HEADING}`}>
                      {report.areaName}
                    </p>
                  </div>
                </div>

                {report.constituencyName && (
                  <div className="flex items-center gap-3">
                    <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-slate-100 text-slate-500">
                      <Users size={15} />
                    </div>

                    <div>
                      <p className={`text-[9px] font-bold uppercase tracking-wider ${MUTED}`}>
                        Constituency
                      </p>

                      <p className={`text-xs font-bold ${HEADING}`}>
                        {report.constituencyName}
                      </p>
                    </div>
                  </div>
                )}
              </div>
            </div>

            {/* Assigned Authority */}
            {(report.assignedAuthority || report.mlaName) && (
              <div className={`${SURFACE} rounded-xl p-5`}>
                <h3 className={`mb-4 text-[10px] font-bold uppercase tracking-wider ${MUTED}`}>
                  Assigned Authority
                </h3>

                {report.assignedAuthority && (
                  <div className="mb-4 flex items-center gap-3">
                    <AuthorityAvatar
                      name={report.assignedAuthority.name}
                      src={report.assignedAuthority.photoUrl ?? null}
                      size={44}
                    />

                    <div className="min-w-0">
                      <h4 className={`line-clamp-1 text-sm font-bold leading-tight ${HEADING}`}>
                        {report.assignedAuthority.name}
                      </h4>

                      <p className={`text-[10px] font-medium ${MUTED}`}>
                        {[
                          report.assignedWing,
                          report.assignedZone
                            ? `Zone ${report.assignedZone}`
                            : null,
                        ]
                          .filter(Boolean)
                          .join(" · ") || "Department"}
                      </p>
                    </div>
                  </div>
                )}

                {report.mlaName && (
                  <div className="flex items-center gap-3">
                    <div className="flex h-11 w-11 shrink-0 items-center justify-center overflow-hidden rounded-lg bg-green-600 text-lg font-bold text-white">
                      {report.assignedMla?.photoUrl ? (
                        <img
                          src={report.assignedMla.photoUrl}
                          alt={report.mlaName}
                          className="h-full w-full object-cover"
                        />
                      ) : (
                        report.mlaName.charAt(0)
                      )}
                    </div>

                    <div className="min-w-0">
                      <p className={`text-[9px] font-bold uppercase tracking-wider ${MUTED}`}>
                        MLA
                      </p>

                      <h4 className={`line-clamp-1 text-sm font-bold leading-tight ${HEADING}`}>
                        {report.mlaName}
                      </h4>

                      <p className={`text-[10px] font-medium ${MUTED}`}>
                        {report.constituencyName ?? "Constituency"}
                      </p>
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* Actions */}
            <div className="rounded-xl border border-transparent bg-slate-900 p-5 text-white transition-colors">
              <h3 className="mb-4 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                Actions
              </h3>

              <div className="space-y-2">
                <button className="flex w-full items-center justify-center gap-2 rounded-lg bg-green-600 py-2.5 text-xs font-bold text-white transition-all hover:bg-green-700">
                  <Share2 size={15} />
                  Share Report
                </button>

                <button className="flex w-full items-center justify-center gap-2 rounded-lg bg-white/10 py-2.5 text-xs font-bold text-white transition-all hover:bg-white/20">
                  <Flag size={15} />
                  Report Error
                </button>

                <button className="flex w-full items-center justify-center gap-2 rounded-lg border border-red-500/20 bg-red-500/10 py-2.5 text-xs font-bold text-red-400 transition-all hover:bg-red-500/20">
                  <AlertTriangle size={15} />
                  Escalate Issue
                </button>

                {/* Delete Report - Original Citizen Only */}
                {canDeleteReport && (
                  <button
                    type="button"
                    onClick={handleDeleteReport}
                    disabled={isDeleting}
                    className="flex w-full items-center justify-center gap-2 rounded-lg border border-red-500/30 bg-red-500/10 py-2.5 text-xs font-bold text-red-400 transition-all hover:bg-red-500/20 disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    <Trash2 size={15} />

                    {isDeleting
                      ? "Deleting Report..."
                      : "Delete My Report"}
                  </button>
                )}
              </div>
            </div>

            {/* Comments */}
            <div className={`${SURFACE} rounded-xl p-5`}>
              <div className="mb-4 flex items-center justify-between">
                <h3 className="flex items-center gap-2 text-[10px] font-bold uppercase tracking-wider text-slate-600">
                  <MessageSquare size={13} />
                  Comments
                </h3>

                <span className="text-[10px] font-bold text-slate-600">
                  {comments.length}
                </span>
              </div>

              {/* Comment List */}
              {comments.length > 0 && (
                <div className="mb-4 space-y-3">
                  {comments.map((c) => {
                    const isPending = c.id.startsWith("temp-");

                    return (
                      <div
                        key={c.id}
                        className={`rounded-lg border px-3 py-2.5 ${
                          c.isOfficial
                            ? "border-green-200 bg-green-50"
                            : isPending
                              ? "border-green-200 bg-green-50/50 opacity-70"
                              : "border-slate-100 bg-slate-50"
                        }`}
                      >
                        <div className="mb-1 flex flex-wrap items-center gap-2">
                          <span className="flex h-6 w-6 shrink-0 items-center justify-center overflow-hidden rounded-full bg-green-100 text-[10px] font-bold text-green-700">
                            {c.user.photoUrl ? (
                              // eslint-disable-next-line @next/next/no-img-element
                              <img
                                src={c.user.photoUrl}
                                alt={c.user.name}
                                className="h-full w-full object-cover"
                              />
                            ) : (
                              c.user.name.charAt(0)
                            )}
                          </span>

                          <span className="text-xs font-bold text-slate-900">
                            {c.user.name}
                          </span>

                          {c.isOfficial && (
                            <span className="rounded border border-green-200 bg-green-100 px-1.5 py-0.5 text-[9px] font-bold text-green-700">
                              Official
                            </span>
                          )}

                          {isPending && (
                            <span className="animate-pulse rounded border border-green-200 bg-green-100 px-1.5 py-0.5 text-[9px] font-bold text-green-700">
                              Sending...
                            </span>
                          )}

                          <span className="text-[9px] text-slate-500">
                            {formatDate(c.createdAt)}
                          </span>
                        </div>

                        <p className="text-xs leading-relaxed text-slate-700">
                          {c.content}
                        </p>
                      </div>
                    );
                  })}
                </div>
              )}

              {/* Empty State */}
              {comments.length === 0 && (
                <p className="mb-4 text-xs text-slate-500">
                  No comments yet. Be the first.
                </p>
              )}

              {/* Add Comment */}
              {user && (
                <form
                  onSubmit={handleAddComment}
                  className="flex gap-2"
                >
                  <input
                    className="h-9 min-w-0 flex-1 rounded-lg border border-slate-200 bg-slate-50 px-3 text-xs font-medium text-slate-900 outline-none transition-colors placeholder:text-slate-400 focus:border-green-400 focus:ring-2 focus:ring-green-500/10"
                    placeholder="Add a comment..."
                    value={commentText}
                    onChange={(e) => setCommentText(e.target.value)}
                  />

                  <button
                    type="submit"
                    disabled={
                      addCommentMutation.isPending ||
                      !commentText.trim()
                    }
                    className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-green-600 text-white transition-colors hover:bg-green-700 disabled:cursor-wait disabled:opacity-50"
                  >
                    <Send
                      size={14}
                      className={
                        addCommentMutation.isPending
                          ? "animate-pulse"
                          : ""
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
