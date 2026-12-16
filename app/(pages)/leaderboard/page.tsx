
import type { Metadata } from "next";
import Link from "next/link";
import { prisma } from "@/lib/prisma";
import {
  getMlaStatsFromReports,
  type MlaStatsRow,
} from "@/lib/mlaStats";
import StatsCharts from "@/app/(pages)/leaderboard/_components/StatsCharts";
import { PageShell } from "@/components/global/AppSidebar";
import {
  Trophy,
  Leaf,
  Activity,
  AlertTriangle,
  Clock,
  CheckCircle2,
  XCircle,
  TrendingUp,
  ChevronUp,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Building2,
  Search,
  Shield,
  ArrowUpRight,
  Users,
  MapPin,
  Medal,
  BarChart3,
  CalendarDays,
  Sparkles,
} from "lucide-react";

export const metadata: Metadata = {
  title: "Leaderboard & Authorities",
};

const MUNICIPAL_BODIES = [
  {
    name: "GHMC",
    fullName: "Greater Hyderabad Municipal Corporation",
    description: "Civil infrastructure, roads, sanitation and parks.",
    category: "Civic infrastructure",
    icon: Building2,
    accent: "text-green-500",
    surface: "bg-green-500/10",
  },
  {
    name: "HMWSSB",
    fullName: "Hyderabad Metro Water Supply",
    description: "Water supply and sewerage across Hyderabad.",
    category: "Water management",
    icon: Activity,
    accent: "text-green-500",
    surface: "bg-green-500/10",
  },
  {
    name: "TSSPDCL",
    fullName: "Telangana Southern Power Distribution",
    description: "Electricity distribution, street lighting and outages.",
    category: "Power distribution",
    icon: Shield,
    accent: "text-amber-500",
    surface: "bg-amber-500/10",
  },
];

type SortKey = "overall" | "rate" | "fixed" | "ignored" | "reopened";

function sortMlas(mlas: MlaStatsRow[], key: SortKey): MlaStatsRow[] {
  const copy = [...mlas];

  switch (key) {
    case "overall":
    case "rate":
      return copy.sort((a, b) => b.resolutionRate - a.resolutionRate);
    case "fixed":
      return copy.sort((a, b) => b.confirmedFixed - a.confirmedFixed);
    case "ignored":
      return copy.sort((a, b) => b.ignoredCount - a.ignoredCount);
    case "reopened":
      return copy.sort((a, b) => b.reopened - a.reopened);
    default:
      return copy;
  }
}

const SORT_TABS: { key: SortKey; label: string }[] = [
  { key: "overall", label: "Overall score" },
  { key: "rate", label: "Resolution rate" },
  { key: "fixed", label: "Most fixed" },
  { key: "ignored", label: "Most ignored" },
  { key: "reopened", label: "Most reopened" },
];

function SectionHeading({
  eyebrow,
  title,
  description,
}: {
  eyebrow?: string;
  title: string;
  description?: string;
}) {
  return (
    <div className="mb-6">
      {eyebrow && (
        <p className="mb-2 text-xs font-semibold uppercase tracking-[0.14em] text-primary">
          {eyebrow}
        </p>
      )}
      <h2 className="text-xl font-semibold tracking-tight text-foreground sm:text-2xl">
        {title}
      </h2>
      {description && (
        <p className="mt-1.5 text-sm text-muted-foreground">{description}</p>
      )}
    </div>
  );
}

const LEADERBOARD_PAGE_SIZE = 15;
const DIRECTORY_PAGE_SIZE = 12;

function buildLeaderboardHref(params: {
  sort?: string;
  q?: string;
  page?: number;
  dirPage?: number;
}) {
  const sp = new URLSearchParams();
  if (params.sort && params.sort !== "overall") sp.set("sort", params.sort);
  if (params.q && params.q.trim()) sp.set("q", params.q.trim());
  if (params.page && params.page > 1) sp.set("page", String(params.page));
  if (params.dirPage && params.dirPage > 1) sp.set("dirPage", String(params.dirPage));
  const qs = sp.toString();
  return qs ? `/leaderboard?${qs}` : "/leaderboard";
}

