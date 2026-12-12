import type { Metadata } from "next";
import React from "react";
import Link from "next/link";
import { prisma } from "@/lib/prisma";

export const metadata: Metadata = { title: "Dashboard" };
import { requireServerSession } from "@/lib/authServer";
import { computeWardCounts } from "@/lib/wardCounts";
import { getMlaStatsFromReports } from "@/lib/mlaStats";
import { AREA_TO_MLA } from "@/public/data/areaToMla";
import { REPORT_CATEGORIES } from "@/lib/reportCategories";
import DashboardMapWrapper from "@/app/(pages)/dashboard/_components/DashboardMapWrapper";
import DashboardCharts from "@/app/(pages)/dashboard/_components/DashboardCharts";
import FeedCard from "@/app/(pages)/dashboard/_components/FeedCard";
import ReportsGlobalMapClient from "@/app/(pages)/reports/_components/ReportsGlobalMapClient";
import CompareMapWrapper from "@/app/(pages)/dashboard/_components/CompareMapWrapper";
import { getStatusStyle } from "@/lib/styleHelpers";
import {
  FileText,
  CheckCircle2,
  Clock,
  AlertTriangle,
  MapPin,
  Map as MapIcon,
  Trophy,
  Leaf,
  TrendingUp,
  TrendingDown,
  Filter,
  ChevronRight,
  ArrowLeftRight,
  GitCompare,
} from "lucide-react";

const STATUS_CONFIG: Record<string, { label: string }> = {
  REPORTED: { label: "Reported" },
  ASSIGNED: { label: "Assigned" },
  IN_PROGRESS: { label: "In Progress" },
  RESOLVED_PENDING_VERIFICATION: { label: "Pending Verification" },
  CONFIRMED_FIXED: { label: "Confirmed Fixed" },
  REOPENED: { label: "Reopened" },
  REJECTED: { label: "Rejected" },
};

const STATUS_FILTER_OPTIONS = [
  { value: "", label: "All Status" },
  { value: "open", label: "Open" },
  { value: "in_progress", label: "In Progress" },
  { value: "resolved", label: "Resolved" },
  { value: "reopened", label: "Reopened" },
] as const;

const SORT_OPTIONS = [
  { value: "latest", label: "Newest First" },
  { value: "upvoted", label: "Most Upvoted" },
  { value: "oldest-unresolved", label: "Oldest Unresolved" },
] as const;

const PAGE_SIZE = 12;
const uniqueAreas = [...new Set(AREA_TO_MLA.map((a) => a.area))].sort();

