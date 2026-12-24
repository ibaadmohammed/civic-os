
"use client";

import Link from "next/link";
import {
  ArrowUp,
  FileText,
  MapPin,
  MessageSquare,
  ChevronRight,
} from "lucide-react";
import { useState, useEffect } from "react";
import { useUpvoteMutation } from "@/hooks";
import { getStatusStyle, type ReportStatus } from "@/lib/reports/styleHelpers";

type FeedCardProps = {
  id: string;
  title: string;
  areaName: string;
  category: string;
  status: string;
  upvoteCount: number;
  commentCount: number;
  imgSrc: string | null;
  isEscalated: boolean;
  userUpvoted?: boolean;
};

const STATUS_LABEL: Record<string, string> = {
  REPORTED: "Reported",
  ASSIGNED: "Assigned",
  IN_PROGRESS: "In Progress",
  RESOLVED_PENDING_VERIFICATION: "Awaiting Approval",
  CONFIRMED_FIXED: "Confirmed Fixed",
  REOPENED: "Reopened",
  REJECTED: "Rejected",
};

export default function FeedCard({
  id,
  title,
  areaName,
  category,
  status,
  upvoteCount: initialUpvote,
  commentCount,
  imgSrc,
  isEscalated,
  userUpvoted: initialUpvoted = false,
}: FeedCardProps) {
  const upvoteMutation = useUpvoteMutation(id);

  const [upvoteCount, setUpvoteCount] = useState(initialUpvote);
  const [userUpvoted, setUserUpvoted] = useState(initialUpvoted);

  useEffect(() => {
    if (upvoteMutation.data) {
      setUpvoteCount(upvoteMutation.data.upvoteCount);
      setUserUpvoted(upvoteMutation.data.upvoted);
    }
  }, [upvoteMutation.data]);

  async function handleUpvote(e: React.MouseEvent) {
    e.preventDefault();
    e.stopPropagation();

    setUserUpvoted((prev) => !prev);
    setUpvoteCount((prev) => (userUpvoted ? prev - 1 : prev + 1));

    upvoteMutation.mutate();
  }

  useEffect(() => {
    if (upvoteMutation.isError) {
      setUpvoteCount(initialUpvote);
      setUserUpvoted(initialUpvoted);
    }
  }, [upvoteMutation.isError, initialUpvote, initialUpvoted]);

  const statusStyle = getStatusStyle(status as ReportStatus);

  return (
    <Link
      href={`/reports/${id}`}
      className="group flex flex-col overflow-hidden rounded-xl border no-underline shadow-sm transition-all duration-300 hover:-translate-y-1 hover:shadow-lg"
      style={{
        background: "var(--surface)",
        borderColor: "var(--border)",
        color: "var(--text-primary)",
      }}
    >
      {/* Report Image */}
      <div
        className="relative h-56 w-full shrink-0 overflow-hidden"
        style={{ background: "var(--surface-tint)" }}
      >
        {imgSrc ? (
          <img
            src={imgSrc}
            alt={title}
            className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
          />
        ) : (
          <div
            className="flex h-full w-full items-center justify-center"
            style={{ background: "var(--surface-tint)" }}
          >
            <FileText
              size={40}
              style={{ color: "var(--primary)", opacity: 0.5 }}
            />
          </div>
        )}

        {/* Status badges */}
        <div className="absolute left-4 top-4 flex flex-wrap gap-2">
          <span
            className="rounded-full px-3 py-1 text-[10px] font-bold uppercase tracking-widest"
            style={statusStyle}
          >
            {STATUS_LABEL[status] ?? status.replace(/_/g, " ")}
          </span>

          {isEscalated && (
            <span className="rounded-full bg-red-600 px-3 py-1 text-[10px] font-bold uppercase tracking-widest text-white">
              Escalated
            </span>
          )}
        </div>
      </div>

      {/* Report Information */}
      <div className="flex flex-1 flex-col p-4 transition-colors lg:p-6">
        {/* Title and location */}
        <div className="mb-4">
          <h2
            className="line-clamp-1 text-lg font-bold transition-colors group-hover:text-[var(--primary)]"
            style={{ color: "var(--text-heading)" }}
          >
            {title}
          </h2>

          <div className="mt-2 flex items-center gap-2">
            <MapPin
              size={13}
              className="shrink-0"
              style={{ color: "var(--text-secondary)" }}
            />

            <p
              className="text-[11px] font-bold uppercase tracking-widest"
              style={{ color: "var(--text-body)" }}
            >
              {areaName}
            </p>
          </div>
        </div>

        {/* Category */}
        <p
          className="mb-6 text-xs font-medium"
          style={{ color: "var(--text-body)" }}
        >
          Category:{" "}
          <span
            className="font-bold"
            style={{ color: "var(--text-primary)" }}
          >
            {category.replaceAll("_", " ")}
          </span>
        </p>

        {/* Footer */}
        <div
          className="mt-auto flex items-center justify-between border-t pt-4"
          style={{ borderColor: "var(--border)" }}
        >
          <div className="flex items-center gap-4">
            {/* Upvote */}
            <button
              type="button"
              onClick={handleUpvote}
              disabled={upvoteMutation.isPending}
              className={`flex items-center gap-2 rounded-md px-4 py-2 text-xs font-bold transition-all ${
                userUpvoted
                  ? "shadow-md shadow-green-600/20"
                  : "border hover:border-green-500"
              } ${
                upvoteMutation.isPending
                  ? "cursor-wait opacity-70"
                  : ""
              }`}
              style={
                userUpvoted
                  ? {
                      background: "var(--primary)",
                      color: "var(--text-on-primary)",
                      borderColor: "var(--primary)",
                    }
                  : {
                      background: "var(--surface-tint)",
                      color: "var(--text-primary)",
                      borderColor: "var(--border)",
                    }
              }
            >
              <ArrowUp
                className={`h-3.5 w-3.5 ${
                  userUpvoted ? "animate-bounce" : ""
                } ${upvoteMutation.isPending ? "animate-pulse" : ""}`}
              />

              <span>{upvoteCount}</span>
            </button>

            {/* Comments */}
            <div
              className="flex items-center gap-1.5"
              style={{ color: "var(--text-body)" }}
            >
              <MessageSquare size={14} />
              <span className="text-[11px] font-bold">
                {commentCount}
              </span>
            </div>
          </div>

          {/* Navigation */}
          <div
            className="transition-colors group-hover:text-[var(--primary)]"
            style={{ color: "var(--text-secondary)" }}
          >
            <ChevronRight
              size={18}
              className="transition-transform group-hover:translate-x-1"
            />
          </div>
        </div>
      </div>
    </Link>
  );
}
