"use client";

import { useEffect, useMemo, useState } from "react";
import { useSession } from "next-auth/react";
import { motion, useReducedMotion } from "framer-motion";
import {
  AlertTriangle,
  Camera,
  CheckCircle2,
  Clock3,
  Landmark,
  Timer,
  Undo2,
  XCircle,
} from "lucide-react";

import { useUIStore } from "@/app/_store/ui";
import AuthorityAvatar from "@/components/ui/AuthorityAvatar";
import {
  buildTimeline,
  formatClockParts,
  formatDurationShort,
  formatExact,
  formatRelative,
  type TimelineActorType,
  type TimelineAuthorities,
  type TimelineDeadline,
  type TimelineEventInput,
  type TimelineReportInput,
  type TimelineStep,
  type TimelineViewModel,
} from "@/lib/reports/timeline";

const STATUS_PILL: Record<string, string> = {
  REPORTED: "border-amber-500/30 bg-amber-500/10 text-amber-600 dark:text-amber-400",
  ASSIGNED: "border-green-500/30 bg-green-500/10 text-green-600 dark:text-green-400",
  IN_PROGRESS: "border-green-500/30 bg-green-500/10 text-green-600 dark:text-green-400",
  RESOLVED_PENDING_VERIFICATION:
    "border-green-500/30 bg-green-500/10 text-green-600 dark:text-green-400",
  CONFIRMED_FIXED:
    "border-green-500/40 bg-green-500/15 text-green-700 dark:text-green-300",
  REOPENED: "border-amber-500/30 bg-amber-500/10 text-amber-600 dark:text-amber-400",
  REJECTED: "border-red-500/30 bg-red-500/10 text-red-600 dark:text-red-400",
};

const ROLE_LABEL: Record<TimelineActorType, string> = {
  citizen: "Citizen",
  department: "Department",
  mla: "MLA",
  system: "System",
};

function useNow(intervalMs = 1000): number | null {
  const [now, setNow] = useState<number | null>(null);
  useEffect(() => {
    const tick = () => {
      if (!document.hidden) setNow(Date.now());
    };
    const initial = setTimeout(tick, 0);
    const id = setInterval(tick, intervalMs);
    return () => {
      clearTimeout(initial);
      clearInterval(id);
    };
  }, [intervalMs]);
  return now;
}

function initials(name: string): string {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase() ?? "")
    .join("");
}

function Avatar({
  actor,
  size = "md",
}: {
  actor: TimelineStep["actor"];
  size?: "md" | "sm";
}) {
  const dim = size === "md" ? "w-10 h-10" : "w-6 h-6";
  const iconSize = size === "md" ? 17 : 11;
  const base = `${dim} rounded-full flex items-center justify-center font-bold overflow-hidden shrink-0`;

  if (actor.imageUrl) {
    return (
      <div
        className={`${base} bg-slate-200 dark:bg-gray-700 ring-2 ring-[var(--surface)]`}
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={actor.imageUrl}
          alt={actor.name}
          className="w-full h-full object-cover"
        />
      </div>
    );
  }

  if (actor.type === "citizen") {
    return (
      <div
        className={`${base} bg-green-500/10 text-green-600 dark:text-green-400 ring-2 ring-[var(--surface)]`}
      >
        <span className={size === "md" ? "text-sm" : "text-[10px]"}>
          {initials(actor.name) || "C"}
        </span>
      </div>
    );
  }

  if (actor.type === "mla") {
    return (
      <div
        className={`${base} bg-violet-500/10 text-violet-600 dark:text-violet-400 ring-2 ring-[var(--surface)]`}
      >
        <Landmark size={iconSize} />
      </div>
    );
  }

  if (actor.type === "department") {
    return (
      <AuthorityAvatar
        name={actor.name}
        src={actor.imageUrl}
        size={size === "md" ? 40 : 24}
      />
    );
  }

  return (
    <div
      className={`${base} bg-[var(--surface-muted)] text-[var(--text-muted)] ring-2 ring-[var(--surface)]`}
    >
      <Clock3 size={iconSize} />
    </div>
  );
}