export default async function DashboardPage({
  searchParams,
}: {
  searchParams: Promise<{
    q?: string;
    sort?: string;
    category?: string;
    status?: string;
    page?: string;
    ward1?: string;
    ward2?: string;
  }>;
}) {
  const params = await searchParams;

  // -- feed params ----------------------------------------------
  const feedSort = (SORT_OPTIONS.find((s) => s.value === params.sort)?.value ?? "latest") as (typeof SORT_OPTIONS)[number]["value"];
  const feedCategory = params.category ?? "";
  const feedStatus = params.status ?? "";
  const feedPage = Math.max(1, parseInt(params.page ?? "1", 10));

  // -- compare params -------------------------------------------
  const area1 = params.ward1 || uniqueAreas[0];
  const area2 = params.ward2 || (uniqueAreas[1] ?? uniqueAreas[0]);

  const session = await requireServerSession();
  const user = session?.user as { id: string; name: string; role: string } | undefined;
  const userId = user?.id ?? null;

  // -- authority reports ----------------------------------------
  let authorityReports: any[] = [];
  if (user?.role === "AUTHORITY" && user?.id) {
    authorityReports = await prisma.report.findMany({
      where: (user as any).authorityBody === "MLA"
        ? { mlaName: user.name }
        : { assignedAuthorityId: user.id },
      orderBy: { createdAt: "asc" },
      take: 20,
      include: { images: { where: { isMain: true }, take: 1 } },
    });
  }

  // -- stat cards -----------------------------------------------
  const [
    totalReports,
    resolvedThisMonth,
    allReports,
    confirmedReports,
    userCount,
  ] = await Promise.all([
    prisma.report.count(),
    prisma.report.count({
      where: {
        status: "CONFIRMED_FIXED",
        updatedAt: { gte: new Date(new Date().getFullYear(), new Date().getMonth(), 1) },
      },
    }),
    prisma.report.findMany({
      where: { latitude: { not: null }, longitude: { not: null } },
      select: { id: true, latitude: true, longitude: true, status: true },
    }),
    prisma.report.findMany({
      where: { status: "CONFIRMED_FIXED" },
      select: { createdAt: true, updatedAt: true },
    }),
    prisma.user.count(),
  ]);

  const avgResolutionDays =
    confirmedReports.length > 0
      ? confirmedReports.reduce((sum: number, r: any) => {
          return sum + (new Date(r.updatedAt).getTime() - new Date(r.createdAt).getTime()) / (1000 * 60 * 60 * 24);
        }, 0) / confirmedReports.length
      : null;

  const mlaCount = await prisma.report
    .groupBy({ by: ["constituencyName"], where: { constituencyName: { not: null } } })
    .then((g: any[]) => g.length);

  // -- map reports ----------------------------------------------
  const fullReportsForMap = await prisma.report.findMany({
    where: { latitude: { not: null }, longitude: { not: null } },
    select: { id: true, title: true, areaName: true, category: true, status: true, latitude: true, longitude: true },
  });
  const mapReports = fullReportsForMap
    .filter((r: any) => r.latitude != null && r.longitude != null)
    .map((r: any) => ({ id: r.id, title: r.title, areaName: r.areaName, category: r.category, status: r.status, latitude: r.latitude!, longitude: r.longitude! }));

  // -- ward counts for heatmap ----------------------------------
  let wardCounts: Record<string, { unresolvedCount: number; totalCount: number }> = {};
  try {
    const fs = await import("fs");
    const path = await import("path");
    const geoRaw = fs.readFileSync(path.join(process.cwd(), "public", "data", "ghmc-wards.geojson"), "utf-8");
    const counts = computeWardCounts(JSON.parse(geoRaw), allReports as any);
    wardCounts = Object.fromEntries(counts.map((c: any) => [c.wardName, { unresolvedCount: c.unresolvedCount, totalCount: c.totalCount }]));
  } catch { wardCounts = {}; }

  // -- feed query -----------------------------------------------
  const feedWhere: Record<string, unknown> = {};
  if (feedCategory) feedWhere.category = feedCategory;
  if (feedSort === "oldest-unresolved") {
    feedWhere.status = { in: ["REPORTED", "ASSIGNED", "IN_PROGRESS", "RESOLVED_PENDING_VERIFICATION", "REOPENED"] };
  }
  if (feedStatus === "open") feedWhere.status = { in: ["REPORTED", "ASSIGNED"] };
  else if (feedStatus === "in_progress") feedWhere.status = "IN_PROGRESS";
  else if (feedStatus === "resolved") feedWhere.status = { in: ["CONFIRMED_FIXED", "RESOLVED_PENDING_VERIFICATION"] };
  else if (feedStatus === "reopened") feedWhere.status = "REOPENED";

  const feedOrderBy =
    feedSort === "upvoted" ? [{ upvoteCount: "desc" as const }, { createdAt: "desc" as const }]
    : feedSort === "oldest-unresolved" ? { createdAt: "asc" as const }
    : { createdAt: "desc" as const };

  const [feedReports, feedTotal] = await Promise.all([
    prisma.report.findMany({
      where: feedWhere,
      orderBy: feedOrderBy,
      skip: (feedPage - 1) * PAGE_SIZE,
      take: PAGE_SIZE,
      include: {
        images: { where: { isMain: true }, take: 1 },
        _count: { select: { comments: true } },
      },
    }),
    prisma.report.count({ where: feedWhere }),
  ]);

  const upvotedIds = userId
    ? (await prisma.upvote.findMany({
        where: { userId, issueId: { in: feedReports.map((r: any) => r.id) } },
        select: { issueId: true },
      })).map((u: any) => u.issueId)
    : [];

  const feedMapReports = await prisma.report.findMany({
    where: { latitude: { not: null }, longitude: { not: null }, ...feedWhere },
    select: { id: true, title: true, areaName: true, category: true, latitude: true, longitude: true },
  });
  const feedMapReportsClean = feedMapReports
    .filter((r: any) => r.latitude !== null && r.longitude !== null)
    .map((r: any) => ({ id: r.id, title: r.title, areaName: r.areaName, category: r.category, latitude: r.latitude as number, longitude: r.longitude as number }));

  const feedTotalPages = Math.ceil(feedTotal / PAGE_SIZE);

  // -- compare query --------------------------------------------
  const mlas = await getMlaStatsFromReports();
  const byConstituency = Object.fromEntries(mlas.map((m) => [m.constituency, m]));

  const mla1Data = AREA_TO_MLA.find((a) => a.area === area1);
  const mla2Data = AREA_TO_MLA.find((a) => a.area === area2);
  const mla1 = mla1Data ? byConstituency[mla1Data.constituency] : null;
  const mla2 = mla2Data ? byConstituency[mla2Data.constituency] : null;

  const [compareReports1, compareReports2] = await Promise.all([
    mla1Data
      ? prisma.report.findMany({
          where: { constituencyName: mla1Data.constituency },
          select: { id: true, latitude: true, longitude: true, status: true, title: true },
        })
      : [],
    mla2Data
      ? prisma.report.findMany({
          where: { constituencyName: mla2Data.constituency },
          select: { id: true, latitude: true, longitude: true, status: true, title: true },
        })
      : [],
  ]);

  const toMapReports = (reports: any[]) =>
    reports
      .filter((r) => r.latitude != null && r.longitude != null)
      .map((r) => ({ id: r.id, title: r.title, status: r.status, latitude: r.latitude!, longitude: r.longitude! }));

  const compareMapReports1 = toMapReports(compareReports1);
  const compareMapReports2 = toMapReports(compareReports2);
  const r1 = mla1?.resolutionRate ?? 0;
  const r2 = mla2?.resolutionRate ?? 0;
  const winner = r1 > r2 ? 1 : r2 > r1 ? 2 : 0;

  // -- stat cards config ----------------------------------------
  const statCards = [
    { id: 1, label: "Total Reports", value: totalReports.toLocaleString(), icon: FileText, color: "bg-green-600", trend: "+12%", desc: "Active civic requests" },
    { id: 2, label: "Resolved", value: resolvedThisMonth.toLocaleString(), icon: CheckCircle2, color: "bg-green-600", trend: "+8%", desc: "Completed this month" },
    { id: 3, label: "Avg Resolution", value: avgResolutionDays != null ? `${avgResolutionDays.toFixed(1)}d` : "-", icon: Clock, color: "bg-amber-500", trend: "Days avg", desc: "Time to resolve issues" },
    { id: 4, label: "MLAs Tracked", value: mlaCount.toLocaleString(), icon: MapPin, color: "bg-gray-800", trend: `${userCount} citizens`, desc: "Active constituencies" },
  ];

  const feedParams = (overrides: Record<string, string>) =>
    new URLSearchParams({
      ...(feedSort && { sort: feedSort }),
      ...(feedCategory && { category: feedCategory }),
      ...(feedStatus && { status: feedStatus }),
      ...(params.ward1 && { ward1: params.ward1 }),
      ...(params.ward2 && { ward2: params.ward2 }),
      ...overrides,
    }).toString();

  return (
    <div className="px-4 py-5 lg:p-6 max-w-full overflow-x-hidden">

      {/* -- Stat cards -- */}
      <div 
        className="stat-cards-container lg:grid lg:grid-cols-4"
        style={{ 
          display: 'flex',
          gap: '16px', 
          marginBottom: '32px',
          overflowX: 'auto',
          scrollbarWidth: 'none',
          msOverflowStyle: 'none',
          WebkitOverflowScrolling: 'touch'
        }}
      >
        {statCards.map((stat, i) => {
          const Icon = stat.icon;
          const bgColor = stat.color === "bg-green-600" ? "#16a34a" : stat.color === "bg-amber-500" ? "#f59e0b" : "#1f2937";
          return (
            <div 
              key={stat.id} 
              className="flex-shrink-0 lg:flex-shrink"
              style={{ 
                position: 'relative', 
                overflow: 'hidden', 
                padding: '20px', 
                borderRadius: '6px', 
                backgroundColor: bgColor, 
                color: '#ffffff', 
                cursor: 'pointer', 
                minHeight: '160px',
                minWidth: '220px'
              }}
            >
              <div style={{ position: 'absolute', bottom: '-16px', right: '-16px', opacity: 0.2, pointerEvents: 'none' }}>
                <Icon size={80} />
              </div>
              <div style={{ position: 'relative', zIndex: 10 }}>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '16px' }}>
                  <div style={{ width: '36px', height: '36px', backgroundColor: 'rgba(255,255,255,0.2)', borderRadius: '6px', display: 'flex', alignItems: 'center', justifyContent: 'center' }}><Icon size={18} /></div>
                  <div style={{ fontSize: '11px', fontWeight: 700, backgroundColor: 'rgba(255,255,255,0.3)', padding: '4px 10px', borderRadius: '999px', color: '#ffffff' }}>{stat.trend}</div>
                </div>
                <div style={{ fontSize: '28px', fontWeight: 700, marginBottom: '6px', letterSpacing: '-0.02em', color: '#ffffff' }}>{stat.value}</div>
                <div style={{ fontSize: '11px', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.1em', color: '#ffffff', marginBottom: '8px' }}>{stat.label}</div>
                <p style={{ fontSize: '11px', marginTop: '8px', color: '#ffffff', lineHeight: '1.5' }}>{stat.desc}</p>
              </div>
            </div>
          );
        })}
      </div>

      <div className="space-y-8">

        {/* -- Live heatmap -- */}
        <div className="bg-white overflow-hidden group">
          <div className="px-4 lg:px-6 py-3 lg:py-4 border-b border-gray-100 flex items-center gap-3 relative overflow-hidden">
            <div className="absolute top-0 right-0 p-4 opacity-5 group-hover:opacity-10 transition-opacity pointer-events-none"><MapIcon size={60} /></div>
            <div className="w-10 h-10 bg-white text-gray-900 rounded-md flex items-center justify-center relative z-10 border border-gray-200"><MapIcon size={20} /></div>
            <div className="relative z-10">
              <h2 className="text-lg font-bold text-gray-900">Live Heatmap</h2>
              <p className="text-[10px] text-gray-400 font-bold uppercase tracking-widest">Zone-wise density</p>
            </div>
          </div>
          <div className="h-[min(55vh,400px)] lg:h-[650px]">
            <DashboardMapWrapper reports={mapReports} wardCounts={wardCounts} />
          </div>
        </div>

        {/* -- Resolution trends -- */}
        <div className="bg-white rounded-md border border-gray-100  overflow-hidden">
          <div className="p-4 lg:p-8 border-b border-gray-100 flex items-center gap-3 lg:gap-4">
            <div className="w-12 h-12 bg-gray-50 text-gray-900 rounded-md flex items-center justify-center"><TrendingUp size={24} /></div>
            <div>
              <h2 className="text-xl font-bold text-gray-900">Resolution Trends</h2>
              <p className="text-xs text-gray-400 font-bold uppercase tracking-widest">Performance over time</p>
            </div>
          </div>
          <div className="p-4 lg:p-8"><DashboardCharts /></div>
        </div>

        
        {/* -- Authority assigned issues -- */}
        {user?.role === "AUTHORITY" && (
          <div className="bg-blue-50 border border-blue-200 rounded-md lg:rounded-md p-5 lg:p-8">
            <h2 className="text-lg font-bold text-blue-900 mb-1">Your Assigned Issues</h2>
            <p className="text-xs text-blue-500 mb-6">Sorted by oldest first</p>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
              {authorityReports.length === 0 ? (
                <p className="text-sm text-gray-400">No issues assigned to you.</p>
              ) : (
                authorityReports.slice(0, 6).map((r: any) => {
                  const sc = STATUS_CONFIG[r.status] ?? { label: r.status };
                  const statusStyle = getStatusStyle(r.status as any);
                  return (
                    <Link key={r.id} href={`/reports/${r.id}`} className="flex items-center justify-between rounded-md border border-blue-200 bg-white px-3 py-2 transition hover:bg-blue-50 no-underline">
                      <span className="truncate text-xs font-medium text-blue-900">{r.title}</span>
                      <span className="shrink-0 rounded-full px-1.5 py-0.5 text-[8px] font-medium" style={statusStyle}>{sc.label}</span>
                    </Link>
                  );
                })
              )}
            </div>
          </div>
        )}

        {/* ------------------------------------------------------
            #8 � PUBLIC FEED
        ------------------------------------------------------ */}
        <div>
          <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between mb-6">
            <div>
              <h2 className="text-2xl lg:text-3xl font-bold text-gray-900 tracking-tight">Public Reports</h2>
              <p className="text-xs text-gray-400 font-bold uppercase tracking-widest mt-1">
                Showing {feedReports.length} of {feedTotal.toLocaleString()} results
              </p>
            </div>
            <div className="flex flex-col gap-3 lg:flex-row lg:items-center">
              <form action="/dashboard" method="get" className="grid grid-cols-2 gap-2 lg:flex lg:items-center lg:gap-3">
                {params.ward1 && <input type="hidden" name="ward1" value={params.ward1} />}
                {params.ward2 && <input type="hidden" name="ward2" value={params.ward2} />}
                <input type="hidden" name="page" value="1" />
                <select name="category" defaultValue={feedCategory} className="h-10 px-3 bg-white border border-gray-200 rounded-md text-xs font-bold text-gray-600 outline-none hover:border-green-300 transition-all cursor-pointer">
                  <option value="">All Categories</option>
                  {REPORT_CATEGORIES.map((c) => <option key={c.value} value={c.value}>{c.label}</option>)}
                </select>
                <select name="status" defaultValue={feedStatus} className="h-10 px-3 bg-white border border-gray-200 rounded-md text-xs font-bold text-gray-600 outline-none hover:border-green-300 transition-all cursor-pointer">
                  {STATUS_FILTER_OPTIONS.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
                </select>
                <select name="sort" defaultValue={feedSort} className="h-10 px-3 bg-white border border-gray-200 rounded-md text-xs font-bold text-gray-600 outline-none hover:border-green-300 transition-all cursor-pointer col-span-2 lg:col-span-1">
                  {SORT_OPTIONS.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
                </select>
                <button type="submit" className="col-span-2 lg:col-span-1 flex items-center justify-center gap-2 h-10 px-4 bg-white border border-gray-200 rounded-md text-xs font-bold text-gray-500 hover:border-green-300 transition-all">
                  <Filter size={16} /> Apply
                </button>
              </form>
            </div>
          </div>

          {/* Feed map */}
          <div className="mb-8 rounded-md overflow-hidden ">
            <div className="h-[min(50vh,350px)] lg:h-[480px]">
              <ReportsGlobalMapClient reports={feedMapReportsClean} />
            </div>
          </div>

          {/* Feed cards */}
          {feedReports.length === 0 ? (
            <div className="py-20 text-center">
              <p className="text-gray-400 font-bold">No issues match your filters.</p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {feedReports.map((r: any) => {
                const main = r.images[0];
                const daysOpen = Math.floor((Date.now() - new Date(r.createdAt).getTime()) / (1000 * 60 * 60 * 24));
                return (
                  <FeedCard
                    key={r.id}
                    id={r.id}
                    title={r.title}
                    areaName={r.areaName}
                    category={r.category}
                    status={r.status}
                    upvoteCount={r.upvoteCount}
                    commentCount={r._count.comments}
                    imgSrc={main ? main.url : null}
                    isEscalated={daysOpen >= 30 && !["CONFIRMED_FIXED", "REJECTED"].includes(r.status)}
                    userUpvoted={upvotedIds.includes(r.id)}
                  />
                );
              })}
            </div>
          )}

          {/* Pagination */}
          {feedTotalPages > 1 && (
            <div className="flex justify-center pt-8 lg:pt-12">
              <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 sm:gap-3 w-full sm:w-auto max-w-full">
                {feedPage > 1 && (
                  <Link href={`/dashboard?${feedParams({ page: String(feedPage - 1) })}`} className="flex items-center justify-center gap-2 px-5 lg:px-8 py-3 lg:py-4 bg-white border-2 border-gray-100 rounded-md text-sm font-bold text-gray-500 hover:border-green-600 hover:text-green-600 transition-all no-underline">
                    ? Previous
                  </Link>
                )}
                <span className="flex items-center justify-center px-4 lg:px-6 py-3 lg:py-4 bg-white text-gray-900 font-bold text-sm rounded-md border-2 border-gray-200">
                  Page {feedPage} of {feedTotalPages}
                </span>
                {feedPage < feedTotalPages && (
                  <Link href={`/dashboard?${feedParams({ page: String(feedPage + 1) })}`} className="group flex items-center justify-center gap-2 px-5 lg:px-8 py-3 lg:py-4 bg-white border-2 border-gray-100 rounded-md text-sm font-bold text-gray-500 hover:border-green-600 hover:text-green-600 transition-all no-underline">
                    Load More <ChevronRight size={18} className="group-hover:translate-x-1 transition-transform" />
                  </Link>
                )}
              </div>
            </div>
          )}
        </div>

        {/* ------------------------------------------------------
            #6 � WARD COMPARISON
        ------------------------------------------------------ */}
        <div>
          <div className="flex items-center gap-3 mb-6">
            <div className="w-10 h-10 bg-gray-900 text-white rounded-md flex items-center justify-center"><GitCompare size={20} /></div>
            <div>
              <h2 className="text-2xl lg:text-3xl font-bold text-gray-900 tracking-tight">Ward Comparison</h2>
              <p className="text-xs text-gray-400 font-bold uppercase tracking-widest mt-0.5">Compare two wards side by side</p>
            </div>
          </div>

          {/* Compare selector form */}
          <form action="/dashboard" method="get" className="bg-white border border-gray-100 rounded-md p-4 lg:p-6  mb-8">
            {feedCategory && <input type="hidden" name="category" value={feedCategory} />}
            {feedStatus && <input type="hidden" name="status" value={feedStatus} />}
            {feedSort !== "latest" && <input type="hidden" name="sort" value={feedSort} />}
            <p className="text-[9px] font-bold text-gray-400 uppercase tracking-widest mb-4">Select Wards to Compare</p>
            <div className="flex flex-col gap-4 lg:flex-row lg:items-center">
              <div className="flex-1 min-w-[180px]">
                <label className="text-[10px] font-bold text-gray-500 uppercase tracking-widest block mb-1.5">Ward 1</label>
                <select name="ward1" defaultValue={area1} className="w-full h-10 px-3 bg-white border border-gray-200 focus:border-green-400 text-xs font-bold text-gray-900 rounded-md outline-none cursor-pointer">
                  {uniqueAreas.map((a) => <option key={a} value={a}>{a}</option>)}
                </select>
              </div>
              <div className="flex items-center justify-center lg:items-end">
                <div className="w-10 h-10 bg-gray-900 text-white rounded-md flex items-center justify-center"><ArrowLeftRight size={18} /></div>
              </div>
              <div className="flex-1 min-w-[180px]">
                <label className="text-[10px] font-bold text-gray-500 uppercase tracking-widest block mb-1.5">Ward 2</label>
                <select name="ward2" defaultValue={area2} className="w-full h-10 px-3 bg-blue-50 border border-blue-100 focus:border-blue-400 text-xs font-bold text-gray-900 rounded-md outline-none cursor-pointer">
                  {uniqueAreas.map((a) => <option key={a} value={a}>{a}</option>)}
                </select>
              </div>
              <button type="submit" className="h-10 px-6 bg-green-600 text-white font-bold text-xs rounded-md  hover:scale-105 active:scale-95 transition-all flex items-center gap-2">
                <GitCompare size={16} /> Compare
              </button>
            </div>
          </form>

          {/* Compare side-by-side cards */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {([
              { area: area1, mlaData: mla1Data, mla: mla1, mapReports: compareMapReports1, side: 1 },
              { area: area2, mlaData: mla2Data, mla: mla2, mapReports: compareMapReports2, side: 2 },
            ] as const).map(({ area, mlaData, mla, mapReports, side }) => {
              const isWinner = winner === side;
              const grad = side === 1 ? "from-green-600" : "from-blue-600";
              const accent = side === 1 ? "text-green-600 bg-green-50 border-green-100" : "text-blue-600 bg-blue-50 border-blue-100";
              const barColor = side === 1 ? "bg-green-600" : "bg-blue-600";
              return (
                <div key={side} className={`relative bg-white rounded-md border border-gray-100  overflow-hidden ${isWinner ? "ring-2 ring-green-500 ring-offset-4" : ""}`}>
                  {isWinner && (
                    <div className="absolute top-4 right-4 z-10 px-3 py-1 bg-green-600 text-white text-[9px] font-bold uppercase tracking-widest rounded-full ">
                      ?? Leading
                    </div>
                  )}
                  <div style={{ background: side === 1 ? 'linear-gradient(to bottom right, #16a34a, #1f2937)' : 'linear-gradient(to bottom right, #2563eb, #1f2937)', padding: '24px', position: 'relative', overflow: 'hidden' }}>
                    <div style={{ position: 'absolute', bottom: '-32px', right: '-32px', opacity: 0.1, pointerEvents: 'none' }}><GitCompare size={120} color="white" /></div>
                    <div style={{ position: 'relative', zIndex: 10 }}>
                      <p style={{ fontSize: '9px', fontWeight: 700, color: '#ffffff', textTransform: 'uppercase', letterSpacing: '0.2em', marginBottom: '6px' }}>Ward {side}</p>
                      <h3 style={{ fontSize: '20px', fontWeight: 700, color: '#ffffff', letterSpacing: '-0.02em', marginBottom: '6px' }}>{area}</h3>
                      <p style={{ fontSize: '12px', color: '#ffffff', fontWeight: 500 }}>MLA: <span style={{ color: '#ffffff', fontWeight: 700 }}>{mlaData?.mla_name ?? "-"}</span></p>
                    </div>
                  </div>
                  <div className="p-4 lg:p-6">
                    <div className="grid grid-cols-3 gap-2 lg:gap-3 mb-6">
                      {[
                        { label: "Total Issues", value: mla?.totalIssues ?? 0, icon: AlertTriangle },
                        { label: "Resolved %", value: mla ? `${mla.resolutionRate.toFixed(0)}%` : "-", icon: CheckCircle2 },
                        { label: "Avg Days", value: mla?.avgResolutionDays != null ? `${mla.avgResolutionDays.toFixed(1)}d` : "-", icon: Clock },
                      ].map(({ label, value, icon: Icon }) => (
                        <div key={label} className={`p-3 lg:p-4 rounded-md border ${accent} text-center`}>
                          <Icon size={14} className="mx-auto mb-1 opacity-60" />
                          <div className="text-base lg:text-lg font-bold mb-0.5">{value}</div>
                          <div className="text-[8px] font-bold opacity-60 uppercase tracking-widest leading-tight">{label}</div>
                        </div>
                      ))}
                    </div>
                    {mla && (
                      <div className="mb-6">
                        <div className="flex items-center justify-between mb-2">
                          <span className="text-[9px] font-bold text-gray-400 uppercase tracking-widest">Resolution Rate</span>
                          <div className="flex items-center gap-1">
                            {isWinner ? <TrendingUp size={12} className="text-green-600" /> : <TrendingDown size={12} className="text-red-400" />}
                            <span className="text-xs font-bold text-gray-900">{mla.resolutionRate.toFixed(1)}%</span>
                          </div>
                        </div>
                        <div className="h-1.5 bg-gray-100 rounded-full overflow-hidden">
                          <div className={`h-full ${barColor} rounded-full`} style={{ width: `${mla.resolutionRate}%` }} />
                        </div>
                      </div>
                    )}
                    <div>
                      <p className="text-[9px] font-bold text-gray-400 uppercase tracking-widest mb-3">Issue Map</p>
                      <div className="rounded-md overflow-hidden border border-gray-100" style={{ height: 180 }}>
                        <CompareMapWrapper reports={mapReports} />
                      </div>
                      <p className="text-[9px] text-gray-400 font-bold uppercase tracking-widest mt-2 text-center">{mapReports.length} geo-tagged issues</p>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

      </div>
    </div>
  );
}
