
import type { Metadata } from "next";
import Link from "next/link";
import { prisma } from "@/server/db/prisma";
import { getMlaBySlug } from "@/server/stats/mlaStats";
import MlaProfileClient from "@/app/(main)/authorities/_components/MlaProfileClient";
import { PageShell } from "@/app/_components/global/AppSidebar";
import { getStatusStyle } from "@/lib/reports/styleHelpers";
import {
  ChevronLeft, MapPin, ArrowUpRight, TrendingUp, Activity,
  Zap, AlertCircle, FileText, CheckCircle2,
  Clock, Layers, Trophy,
} from "lucide-react";

const UNRESOLVED = [
  "REPORTED",
  "ASSIGNED",
  "IN_PROGRESS",
  "RESOLVED_PENDING_VERIFICATION",
  "REOPENED",
];

const STATUS_CONFIG: Record<string, { label: string }> = {
  REPORTED: { label: "Reported" },
  ASSIGNED: { label: "Assigned" },
  IN_PROGRESS: { label: "In Progress" },
  RESOLVED_PENDING_VERIFICATION: { label: "Pending Verification" },
  CONFIRMED_FIXED: { label: "Confirmed Fixed" },
  REOPENED: { label: "Reopened" },
  REJECTED: { label: "Rejected" },
};

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const mla = await getMlaBySlug(slug);

  return {
    title: mla ? `${mla.mlaName} – MLA Profile` : "MLA Profile",
  };
}