export default async function LeaderboardPage({
  searchParams,
}: {
  searchParams: Promise<{ sort?: string; q?: string; page?: string; dirPage?: string }>;
}) {
  const { sort = "overall", q, page, dirPage } = await searchParams;

  const sortKey = (
    ["overall", "rate", "fixed", "ignored", "reopened"].includes(sort)
      ? sort
      : "overall"
  ) as SortKey;

  const mlas = await getMlaStatsFromReports();
  const sorted = sortMlas(mlas, sortKey);

  const totalLeaderboardPages = Math.max(1, Math.ceil(sorted.length / LEADERBOARD_PAGE_SIZE));
  const currentPage = Math.min(
    totalLeaderboardPages,
    Math.max(1, Number.parseInt(page ?? "1", 10) || 1)
  );
  const leaderboardStart = (currentPage - 1) * LEADERBOARD_PAGE_SIZE;
  const paginatedLeaderboard = sorted.slice(
    leaderboardStart,
    leaderboardStart + LEADERBOARD_PAGE_SIZE
  );

  const top5 = [...mlas]
    .sort((a, b) => b.resolutionRate - a.resolutionRate)
    .slice(0, 5);

  const bottom5 = [...mlas]
    .sort((a, b) => a.resolutionRate - b.resolutionRate)
    .slice(0, 5);

  const query = (q ?? "").trim().toLowerCase();

  const filteredMlas = query
    ? mlas.filter(
        (mla) =>
          mla.mlaName.toLowerCase().includes(query) ||
          mla.constituency.toLowerCase().includes(query)
      )
    : mlas;

  const sortedAuthMlas = [...filteredMlas].sort(
    (a, b) => b.resolutionRate - a.resolutionRate
  );

  const totalDirPages = Math.max(1, Math.ceil(sortedAuthMlas.length / DIRECTORY_PAGE_SIZE));
  const currentDirPage = Math.min(
    totalDirPages,
    Math.max(1, Number.parseInt(dirPage ?? "1", 10) || 1)
  );
  const dirStart = (currentDirPage - 1) * DIRECTORY_PAGE_SIZE;
  const paginatedAuthMlas = sortedAuthMlas.slice(dirStart, dirStart + DIRECTORY_PAGE_SIZE);

  const now = new Date();
  const thisMonthStart = new Date(now.getFullYear(), now.getMonth(), 1);
  const lastMonthStart = new Date(now.getFullYear(), now.getMonth() - 1, 1);

  const [
    totalReports,
    confirmedThisMonth,
    confirmedLastMonth,
    byCategory,
  ] = await Promise.all([
    prisma.report.count(),
    prisma.report.count({
      where: {
        status: "CONFIRMED_FIXED",
        updatedAt: { gte: thisMonthStart },
      },
    }),
    prisma.report.count({
      where: {
        status: "CONFIRMED_FIXED",
        updatedAt: {
          gte: lastMonthStart,
          lt: thisMonthStart,
        },
      },
    }),
    prisma.report.groupBy({
      by: ["category"],
      _count: { id: true },
    }),
  ]);

  const confirmedTotal = await prisma.report.count({
    where: { status: "CONFIRMED_FIXED" },
  });

  const resolutionRate =
    totalReports > 0 ? (confirmedTotal / totalReports) * 100 : 0;

  const confirmedReports = await prisma.report.findMany({
    where: { status: "CONFIRMED_FIXED" },
    select: { createdAt: true, updatedAt: true },
  });

  const avgDays =
    confirmedReports.length > 0
      ? confirmedReports.reduce(
          (sum, report) =>
            sum +
            (new Date(report.updatedAt).getTime() -
              new Date(report.createdAt).getTime()) /
              (1000 * 60 * 60 * 24),
          0
        ) / confirmedReports.length
      : 0;

  const escalatedCount = await prisma.report.count({
    where: {
      status: {
        in: [
          "REPORTED",
          "ASSIGNED",
          "IN_PROGRESS",
          "RESOLVED_PENDING_VERIFICATION",
          "REOPENED",
        ],
      },
      createdAt: {
        lt: new Date(Date.now() - 30 * 24 * 60 * 60 * 1000),
      },
    },
  });

  const civicScore = Math.round(
    Math.min(
      100,
      resolutionRate * 0.5 +
        (100 - Math.min(escalatedCount * 2, 50)) +
        (avgDays <= 7 ? 15 : avgDays <= 14 ? 10 : avgDays <= 30 ? 5 : 0)
    )
  );

  const categoryData = byCategory
    .map((category) => ({
      name: category.category.replace(/_/g, " "),
      count: category._count.id,
    }))
    .sort((a, b) => b.count - a.count);

  const monthLabel = now.toLocaleString("default", {
    month: "long",
    year: "numeric",
  });

  const top3 = sorted.slice(0, 3);

  const stats = [
    {
      label: "Total reports",
      value: totalReports.toLocaleString(),
      icon: AlertTriangle,
      accent: "text-amber-500",
      surface: "bg-amber-500/10",
      description: "All reported civic issues",
    },
    {
      label: "Resolution rate",
      value: `${resolutionRate.toFixed(1)}%`,
      icon: TrendingUp,
      accent: "text-green-500",
      surface: "bg-green-500/10",
      description: `${confirmedTotal.toLocaleString()} confirmed fixed`,
    },
    {
      label: "Average fix time",
      value: avgDays > 0 ? `${avgDays.toFixed(1)}d` : "-",
      icon: Clock,
      accent: "text-green-500",
      surface: "bg-green-500/10",
      description: "Time to confirmed resolution",
    },
    {
      label: "Long-running issues",
      value: escalatedCount.toLocaleString(),
      icon: XCircle,
      accent: "text-rose-500",
      surface: "bg-rose-500/10",
      description: "Open for more than 30 days",
    },
  ];

  return (
    <PageShell>
      <main className="min-w-0 overflow-x-hidden px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
        <div className="mx-auto w-full max-w-[1600px] space-y-10">
          {/* Page header */}
          <section className="flex flex-col justify-between gap-5 sm:flex-row sm:items-end">
            <div>
              <div className="mb-3 flex items-center gap-2">
                <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-primary/10 text-primary">
                  <BarChart3 size={15} />
                </span>
                <span className="text-xs font-semibold uppercase tracking-[0.14em] text-primary">
                  Civic intelligence
                </span>
              </div>

              <h1 className="text-2xl font-semibold tracking-tight text-foreground sm:text-3xl lg:text-4xl">
                Civic performance
              </h1>

              <p className="mt-2 max-w-2xl text-sm leading-6 text-muted-foreground sm:text-base">
                Monitor Hyderabad&apos;s civic health, track resolution
                performance and discover how local representatives are
                performing.
              </p>
            </div>

            <div className="flex w-fit items-center gap-2 rounded-xl border border-border bg-card px-4 py-3 shadow-sm">
              <CalendarDays size={16} className="text-primary" />
              <span className="text-sm font-medium text-foreground">
                {monthLabel}
              </span>
            </div>
          </section>

          {/* Civic score and statistics */}
          <section className="grid grid-cols-1 gap-4 xl:grid-cols-5">
            <div className="relative overflow-hidden rounded-2xl border border-green-400/30 bg-gradient-to-br from-green-500 via-green-600 to-green-700 p-6 text-white shadow-lg shadow-green-900/10 sm:p-8 xl:col-span-2">
              <div className="pointer-events-none absolute -right-10 -top-10 h-52 w-52 rounded-full border border-white/10" />
              <div className="pointer-events-none absolute -right-2 -top-2 h-36 w-36 rounded-full border border-white/10" />
              <Activity
                size={150}
                className="pointer-events-none absolute -bottom-8 -right-8 opacity-[0.08]"
              />

              <div className="relative z-10 flex h-full flex-col justify-between gap-8">
                <div className="flex items-center justify-between">
                  <div className="flex h-11 w-11 items-center justify-center rounded-xl border border-white/15 bg-white/10">
                    <Activity size={21} />
                  </div>

                  <span className="inline-flex items-center gap-2 rounded-full border border-white/20 bg-white/10 px-3 py-1.5 text-[10px] font-semibold uppercase tracking-wider text-white">
                    <span className="h-1.5 w-1.5 rounded-full bg-green-200" />
                    Monthly snapshot
                  </span>
                </div>

                <div>
                  <div className="flex items-baseline gap-2">
                    <span className="text-5xl font-semibold tracking-tight sm:text-6xl">
                      {civicScore}
                    </span>
                    <span className="text-lg font-medium text-white/70">
                      /100
                    </span>
                  </div>

                  <h2 className="mt-2 text-lg font-semibold">
                    Hyderabad Civic Health
                  </h2>

                  <p className="mt-2 flex items-center gap-2 text-sm text-white/85">
                    <CheckCircle2 size={15} className="text-green-100" />
                    {confirmedThisMonth.toLocaleString()} issues confirmed
                    fixed this month
                  </p>
                </div>

                <div className="flex items-center justify-between border-t border-white/20 pt-4">
                  <span className="text-xs text-white/70">
                    Previous month
                  </span>
                  <span className="text-sm font-semibold text-white">
                    {confirmedLastMonth.toLocaleString()} fixed
                  </span>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4 sm:grid-cols-2 xl:col-span-3">
              {stats.map((stat) => {
                const Icon = stat.icon;

                return (
                  <div
                    key={stat.label}
                    className="flex min-h-[145px] flex-col justify-between rounded-2xl border border-border bg-card p-4 shadow-sm transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md sm:p-5"
                  >
                    <div
                      className={`flex h-10 w-10 items-center justify-center rounded-xl ${stat.surface} ${stat.accent}`}
                    >
                      <Icon size={19} />
                    </div>

                    <div>
                      <p className="text-2xl font-semibold tracking-tight text-foreground sm:text-3xl">
                        {stat.value}
                      </p>
                      <p className="mt-1 text-sm font-medium text-foreground">
                        {stat.label}
                      </p>
                      <p className="mt-1 text-xs text-muted-foreground">
                        {stat.description}
                      </p>
                    </div>
                  </div>
                );
              })}
            </div>
          </section>

          {/* Analytics */}
          <section>
            <SectionHeading
              eyebrow="Performance analytics"
              title="Understand the bigger picture"
              description="Explore issue distribution and compare representative performance."
            />

            <div className="grid grid-cols-1 gap-5 xl:grid-cols-3">
              <div className="rounded-2xl border border-border bg-card p-5 shadow-sm sm:p-6 xl:col-span-1">
                <div className="mb-5 flex items-center justify-between">
                  <div>
                    <h3 className="font-semibold text-foreground">
                      Issues by category
                    </h3>
                    <p className="mt-1 text-xs text-muted-foreground">
                      Distribution of reported issues
                    </p>
                  </div>
                  <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-primary/10 text-primary">
                    <BarChart3 size={17} />
                  </div>
                </div>

                <StatsCharts data={categoryData} />
              </div>

              <div className="rounded-2xl border border-border bg-card p-5 shadow-sm sm:p-6">
                <div className="mb-5 flex items-center justify-between">
                  <div>
                    <h3 className="font-semibold text-foreground">
                      Top performers
                    </h3>
                    <p className="mt-1 text-xs text-muted-foreground">
                      Highest resolution rates
                    </p>
                  </div>
                  <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-green-500/10 text-green-500">
                    <Trophy size={17} />
                  </span>
                </div>

                <div className="space-y-2.5">
                  {top5.length === 0 ? (
                    <p className="py-8 text-center text-sm text-muted-foreground">
                      No representative data available yet.
                    </p>
                  ) : (
                    top5.map((mla, index) => (
                      <Link
                        key={mla.slug}
                        href={`/authorities/mla/${mla.slug}`}
                        className="group flex items-center justify-between gap-3 rounded-xl border border-transparent bg-muted/40 p-3 transition-colors hover:border-green-500/20 hover:bg-green-500/5"
                      >
                        <div className="flex min-w-0 items-center gap-3">
                          <span
                            className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-xs font-bold ${
                              index === 0
                                ? "bg-amber-500/15 text-amber-600"
                                : "bg-muted text-muted-foreground"
                            }`}
                          >
                            {index + 1}
                          </span>

                          <div className="flex h-9 w-9 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-border bg-muted text-xs font-semibold text-primary">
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
                            <p className="truncate text-sm font-semibold text-foreground group-hover:text-primary">
                              {mla.mlaName}
                            </p>
                            <p className="truncate text-xs text-muted-foreground">
                              {mla.constituency}
                            </p>
                          </div>
                        </div>

                        <span className="flex shrink-0 items-center gap-1 text-sm font-semibold text-green-500">
                          <ChevronUp size={14} />
                          {mla.resolutionRate.toFixed(0)}%
                        </span>
                      </Link>
                    ))
                  )}
                </div>
              </div>

              <div className="rounded-2xl border border-border bg-card p-5 shadow-sm sm:p-6">
                <div className="mb-5 flex items-center justify-between">
                  <div>
                    <h3 className="font-semibold text-foreground">
                      Needs attention
                    </h3>
                    <p className="mt-1 text-xs text-muted-foreground">
                      Lowest resolution rates
                    </p>
                  </div>
                  <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-rose-500/10 text-rose-500">
                    <AlertTriangle size={17} />
                  </span>
                </div>

                <div className="space-y-2.5">
                  {bottom5.length === 0 ? (
                    <p className="py-8 text-center text-sm text-muted-foreground">
                      No representative data available yet.
                    </p>
                  ) : (
                    bottom5.map((mla, index) => (
                      <Link
                        key={mla.slug}
                        href={`/authorities/mla/${mla.slug}`}
                        className="group flex items-center justify-between gap-3 rounded-xl border border-transparent bg-muted/40 p-3 transition-colors hover:border-rose-500/20 hover:bg-rose-500/5"
                      >
                        <div className="flex min-w-0 items-center gap-3">
                          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-rose-500/10 text-xs font-bold text-rose-500">
                            {index + 1}
                          </span>

                          <div className="flex h-9 w-9 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-border bg-muted text-xs font-semibold text-primary">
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
                            <p className="truncate text-sm font-semibold text-foreground group-hover:text-primary">
                              {mla.mlaName}
                            </p>
                            <p className="truncate text-xs text-muted-foreground">
                              {mla.constituency}
                            </p>
                          </div>
                        </div>

                        <span className="flex shrink-0 items-center gap-1 text-sm font-semibold text-rose-500">
                          <ChevronDown size={14} />
                          {mla.resolutionRate.toFixed(0)}%
                        </span>
                      </Link>
                    ))
                  )}
                </div>
              </div>
            </div>
          </section>

          {/* Rankings */}
          <section>
            <SectionHeading
              eyebrow="Representative accountability"
              title="MLA performance rankings"
              description="Compare elected representatives using verified civic issue resolution data."
            />

            <div className="mb-5 flex flex-wrap gap-2">
              {SORT_TABS.map((tab) => (
                <Link
                  key={tab.key}
                  href={`/leaderboard?sort=${tab.key}`}
                  className={`rounded-xl border px-3.5 py-2 text-xs font-semibold transition-all ${
                    sortKey === tab.key
                      ? "border-primary bg-primary text-primary-foreground shadow-sm"
                      : "border-border bg-card text-muted-foreground hover:border-primary/40 hover:text-foreground"
                  }`}
                >
                  {tab.label}
                </Link>
              ))}
            </div>

            {top3.length > 0 && (
              <div className="mb-5 grid grid-cols-1 gap-4 md:grid-cols-3">
                {top3.map((mla, index) => (
                  <Link
                    key={mla.slug}
                    href={`/authorities/mla/${mla.slug}`}
                    className={`group relative overflow-hidden rounded-2xl border p-5 transition-all duration-200 hover:-translate-y-1 hover:shadow-lg ${
                      index === 0
                        ? "border-green-400/30 bg-gradient-to-br from-green-500 to-green-700 text-white shadow-md shadow-green-900/10"
                        : "border-border bg-card text-foreground shadow-sm hover:border-primary/30"
                    }`}
                  >
                    <Trophy
                      size={110}
                      className={`pointer-events-none absolute -bottom-5 -right-5 ${
                        index === 0 ? "text-white/10" : "text-primary/5"
                      }`}
                    />

                    <div className="relative z-10">
                      <div className="mb-5 flex items-center justify-between">
                        <span
                          className={`flex h-10 w-10 items-center justify-center rounded-xl text-sm font-bold ${
                            index === 0
                              ? "bg-white/15 text-white"
                              : "bg-primary/10 text-primary"
                          }`}
                        >
                          #{index + 1}
                        </span>
                        {index === 0 ? (
                          <Medal size={21} className="text-amber-300" />
                        ) : (
                          <TrendingUp
                            size={19}
                            className="text-green-500"
                          />
                        )}
                      </div>

                      <h3 className="truncate text-lg font-semibold">
                        {mla.mlaName}
                      </h3>

                      <p
                        className={`mt-1 flex items-center gap-1.5 text-xs ${
                          index === 0
                            ? "text-white/75"
                            : "text-muted-foreground"
                        }`}
                      >
                        <MapPin size={12} />
                        {mla.constituency}
                      </p>

                      <div className="mt-6 flex items-end justify-between">
                        <div>
                          <p className="text-3xl font-semibold tracking-tight">
                            {mla.resolutionRate.toFixed(1)}%
                          </p>
                          <p
                            className={`mt-1 text-[10px] font-semibold uppercase tracking-wider ${
                              index === 0
                                ? "text-white/75"
                                : "text-muted-foreground"
                            }`}
                          >
                            Resolution rate
                          </p>
                        </div>
                        <ArrowUpRight
                          size={18}
                          className={
                            index === 0
                              ? "text-white/80"
                              : "text-muted-foreground transition-transform group-hover:-translate-y-1 group-hover:translate-x-1"
                          }
                        />
                      </div>
                    </div>
                  </Link>
                ))}
              </div>
            )}

            <div className="overflow-hidden rounded-2xl border border-border bg-card shadow-sm">
              <div className="flex flex-col gap-2 border-b border-border px-5 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-6">
                <div>
                  <h3 className="font-semibold text-foreground">
                    Representative leaderboard
                  </h3>
                  <p className="mt-1 text-xs text-muted-foreground">
                    {sorted.length} representatives ranked by performance
                  </p>
                </div>

                <span className="w-fit rounded-lg bg-primary/10 px-3 py-1.5 text-xs font-semibold capitalize text-primary">
                  {sortKey.replace(/_/g, " ")} ranking
                </span>
              </div>

              {sorted.length === 0 ? (
                <div className="px-6 py-16 text-center">
                  <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-2xl bg-muted text-muted-foreground">
                    <Trophy size={22} />
                  </div>
                  <p className="font-semibold text-foreground">
                    No ranking data available
                  </p>
                  <p className="mt-1 text-sm text-muted-foreground">
                    Reports will populate the leaderboard as data becomes
                    available.
                  </p>
                </div>
              ) : (
                <>
                  {/* Mobile leaderboard */}
                  <div className="divide-y divide-border lg:hidden">
                    {paginatedLeaderboard.map((mla, index) => {
                      const rank = leaderboardStart + index + 1;
                      const isTopThree = rank <= 3;

                      return (
                        <Link
                          key={`${mla.mlaName}-${mla.constituency}-mobile`}
                          href={`/authorities/mla/${mla.slug}`}
                          className="flex items-start gap-3 px-4 py-4 transition-colors hover:bg-muted/40"
                        >
                          <span
                            className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-xs font-bold ${
                              isTopThree
                                ? "bg-primary text-primary-foreground"
                                : "bg-muted text-muted-foreground"
                            }`}
                          >
                            #{rank}
                          </span>

                          <div className="min-w-0 flex-1">
                            <p className="truncate text-sm font-semibold text-foreground">
                              {mla.mlaName}
                            </p>
                            <p className="mt-0.5 truncate text-xs text-muted-foreground">
                              {mla.constituency}
                            </p>

                            <div className="mt-3 flex flex-wrap gap-2">
                              <span className="inline-flex items-center gap-1 rounded-lg bg-green-500/10 px-2 py-1 text-[10px] font-semibold text-green-600">
                                <CheckCircle2 size={12} />
                                {mla.resolutionRate.toFixed(0)}%
                              </span>
                              <span className="inline-flex items-center gap-1 rounded-lg bg-muted px-2 py-1 text-[10px] font-semibold text-muted-foreground">
                                <CheckCircle2 size={12} />
                                {mla.confirmedFixed} fixed
                              </span>
                              <span className="inline-flex items-center gap-1 rounded-lg bg-amber-500/10 px-2 py-1 text-[10px] font-semibold text-amber-600">
                                <Clock size={12} />
                                {mla.pending} pending
                              </span>
                            </div>
                          </div>

                          <ChevronRight
                            size={17}
                            className="mt-1 shrink-0 text-muted-foreground"
                          />
                        </Link>
                      );
                    })}
                  </div>

                  {/* Desktop leaderboard */}
                  <div className="hidden overflow-x-auto lg:block">
                    <table className="w-full min-w-[850px] text-left">
                      <thead>
                        <tr className="border-b border-border bg-muted/40">
                          {[
                            "Rank",
                            "Representative",
                            "Resolution",
                            "Fixed",
                            "Pending",
                            "Avg. days",
                            "Reopened",
                            "Ignored",
                          ].map((heading) => (
                            <th
                              key={heading}
                              className="whitespace-nowrap px-5 py-4 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground"
                            >
                              {heading}
                            </th>
                          ))}
                        </tr>
                      </thead>

                      <tbody>
                        {paginatedLeaderboard.map((mla, index) => {
                          const rank = leaderboardStart + index + 1;
                          const isTopThree = rank <= 3;

                          return (
                            <tr
                              key={`${mla.mlaName}-${mla.constituency}`}
                              className="border-b border-border/70 transition-colors last:border-0 hover:bg-muted/30"
                            >
                              <td className="px-5 py-4">
                                <span
                                  className={`flex h-8 w-8 items-center justify-center rounded-lg text-xs font-bold ${
                                    isTopThree
                                      ? "bg-primary/10 text-primary"
                                      : "bg-muted text-muted-foreground"
                                  }`}
                                >
                                  {rank}
                                </span>
                              </td>

                              <td className="px-5 py-4">
                                <Link
                                  href={`/authorities/mla/${mla.slug}`}
                                  className="group flex items-center gap-3"
                                >
                                  <div className="flex h-9 w-9 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-border bg-muted text-sm font-semibold text-primary">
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
                                    <p className="truncate text-sm font-semibold text-foreground transition-colors group-hover:text-primary">
                                      {mla.mlaName}
                                    </p>
                                    <p className="mt-0.5 truncate text-xs text-muted-foreground">
                                      {mla.constituency}
                                    </p>
                                  </div>
                                </Link>
                              </td>

                              <td className="px-5 py-4">
                                <div className="flex items-center gap-2">
                                  <div className="h-1.5 w-16 overflow-hidden rounded-full bg-muted">
                                    <div
                                      className="h-full rounded-full bg-primary transition-all"
                                      style={{
                                        width: `${Math.min(
                                          100,
                                          Math.max(0, mla.resolutionRate)
                                        )}%`,
                                      }}
                                    />
                                  </div>
                                  <span className="text-xs font-semibold tabular-nums text-foreground">
                                    {mla.resolutionRate.toFixed(1)}%
                                  </span>
                                </div>
                              </td>

                              <td className="px-5 py-4">
                                <span className="flex items-center gap-1.5 text-xs font-semibold text-green-600">
                                  <CheckCircle2 size={14} />
                                  {mla.confirmedFixed}
                                </span>
                              </td>

                              <td className="px-5 py-4">
                                <span className="flex items-center gap-1.5 text-xs font-semibold text-amber-600">
                                  <Clock size={14} />
                                  {mla.pending}
                                </span>
                              </td>

                              <td className="px-5 py-4 text-xs font-medium text-foreground">
                                {mla.avgResolutionDays != null
                                  ? `${mla.avgResolutionDays.toFixed(1)}d`
                                  : "-"}
                              </td>

                              <td className="px-5 py-4">
                                <span className="flex items-center gap-1.5 text-xs font-semibold text-rose-500">
                                  <AlertTriangle size={14} />
                                  {mla.reopened}
                                </span>
                              </td>

                              <td className="px-5 py-4">
                                <span className="flex items-center gap-1.5 text-xs font-semibold text-muted-foreground">
                                  <XCircle size={14} />
                                  {mla.ignoredCount}
                                </span>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>

                  {totalLeaderboardPages > 1 && (
                    <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border px-5 py-4">
                      <p className="text-xs text-muted-foreground">
                        Showing {leaderboardStart + 1}–{Math.min(leaderboardStart + LEADERBOARD_PAGE_SIZE, sorted.length)} of {sorted.length} representatives
                      </p>
                      <div className="flex items-center gap-2">
                        <Link
                          href={buildLeaderboardHref({ sort, q, page: Math.max(1, currentPage - 1), dirPage: currentDirPage })}
                          aria-disabled={currentPage <= 1}
                          className={`inline-flex items-center gap-1 rounded-lg border border-border px-3 py-1.5 text-xs font-medium transition-colors ${
                            currentPage <= 1
                              ? "pointer-events-none opacity-40"
                              : "bg-card text-foreground hover:bg-muted"
                          }`}
                        >
                          <ChevronLeft size={14} />
                          Prev
                        </Link>
                        <span className="px-2 text-xs font-medium text-muted-foreground">
                          Page {currentPage} of {totalLeaderboardPages}
                        </span>
                        <Link
                          href={buildLeaderboardHref({ sort, q, page: Math.min(totalLeaderboardPages, currentPage + 1), dirPage: currentDirPage })}
                          aria-disabled={currentPage >= totalLeaderboardPages}
                          className={`inline-flex items-center gap-1 rounded-lg border border-border px-3 py-1.5 text-xs font-medium transition-colors ${
                            currentPage >= totalLeaderboardPages
                              ? "pointer-events-none opacity-40"
                              : "bg-card text-foreground hover:bg-muted"
                          }`}
                        >
                          Next
                          <ChevronRight size={14} />
                        </Link>
                      </div>
                    </div>
                  )}
                </>
              )}
            </div>
          </section>

          {/* Authorities */}
          <section className="border-t border-border pt-10">
            <SectionHeading
              eyebrow="Public administration"
              title="Authorities & representatives"
              description="Explore the municipal bodies and elected representatives responsible for civic services."
            />

            {/* Municipal bodies */}
            <div className="mb-10">
              <div className="mb-4 flex items-center gap-3">
                <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-primary/10 text-primary">
                  <Building2 size={18} />
                </div>
                <div>
                  <h3 className="font-semibold text-foreground">
                    Municipal bodies
                  </h3>
                  <p className="text-xs text-muted-foreground">
                    Government infrastructure agencies
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
                {MUNICIPAL_BODIES.map((body) => {
                  const Icon = body.icon;

                  return (
                    <div
                      key={body.name}
                      className="group relative overflow-hidden rounded-2xl border border-border bg-card p-5 shadow-sm transition-all duration-200 hover:-translate-y-1 hover:border-primary/30 hover:shadow-md"
                    >
                      <div className="pointer-events-none absolute -right-5 -top-5 opacity-[0.05] transition-transform duration-500 group-hover:scale-110">
                        <Icon size={110} />
                      </div>

                      <div className="relative">
                        <div
                          className={`mb-5 flex h-11 w-11 items-center justify-center rounded-xl ${body.surface} ${body.accent}`}
                        >
                          <Icon size={21} />
                        </div>

                        <span className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                          {body.category}
                        </span>

                        <h4 className="mt-2 text-lg font-semibold text-foreground">
                          {body.name}
                        </h4>

                        <p className="mt-1 text-xs font-medium text-muted-foreground">
                          {body.fullName}
                        </p>

                        <p className="mt-4 text-sm leading-6 text-muted-foreground">
                          {body.description}
                        </p>

                        <div className="mt-5 flex items-center justify-between border-t border-border pt-4">
                          <span className="text-xs font-semibold text-primary">
                            View reports
                          </span>
                          <ArrowUpRight
                            size={16}
                            className="text-muted-foreground transition-all group-hover:-translate-y-0.5 group-hover:translate-x-0.5 group-hover:text-primary"
                          />
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* MLA directory */}
            <div>
              <div className="mb-5 flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
                <div className="flex items-center gap-3">
                  <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-primary/10 text-primary">
                    <Users size={18} />
                  </div>
                  <div>
                    <h3 className="font-semibold text-foreground">
                      MLA directory
                    </h3>
                    <p className="text-xs text-muted-foreground">
                      {sortedAuthMlas.length} representatives found
                    </p>
                  </div>
                </div>

                <form
                  action="/leaderboard"
                  method="get"
                  className="relative w-full lg:max-w-sm"
                >
                  {sort !== "overall" && (
                    <input type="hidden" name="sort" value={sort} />
                  )}

                  <Search
                    size={17}
                    className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-muted-foreground"
                  />

                  <input
                    type="search"
                    name="q"
                    defaultValue={q ?? ""}
                    placeholder="Search by name or constituency..."
                    className="h-11 w-full rounded-xl border border-border bg-card pl-10 pr-4 text-sm text-foreground outline-none transition-all placeholder:text-muted-foreground focus:border-primary focus:ring-2 focus:ring-primary/10"
                  />
                </form>
              </div>

              {sortedAuthMlas.length === 0 ? (
                <div className="rounded-2xl border border-dashed border-border bg-card px-6 py-16 text-center">
                  <Search
                    size={25}
                    className="mx-auto mb-3 text-muted-foreground"
                  />
                  <p className="font-semibold text-foreground">
                    {query
                      ? "No representatives match your search"
                      : "No representative data available"}
                  </p>
                  <p className="mt-1 text-sm text-muted-foreground">
                    {query
                      ? "Try a different name or constituency."
                      : "Representative records will appear here when available."}
                  </p>
                </div>
              ) : (
                <>
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
                  {paginatedAuthMlas.map((mla, index) => {
                    const globalRank = dirStart + index + 1;
                    return (
                    <Link
                      key={`${mla.mlaName}-${mla.constituency}`}
                      href={`/authorities/mla/${mla.slug}`}
                      className="group relative overflow-hidden rounded-2xl border border-border bg-card p-5 shadow-sm transition-all duration-200 hover:-translate-y-1 hover:border-primary/30 hover:shadow-md"
                    >
                      <Sparkles
                        size={100}
                        className="pointer-events-none absolute -right-5 -top-5 text-primary/[0.04]"
                      />

                      <div className="relative">
                        <div className="mb-5 flex items-start justify-between">
                          <div className="flex h-14 w-14 items-center justify-center overflow-hidden rounded-2xl border border-border bg-muted text-xl font-semibold text-primary">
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

                          {globalRank <= 3 && (
                            <span className="inline-flex items-center gap-1 rounded-lg bg-amber-500/10 px-2.5 py-1.5 text-[10px] font-bold text-amber-600">
                              <Trophy size={12} />
                              Rank #{globalRank}
                            </span>
                          )}
                        </div>

                        <h4 className="truncate text-base font-semibold text-foreground transition-colors group-hover:text-primary">
                          {mla.mlaName}
                        </h4>

                        <p className="mt-1 flex items-center gap-1.5 text-xs text-muted-foreground">
                          <MapPin size={12} />
                          {mla.constituency}
                        </p>

                        <div className="mt-6">
                          <div className="mb-2 flex items-center justify-between">
                            <span className="text-xs font-medium text-muted-foreground">
                              Resolution rate
                            </span>
                            <span className="text-sm font-semibold text-green-600">
                              {mla.resolutionRate.toFixed(0)}%
                            </span>
                          </div>

                          <div className="h-1.5 overflow-hidden rounded-full bg-muted">
                            <div
                              className="h-full rounded-full bg-primary transition-all duration-500"
                              style={{
                                width: `${Math.min(
                                  100,
                                  Math.max(0, mla.resolutionRate)
                                )}%`,
                              }}
                            />
                          </div>
                        </div>

                        <div className="mt-5 flex items-center justify-between gap-2 border-t border-border pt-4">
                          <span className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
                            <CheckCircle2
                              size={13}
                              className="text-green-500"
                            />
                            {mla.confirmedFixed} fixed
                          </span>

                          <span className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
                            <Clock size={13} className="text-amber-500" />
                            {mla.pending} pending
                          </span>

                          <span className="flex items-center gap-1 text-xs font-semibold text-primary">
                            View profile
                            <ChevronRight
                              size={14}
                              className="transition-transform group-hover:translate-x-0.5"
                            />
                          </span>
                        </div>
                      </div>
                    </Link>
                    );
                  })}
                </div>

                {totalDirPages > 1 && (
                  <div className="mt-6 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-border bg-card px-5 py-4">
                    <p className="text-xs text-muted-foreground">
                      Showing {dirStart + 1}–{Math.min(dirStart + DIRECTORY_PAGE_SIZE, sortedAuthMlas.length)} of {sortedAuthMlas.length} representatives
                    </p>
                    <div className="flex items-center gap-2">
                      <Link
                        href={buildLeaderboardHref({ sort, q, page: currentPage, dirPage: Math.max(1, currentDirPage - 1) })}
                        aria-disabled={currentDirPage <= 1}
                        className={`inline-flex items-center gap-1 rounded-lg border border-border px-3 py-1.5 text-xs font-medium transition-colors ${
                          currentDirPage <= 1
                            ? "pointer-events-none opacity-40"
                            : "bg-card text-foreground hover:bg-muted"
                        }`}
                      >
                        <ChevronLeft size={14} />
                        Prev
                      </Link>
                      <span className="px-2 text-xs font-medium text-muted-foreground">
                        Page {currentDirPage} of {totalDirPages}
                      </span>
                      <Link
                        href={buildLeaderboardHref({ sort, q, page: currentPage, dirPage: Math.min(totalDirPages, currentDirPage + 1) })}
                        aria-disabled={currentDirPage >= totalDirPages}
                        className={`inline-flex items-center gap-1 rounded-lg border border-border px-3 py-1.5 text-xs font-medium transition-colors ${
                          currentDirPage >= totalDirPages
                            ? "pointer-events-none opacity-40"
                            : "bg-card text-foreground hover:bg-muted"
                        }`}
                      >
                        Next
                        <ChevronRight size={14} />
                      </Link>
                    </div>
                  </div>
                )}
                </>
              )}
            </div>
          </section>
        </div>
      </main>
    </PageShell>
  );
}