function DeadlineClock({
  deadline,
  now,
}: {
  deadline: TimelineDeadline | null;
  now: number | null;
}) {
  if (!deadline || deadline.kind === "none") {
    return (
      <div className="flex items-center gap-2 text-xs font-medium text-[var(--text-muted)]">
        <Clock3 size={14} /> No active deadline
      </div>
    );
  }

  if (deadline.kind === "resolved") {
    return (
      <div className="flex items-center gap-3">
        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-green-500/10 text-green-600 dark:text-green-400">
          <CheckCircle2 size={19} />
        </div>
        <div className="min-w-0">
          <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-[var(--text-muted)]">
            {deadline.label}
          </p>
          <p className="text-base font-bold tabular-nums text-green-600 dark:text-green-400">
            {formatDurationShort(deadline.resolvedMs ?? 0)}
          </p>
        </div>
      </div>
    );
  }

  if (now === null || !deadline.endsAt) {
    return <div className="h-12 rounded-xl bg-[var(--surface-muted)] animate-pulse" />;
  }

  const endsMs = new Date(deadline.endsAt).getTime();
  const startedMs = deadline.startedAt
    ? new Date(deadline.startedAt).getTime()
    : endsMs - deadline.windowMs;
  const remaining = endsMs - now;
  const total = Math.max(endsMs - startedMs, 1);
  const fraction = Math.min(Math.max(remaining / total, 0), 1);
  const overdue = remaining < 0;
  const atRisk = !overdue && fraction <= 0.25;
  const parts = formatClockParts(Math.abs(remaining));

  const tone = overdue
    ? {
        icon: "bg-red-500/10 text-red-600 dark:text-red-400",
        bar: "bg-red-500",
        text: "text-red-600 dark:text-red-400",
      }
    : atRisk
      ? {
          icon: "bg-amber-500/10 text-amber-600 dark:text-amber-400",
          bar: "bg-amber-500",
          text: "text-amber-600 dark:text-amber-400",
        }
      : {
          icon: "bg-green-500/10 text-green-600 dark:text-green-400",
          bar: "bg-green-500",
          text: "text-[var(--text-heading)]",
        };

  return (
    <div className="flex min-w-0 flex-1 items-center gap-3">
      <div
        className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${tone.icon}`}
      >
        {overdue ? <AlertTriangle size={18} /> : <Timer size={18} />}
      </div>
      <div className="min-w-0 flex-1">
        <p className="truncate text-[10px] font-bold uppercase tracking-[0.14em] text-[var(--text-muted)]">
          {deadline.label}
        </p>
        <p
          className={`text-base font-bold tabular-nums leading-tight ${tone.text}`}
        >
          {overdue && "Overdue by "}
          {parts.d}d {parts.h}h {parts.m}m {parts.s}s
        </p>
        <div className="mt-1.5 h-1.5 w-full max-w-[220px] overflow-hidden rounded-full bg-[var(--surface-muted)]">
          <div
            className={`h-full rounded-full transition-[width] duration-1000 ease-linear ${tone.bar}`}
            style={{ width: `${fraction * 100}%` }}
          />
        </div>
      </div>
    </div>
  );
}

function StepCard({
  step,
  nowMs,
  onPhoto,
}: {
  step: TimelineStep;
  nowMs: number;
  onPhoto: (url: string) => void;
}) {
  const muted = step.state === "upcoming";
  const isCurrent = step.state === "current";
  const isOverdue = step.state === "overdue";
  const isFailed = step.state === "failed";

  const actorChip =
    "bg-green-700 text-white border-green-700 dark:bg-green-600 dark:border-green-600";

  const stateBadge = isFailed
    ? "bg-red-500/10 text-red-600 border-red-500/20 dark:text-red-400"
    : isOverdue
      ? "bg-red-500/10 text-red-600 border-red-500/20 dark:text-red-400"
      : isCurrent
        ? "bg-green-500/10 text-green-700 border-green-500/20 dark:text-green-300"
        : step.state === "done"
          ? "bg-green-500/10 text-green-700 border-green-500/20 dark:text-green-300"
          : "bg-[var(--surface-muted)] text-[var(--text-body)] border-[var(--border)]";

  const stateLabel = isFailed
    ? "Failed"
    : isOverdue
      ? "Overdue"
      : isCurrent
        ? "In progress"
        : step.state === "done"
          ? "Completed"
          : "Upcoming";

  const nodeClass = isFailed
    ? "border-red-500/40 bg-red-500/10 text-red-600 dark:text-red-400"
    : isOverdue
      ? "border-red-500/40 bg-red-500/10 text-red-600 dark:text-red-400"
      : isCurrent
        ? "border-green-500/40 bg-green-500/10 text-green-600 dark:text-green-400"
        : step.state === "done"
          ? "border-green-500/40 bg-green-500/10 text-green-600 dark:text-green-400"
          : "border-[var(--border)] bg-[var(--surface-muted)] text-[var(--text-muted)]";

  const cardBorder = isFailed || isOverdue
    ? "border-red-500/25"
    : isCurrent || step.state === "done"
      ? step.actor.type === "mla"
        ? "border-violet-500/25"
        : step.actor.type === "department"
          ? "border-sky-500/25"
          : step.actor.type === "citizen"
            ? "border-green-500/25"
            : "border-[var(--border)]"
      : "border-[var(--border)]";

  const cardSurface = muted
    ? "bg-[var(--surface)] opacity-70"
    : "bg-[var(--surface)]";

  return (
    <li
      aria-current={isCurrent ? "step" : undefined}
      className="relative grid grid-cols-[44px_minmax(0,1fr)] gap-3 pb-5 last:pb-0 sm:grid-cols-[52px_minmax(0,1fr)] sm:gap-4"
    >
      <div className="relative z-10 flex flex-col items-center">
       
        <span
          className={`mt-1.5 rounded-full border px-2 py-0.5 text-[9px] font-bold uppercase tracking-wide ${actorChip}`}
        >
          {ROLE_LABEL[step.actor.type]}
        </span>
      </div>

      <article
        className={`relative min-w-0 rounded-xl border ${cardBorder} ${cardSurface} p-4 shadow-sm sm:p-5`}
      >
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div className="flex min-w-0 flex-wrap items-center gap-2">
            <span
              className={`inline-flex items-center rounded-md border px-2 py-1 text-[9px] font-bold uppercase tracking-wider ${stateBadge}`}
            >
              {stateLabel}
            </span>
            {step.chip && (
              <span className="rounded-md border border-[var(--border)] bg-[var(--surface-muted)] px-2 py-1 text-[10px] font-semibold text-[var(--text-body)]">
                {step.chip}
              </span>
            )}
          </div>
          {step.timestamp && (
            <p className="shrink-0 text-[10px] font-medium tabular-nums text-[var(--text-muted)]">
              {formatRelative(step.timestamp, nowMs)}
            </p>
          )}
        </div>

        <h4 className="mt-2.5 text-sm font-bold leading-snug text-[var(--text-heading)] sm:text-[15px]">
          {step.title}
        </h4>
        <p className="mt-1.5 text-[13px] leading-relaxed text-[var(--text-body)]">
          {step.description}
        </p>

        <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-[var(--border)] pt-3">
          <div className="flex min-w-0 items-center gap-2.5">
            <Avatar actor={step.actor} size="sm" />
            <div className="min-w-0">
              <p className="truncate text-xs font-bold text-[var(--text-heading)]">
                {step.actor.name}
              </p>
              <p className="text-[10px] font-medium text-[var(--text-muted)]">
                {ROLE_LABEL[step.actor.type]}
              </p>
            </div>
          </div>
          {step.timestamp && (
            <p className="text-[10px] font-medium tabular-nums text-[var(--text-muted)]">
              {formatExact(step.timestamp)}
            </p>
          )}
        </div>

        {(step.durationMs !== null && step.state !== "upcoming" ||
          step.expectedBy) && (
          <div className="mt-3 flex flex-wrap gap-2">
            {step.durationMs !== null && step.state !== "upcoming" && (
              <span className="rounded-md border border-[var(--border)] bg-[var(--surface-muted)] px-2.5 py-1 text-[10px] font-semibold text-[var(--text-body)]">
                {step.state === "done" ? "Completed in" : "Time elapsed"}{" "}
                {formatDurationShort(step.durationMs)}
              </span>
            )}
            {isOverdue && step.expectedBy && (
              <span className="rounded-md border border-red-500/20 bg-red-500/10 px-2.5 py-1 text-[10px] font-semibold text-red-600 dark:text-red-400">
                Was due {formatExact(step.expectedBy)}
              </span>
            )}
            {(step.state === "upcoming" || isCurrent) && step.expectedBy && (
              <span className="rounded-md border border-[var(--border)] bg-[var(--surface-muted)] px-2.5 py-1 text-[10px] font-semibold text-[var(--text-body)]">
                Expected by {formatExact(step.expectedBy)}
              </span>
            )}
          </div>
        )}

        {step.photoUrl && (
          <button
            type="button"
            onClick={() => onPhoto(step.photoUrl!)}
            className="mt-4 flex w-full items-center gap-3 rounded-lg border border-[var(--border)] bg-[var(--surface-muted)] p-2 text-left transition-colors hover:bg-[var(--surface-hover)] sm:w-auto"
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={step.photoUrl}
              alt={`${step.title} photo`}
              className="h-14 w-16 rounded-md object-cover"
            />
            <span className="pr-3 text-xs font-semibold text-[var(--text-body)]">
              <Camera size={13} className="mr-1.5 inline" />
              View attached photo
            </span>
          </button>
        )}
      </article>
    </li>
  );
}

export default function ReportTimeline({
  report,
  events,
  authorities,
}: {
  report: TimelineReportInput;
  events: TimelineEventInput[];
  authorities?: TimelineAuthorities;
}) {
  const reduceMotion = useReducedMotion() ?? false;
  const { data: session } = useSession();
  const { openLightbox, lightboxImage, closeLightbox } = useUIStore();
  const now = useNow(1000);

  const sessionUser = session?.user as
    | { id?: string; image?: string | null }
    | undefined;

  const enrichedReport = useMemo(() => {
    const isReporter =
      !!report.createdBy.id && report.createdBy.id === sessionUser?.id;
    if (!isReporter || report.citizenPhotoUrl || !sessionUser?.image) {
      return report;
    }
    return { ...report, citizenPhotoUrl: sessionUser.image };
  }, [report, sessionUser]);

  const model: TimelineViewModel | null = useMemo(
    () =>
      now === null
        ? null
        : buildTimeline(enrichedReport, events, authorities, new Date(now)),
    [enrichedReport, events, authorities, now]
  );

  const doneCount = model
    ? model.steps.filter((s) => s.state === "done").length
    : 0;
  const fillFraction = model?.steps.length
    ? Math.min(doneCount / model.steps.length, 1)
    : 0;
  const nowMs = now ?? 0;

  if (!model) {
    return (
      <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-5 shadow-sm">
        <div className="h-5 w-44 rounded-lg bg-[var(--surface-muted)] animate-pulse" />
        <div className="mt-4 space-y-4">
          {[0, 1, 2, 3].map((i) => (
            <div
              key={i}
              className="h-24 rounded-xl bg-[var(--surface-muted)] animate-pulse"
            />
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="overflow-hidden rounded-2xl border border-[var(--border)] bg-[var(--surface)] shadow-sm">
      <div className="flex items-center justify-between gap-3 border-b border-[var(--border)] px-5 py-4">
        <div className="flex min-w-0 items-center gap-3">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-green-500/10 text-green-600 dark:text-green-400">
            <Clock3 size={17} />
          </div>
          <div className="min-w-0">
            <h3 className="text-sm font-bold text-[var(--text-heading)]">
              Tracking timeline
            </h3>
            <p className="text-[11px] text-[var(--text-muted)]">
              Every action and update on this report
            </p>
          </div>
        </div>
        <span
          className={`inline-flex shrink-0 items-center gap-1.5 rounded-full border px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider ${STATUS_PILL[model.statusKey] ?? STATUS_PILL.REPORTED}`}
        >
          <span className="h-1.5 w-1.5 rounded-full bg-current" />
          {model.statusLabel}
        </span>
      </div>

      <div className="grid grid-cols-1 gap-px border-b border-[var(--border)] bg-[var(--border)] sm:grid-cols-2">
        <div className="bg-[var(--surface)] px-5 py-4">
          <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-[var(--text-muted)]">
            Report age
          </p>
          <p className="mt-1 text-2xl font-bold tracking-tight text-[var(--text-heading)] tabular-nums">
            {formatDurationShort(model.reportAgeMs)}
          </p>
          <div className="mt-3 flex items-center gap-3">
            <div className="h-2 max-w-[180px] flex-1 overflow-hidden rounded-full bg-[var(--surface-muted)]">
              <motion.div
                className="h-full rounded-full bg-green-500"
                initial={reduceMotion ? false : { width: 0 }}
                animate={{ width: `${fillFraction * 100}%` }}
                transition={{
                  duration: reduceMotion ? 0 : 0.9,
                  ease: "easeOut",
                }}
              />
            </div>
            <p className="text-xs font-medium text-[var(--text-body)]">
              {doneCount}/{model.steps.length} completed
            </p>
          </div>
        </div>
        <div className="flex items-center bg-[var(--surface)] px-5 py-4">
          <DeadlineClock deadline={model.deadline} now={now} />
        </div>
      </div>

      <div className="bg-[var(--surface)] px-4 py-6 sm:px-6">
        <div className="mb-5 flex items-center justify-between">
          <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-[var(--text-muted)]">
            Activity history
          </p>
          <p className="text-[11px] font-medium text-[var(--text-muted)]">
            {model.steps.length} events
          </p>
        </div>
        <ol className="relative">
          <div className="absolute bottom-3 left-[21px] top-3 w-[2px] rounded-full bg-[var(--border)] sm:left-[25px]" />
          <motion.div
            className="absolute left-[21px] top-3 w-[2px] origin-top rounded-full bg-green-500 sm:left-[25px]"
            initial={reduceMotion ? false : { scaleY: 0 }}
            animate={{ scaleY: fillFraction }}
            transition={{ duration: reduceMotion ? 0 : 0.9, ease: "easeOut" }}
            style={{ height: "calc(100% - 1.5rem)" }}
          />
          {model.steps.map((step) => (
            <StepCard
              key={step.id}
              step={step}
              nowMs={nowMs}
              onPhoto={openLightbox}
            />
          ))}
        </ol>

        {model.reopened && (
          <div className="mt-4 flex items-start gap-3 rounded-xl border border-amber-500/25 bg-amber-500/5 px-4 py-3">
            <Undo2
              size={15}
              className="mt-0.5 shrink-0 text-amber-600 dark:text-amber-400"
            />
            <p className="text-xs font-medium leading-5 text-[var(--text-body)]">
              Citizen reopened this report. It has looped back to{" "}
              {model.departmentName} for another attempt.
            </p>
          </div>
        )}
      </div>

      {lightboxImage && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm"
          onClick={closeLightbox}
        >
          <button
            className="absolute right-4 top-4 rounded-full p-2 text-white transition-colors hover:bg-white/10"
            onClick={closeLightbox}
            aria-label="Close photo"
          >
            <XCircle size={26} />
          </button>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={lightboxImage}
            alt="Full size"
            className="max-h-[88vh] max-w-full rounded-xl object-contain shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          />
        </div>
      )}
    </div>
  );
}