export default async function MlaProfilePage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const mla = await getMlaBySlug(slug);

  if (!mla) {
    return (
      <PageShell>
        <div className="flex min-h-screen items-center justify-center p-10">
          <div className="text-center">
            <h1 className="mb-4 text-2xl font-bold text-gray-900 dark:text-gray-100">
              MLA not found
            </h1>
            <Link
              href="/authorities"
              className="inline-flex items-center gap-2 rounded-md bg-green-600 px-6 py-3 text-sm font-bold text-white no-underline"
            >
              <ChevronLeft size={18} />
              Back to Authorities
            </Link>
          </div>
        </div>
      </PageShell>
    );
  }

  const reports = await prisma.report.findMany({
    where: mla.id
      ? {
          OR: [
            { assignedMlaId: mla.id },
            { constituencyName: mla.constituency },
          ],
        }
      : {
          constituencyName: mla.constituency,
          mlaName: mla.mlaName,
        },
    orderBy: { createdAt: "desc" },
    include: {
      images: {
        where: { isMain: true },
        take: 1,
      },
    },
  });

  const total = reports.length;
  const confirmedFixed = reports.filter(
    (r: any) => r.status === "CONFIRMED_FIXED",
  ).length;
  const pending = reports.filter(
    (r: any) => UNRESOLVED.includes(r.status),
  ).length;
  const reopened = reports.filter(
    (r: any) => r.status === "REOPENED",
  ).length;
  const rejected = reports.filter(
    (r: any) => r.status === "REJECTED",
  ).length;

  const resolutionRate =
    total > 0 ? (confirmedFixed / total) * 100 : 0;

  const confirmedReports = reports.filter(
    (r: any) => r.status === "CONFIRMED_FIXED",
  );

  const avgResolutionDays =
    confirmedReports.length > 0
      ? confirmedReports.reduce(
          (sum: number, r: any) =>
            sum +
            (new Date(r.updatedAt).getTime() -
              new Date(r.createdAt).getTime()) /
              (1000 * 60 * 60 * 24),
          0,
        ) / confirmedReports.length
      : null;

  const ignoredCount = reports.filter((r: any) => {
    if (!UNRESOLVED.includes(r.status)) return false;

    return (
      (Date.now() - new Date(r.createdAt).getTime()) /
        (1000 * 60 * 60 * 24) >=
      30
    );
  }).length;

  const byCategory = reports.reduce(
    (acc: Record<string, number>, r: any) => {
      acc[r.category] = (acc[r.category] ?? 0) + 1;
      return acc;
    },
    {} as Record<string, number>,
  );

  const statusBreakdown = {
    open: pending,
    resolved: confirmedFixed,
    reopened,
    rejected,
  };

  const mapReports = reports
    .filter(
      (r: any) => r.latitude != null && r.longitude != null,
    )
    .map((r: any) => ({
      id: r.id,
      title: r.title,
      status: r.status,
      latitude: r.latitude!,
      longitude: r.longitude!,
    }));

  const leaderboardMlas = await prisma.report
    .groupBy({
      by: ["mlaName", "constituencyName"],
      where: { constituencyName: { not: null } },
      _count: { id: true },
    })
    .then((groups: any[]) =>
      Promise.all(
        groups.map(async (g: any) => {
          const fixed = await prisma.report.count({
            where: {
              mlaName: g.mlaName,
              constituencyName: g.constituencyName,
              status: "CONFIRMED_FIXED",
            },
          });

          return {
            mlaName: g.mlaName!,
            constituency: g.constituencyName!,
            rate:
              g._count.id > 0
                ? (fixed / g._count.id) * 100
                : 0,
          };
        }),
      ),
    );

  const ranked = leaderboardMlas
    .sort((a: any, b: any) => b.rate - a.rate)
    .map((m: any, i: number) => ({
      ...m,
      rank: i + 1,
    }));

  const myRank =
    ranked.find(
      (r: any) =>
        r.mlaName === mla.mlaName &&
        r.constituency === mla.constituency,
    )?.rank ?? null;

  const categoryEntries = Object.entries(byCategory).sort(
    (a: [string, any], b: [string, any]) =>
      (b[1] as number) - (a[1] as number),
  );

  const maxCatCount =
    (categoryEntries[0]?.[1] as number) ?? 1;

  return (
    <PageShell>
      <div className="min-h-screen bg-gray-50/30 dark:bg-[#0b1510]">
        {/* Profile hero */}
        <div className="relative h-64 overflow-hidden bg-gray-900">
          <div className="absolute inset-0 bg-gradient-to-br from-gray-900 via-gray-800 to-green-900/50" />

          <div className="absolute inset-0 opacity-5">
            <div className="absolute right-0 top-0 h-96 w-96 rounded-full bg-green-400 blur-3xl" />
            <div className="absolute bottom-0 left-0 h-64 w-64 rounded-full bg-green-600 blur-3xl" />
          </div>

          <div className="absolute left-4 top-4 z-20 lg:left-8 lg:top-6">
            <Link
              href="/authorities"
              className="flex items-center gap-2 text-[10px] font-bold uppercase tracking-widest text-white/60 no-underline transition-colors hover:text-white lg:text-[11px]"
            >
              <ChevronLeft size={16} />
              <span className="hidden sm:inline">
                Back to Authorities
              </span>
              <span className="sm:hidden">Back</span>
            </Link>
          </div>

          <div className="absolute bottom-0 left-0 z-20 flex w-full flex-col justify-between gap-4 p-4 md:flex-row md:items-end lg:gap-6 lg:p-8">
            <div className="flex min-w-0 items-center gap-4 lg:gap-6">
              <div className="flex h-20 w-20 shrink-0 items-center justify-center overflow-hidden rounded-md border-4 border-white bg-green-600 text-2xl font-bold text-white shadow-2xl lg:h-28 lg:w-28 lg:text-4xl">
                {mla.photoUrl ? (
                  <img
                    src={mla.photoUrl}
                    alt={mla.mlaName}
                    className="h-full w-full object-cover"
                  />
                ) : (
                  mla.mlaName.charAt(0)
                )}
              </div>

              <div className="min-w-0">
                <div className="mb-1.5 flex flex-wrap items-center gap-2 lg:gap-3">
                  <h1 className="text-xl font-bold tracking-tight text-white lg:text-3xl">
                    {mla.mlaName}
                  </h1>

                  {myRank != null && (
                    <span className="rounded-full bg-green-600 px-2.5 py-0.5 text-[9px] font-bold uppercase tracking-widest text-white">
                      #{myRank} Ranked
                    </span>
                  )}
                </div>

                <div className="flex flex-col gap-2 text-xs font-medium text-white/60 sm:flex-row sm:flex-wrap sm:items-center sm:gap-5">
                  <div className="flex items-center gap-1.5">
                    <MapPin
                      size={14}
                      className="shrink-0 text-green-400"
                    />
                    {mla.constituency}
                  </div>

                  {myRank != null && (
                    <div className="flex items-center gap-1.5">
                      <Trophy
                        size={14}
                        className="shrink-0 text-amber-400"
                      />
                      Ranked #{myRank}
                    </div>
                  )}
                </div>
              </div>
            </div>

            <Link
              href="/leaderboard"
              className="flex shrink-0 items-center justify-center gap-2 self-start rounded-md bg-green-600 p-2.5 text-xs font-bold text-white no-underline shadow-xl transition-all hover:scale-105 active:scale-95 md:self-auto lg:px-6 lg:py-3"
              title="View Leaderboard"
            >
              <Trophy size={16} />
              <span className="hidden lg:inline">
                View Leaderboard
              </span>
              <ArrowUpRight
                size={16}
                className="hidden lg:block"
              />
            </Link>
          </div>
        </div>

        <div className="relative z-30 max-w-full overflow-x-hidden p-4 -mt-4 lg:-mt-6 lg:p-8">
          {/* Statistics */}
          <div className="mb-10 grid grid-cols-1 gap-5 md:grid-cols-4">
            <div className="group relative flex items-center justify-between overflow-hidden rounded-md border border-gray-100 bg-white p-6 shadow-xl dark:border-white/10 dark:bg-[#14231a] md:col-span-2">
              <div className="pointer-events-none absolute -bottom-8 -right-8 opacity-[0.04] transition-transform duration-700 group-hover:scale-110">
                <Activity size={140} />
              </div>

              <div className="relative z-10">
                <p className="mb-1.5 text-[9px] font-bold uppercase tracking-widest text-gray-400 dark:text-gray-400">
                  Resolution Rate
                </p>

                <div className="mb-2 text-5xl font-bold tracking-tight text-gray-900 dark:text-gray-100">
                  {resolutionRate.toFixed(1)}
                  <span className="text-xl text-gray-300 dark:text-gray-500">
                    %
                  </span>
                </div>

                <div className="flex items-center gap-1.5 text-xs font-bold text-green-600">
                  <TrendingUp size={14} />
                  {confirmedFixed} total issues resolved
                </div>
              </div>

              <div className="flex h-16 w-16 items-center justify-center rounded-md bg-green-50 dark:bg-green-500/10">
                <Activity
                  size={32}
                  className="text-green-600"
                />
              </div>
            </div>

            <div className="flex flex-col justify-between rounded-md bg-green-600 p-6 text-white shadow-xl">
              <div className="mb-4 flex h-10 w-10 items-center justify-center rounded-md bg-white/20">
                <Zap size={20} />
              </div>

              <div>
                <div className="mb-0.5 text-3xl font-bold tracking-tight">
                  {avgResolutionDays != null
                    ? `${avgResolutionDays.toFixed(1)}d`
                    : "-"}
                </div>
                <p className="text-[9px] font-bold uppercase tracking-widest text-white/60">
                  Avg Resolution Time
                </p>
              </div>
            </div>

            <div className="flex flex-col justify-between rounded-md border border-gray-100 bg-white p-6 shadow-xl dark:border-white/10 dark:bg-[#14231a]">
              <div className="mb-4 flex h-10 w-10 items-center justify-center rounded-md bg-red-50 text-red-500 dark:bg-red-500/10 dark:text-red-400">
                <AlertCircle size={20} />
              </div>

              <div>
                <div className="mb-0.5 text-3xl font-bold tracking-tight text-gray-900 dark:text-gray-100">
                  {ignoredCount}
                </div>
                <p className="text-[9px] font-bold uppercase tracking-widest text-gray-400 dark:text-gray-400">
                  Critical Backlog (30+ days)
                </p>
              </div>
            </div>
          </div>

          <div className="space-y-10">
            <div className="grid grid-cols-1 gap-8 lg:grid-cols-3">
              {/* Recent issues */}
              <div className="space-y-5 lg:col-span-2">
                <div className="flex items-center justify-between">
                  <h2 className="flex items-center gap-2.5 text-xl font-bold text-gray-900 dark:text-gray-100">
                    <FileText
                      className="text-green-600"
                      size={20}
                    />
                    Recent Issues in Jurisdiction
                  </h2>

                  <Link
                    href="/feed"
                    className="rounded-md border border-gray-200 bg-white px-3.5 py-1.5 text-[10px] font-bold text-gray-500 no-underline transition-colors hover:border-green-300 hover:text-green-600 dark:border-white/10 dark:bg-[#14231a] dark:text-gray-300"
                  >
                    All Issues
                  </Link>
                </div>

                <div className="space-y-4">
                  {reports.slice(0, 6).map((r: any) => {
                    const main = r.images[0];
                    const imgSrc = main ? main.url : null;
                    const sc = STATUS_CONFIG[r.status] ?? {
                      label: r.status,
                    };
                    const statusStyle = getStatusStyle(r.status);

                    return (
                      <Link
                        key={r.id}
                        href={`/reports/${r.id}`}
                        className="group flex gap-4 overflow-hidden rounded-md border border-gray-100 bg-white no-underline shadow-sm transition-all hover:-translate-y-0.5 hover:shadow-lg dark:border-white/10 dark:bg-[#14231a]"
                      >
                        <div className="h-24 w-24 shrink-0 overflow-hidden bg-green-50 dark:bg-green-500/10">
                          {imgSrc ? (
                            <img
                              src={imgSrc}
                              alt=""
                              className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-110"
                            />
                          ) : (
                            <div className="flex h-full w-full items-center justify-center">
                              <FileText
                                size={20}
                                className="text-green-600/30"
                              />
                            </div>
                          )}
                        </div>

                        <div className="flex min-w-0 flex-1 flex-col justify-between p-4">
                          <div>
                            <div className="mb-1.5 flex items-start justify-between gap-3">
                              <h3 className="line-clamp-1 text-sm font-bold text-gray-900 transition-colors group-hover:text-green-600 dark:text-gray-100">
                                {r.title}
                              </h3>

                              <span
                                className="flex-shrink-0 rounded-full px-2.5 py-0.5 text-[9px] font-bold"
                                style={statusStyle}
                              >
                                {sc.label}
                              </span>
                            </div>

                            <p className="text-[10px] font-bold uppercase tracking-widest text-gray-400 dark:text-gray-400">
                              {r.category.replaceAll("_", " ")} · {r.areaName}
                            </p>
                          </div>

                          <div className="mt-2 flex items-center justify-between border-t border-gray-50 pt-2 dark:border-white/10">
                            <span className="text-[9px] font-medium text-gray-400 dark:text-gray-400">
                              {new Date(r.createdAt).toLocaleDateString(
                                "en-IN",
                                {
                                  day: "numeric",
                                  month: "short",
                                  year: "numeric",
                                },
                              )}
                            </span>

                            <div className="flex items-center gap-1 text-[10px] font-bold text-green-600 transition-all group-hover:gap-1.5">
                              View Details
                              <ArrowUpRight size={12} />
                            </div>
                          </div>
                        </div>
                      </Link>
                    );
                  })}

                  {reports.length === 0 && (
                    <div className="rounded-md border border-gray-100 bg-white py-10 text-center dark:border-white/10 dark:bg-[#14231a]">
                      <p className="text-xs font-bold text-gray-400 dark:text-gray-400">
                        No issues reported in this jurisdiction yet.
                      </p>
                    </div>
                  )}
                </div>
              </div>

              {/* Sidebar summaries */}
              <div className="space-y-6">
                <div className="rounded-md border border-gray-100 bg-white p-6 shadow-lg dark:border-white/10 dark:bg-[#14231a]">
                  <h3 className="mb-6 flex items-center gap-2 text-base font-bold text-gray-900 dark:text-gray-100">
                    <Layers
                      size={16}
                      className="text-green-600"
                    />
                    Issue Distribution
                  </h3>

                  <div className="space-y-4">
                    {categoryEntries.slice(0, 6).map(
                      ([cat, count]: [string, any]) => (
                        <div key={cat}>
                          <div className="mb-1.5 flex items-center justify-between">
                            <span className="text-[9px] font-bold uppercase tracking-widest text-gray-400 dark:text-gray-400">
                              {cat.replaceAll("_", " ")}
                            </span>

                            <span className="text-[10px] font-bold text-gray-900 dark:text-gray-100">
                              {(count as number)} Reports
                            </span>
                          </div>

                          <div className="h-1 overflow-hidden rounded-full bg-green-50 dark:bg-green-500/10">
                            <div
                              className="h-full rounded-full bg-green-600"
                              style={{
                                width: `${((count as number) / maxCatCount) * 100}%`,
                              }}
                            />
                          </div>
                        </div>
                      ),
                    )}

                    {categoryEntries.length === 0 && (
                      <p className="py-2 text-center text-xs text-gray-400 dark:text-gray-400">
                        No category data
                      </p>
                    )}
                  </div>
                </div>

                <div className="group relative overflow-hidden rounded-md border border-gray-100 bg-white p-6 shadow-lg dark:border-white/10 dark:bg-[#14231a]">
                  <h3 className="relative z-10 mb-6 text-base font-bold text-gray-900 dark:text-gray-100">
                    Ward Summary
                  </h3>

                  <div className="relative z-10 space-y-4">
                    {[
                      {
                        label: "Total Issues",
                        value: total,
                        icon: FileText,
                        color: "text-green-600",
                        bg: "bg-green-50 dark:bg-green-500/10",
                      },
                      {
                        label: "Confirmed Fixed",
                        value: confirmedFixed,
                        icon: CheckCircle2,
                        color: "text-green-600",
                        bg: "bg-green-50 dark:bg-green-500/10",
                      },
                      {
                        label: "Pending",
                        value: pending,
                        icon: Clock,
                        color: "text-amber-500",
                        bg: "bg-amber-50 dark:bg-amber-500/10",
                      },
                      {
                        label: "Reopened",
                        value: reopened,
                        icon: AlertCircle,
                        color: "text-red-500 dark:text-red-400",
                        bg: "bg-red-50 dark:bg-red-500/10",
                      },
                    ].map((stat) => (
                      <div
                        key={stat.label}
                        className="flex items-center gap-3"
                      >
                        <div
                          className={`flex h-9 w-9 items-center justify-center rounded-md ${stat.bg}`}
                        >
                          <stat.icon
                            size={16}
                            className={stat.color}
                          />
                        </div>

                        <div className="flex flex-1 items-center justify-between">
                          <p className="text-[9px] font-bold uppercase tracking-widest text-gray-400 dark:text-gray-400">
                            {stat.label}
                          </p>
                          <p className="text-xs font-bold text-gray-900 dark:text-gray-100">
                            {stat.value}
                          </p>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>

            <div className="w-full">
              <MlaProfileClient
                byCategory={byCategory}
                statusBreakdown={statusBreakdown}
                mapReports={mapReports}
              />
            </div>
          </div>
        </div>
      </div>
    </PageShell>
  );
}
