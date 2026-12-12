import type { Metadata } from "next";
import Link from "next/link";
import { prisma } from "@/lib/prisma";
import { getMlaStatsFromReports, type MlaStatsRow } from "@/lib/mlaStats";
import StatsCharts from "@/app/(pages)/leaderboard/_components/StatsCharts";
import { PageShell } from "@/components/global/AppSidebar";

export const metadata: Metadata = { title: "Leaderboard & Authorities" };
import {
  Trophy,
  Bell,
  Plus,
  Filter,
  Leaf,
  Activity,
  AlertTriangle,
  Clock,
  CheckCircle2,
  XCircle,
  TrendingUp,
  ChevronUp,
  ChevronDown,
  ChevronRight,
  Building2,
  Search,
  Shield,
  ArrowUpRight,
  Users,
} from "lucide-react";

const MUNICIPAL_BODIES = [
  {
    name: "GHMC",
    fullName: "Greater Hyderabad Municipal Corporation",
    color: "bg-blue-50 text-blue-600 border-blue-100",
    iconBg: "bg-blue-100",
    desc: "Civil infrastructure, roads, sanitation, parks",
  },
  {
    name: "Hyderabad Metro Water",
    fullName: "HMWSSB",
    color: "bg-cyan-50 text-cyan-600 border-cyan-100",
    iconBg: "bg-cyan-100",
    desc: "Water supply & sewerage across Hyderabad",
  },
  {
    name: "TSSPDCL",
    fullName: "Telangana State Southern Power Distribution",
    color: "bg-amber-50 text-amber-600 border-amber-100",
    iconBg: "bg-amber-100",
    desc: "Electricity distribution, street lighting, outages",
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

export default async function LeaderboardPage({
  searchParams,
}: {
  searchParams: Promise<{ sort?: string; q?: string }>;
}) {
  const { sort = "overall", q } = await searchParams;
  const sortKey = (["overall", "rate", "fixed", "ignored", "reopened"].includes(sort)
    ? sort
    : "overall") as SortKey;

  
  const mlas = await getMlaStatsFromReports();
  const sorted = sortMlas(mlas, sortKey);
  const top5 = [...mlas].sort((a, b) => b.resolutionRate - a.resolutionRate).slice(0, 5);
  const bottom5 = [...mlas].sort((a, b) => a.resolutionRate - b.resolutionRate).slice(0, 5);

  const query = (q ?? "").trim().toLowerCase();
  const filteredMlas = query
    ? mlas.filter((m) => m.mlaName.toLowerCase().includes(query) || m.constituency.toLowerCase().includes(query))
    : mlas;
  const sortedAuthMlas = [...filteredMlas].sort((a, b) => b.resolutionRate - a.resolutionRate);

  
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
    prisma.report.count({ where: { status: "CONFIRMED_FIXED", updatedAt: { gte: thisMonthStart } } }),
    prisma.report.count({ where: { status: "CONFIRMED_FIXED", updatedAt: { gte: lastMonthStart, lt: thisMonthStart } } }),
    prisma.report.groupBy({ by: ["category"], _count: { id: true } }),
  ]);

  const confirmedTotal = await prisma.report.count({ where: { status: "CONFIRMED_FIXED" } });
  const resolutionRate = totalReports > 0 ? (confirmedTotal / totalReports) * 100 : 0;

  const confirmedReports = await prisma.report.findMany({
    where: { status: "CONFIRMED_FIXED" },
    select: { createdAt: true, updatedAt: true },
  });
  const avgDays = confirmedReports.length > 0
    ? confirmedReports.reduce(
      (s: any, r: any) => s + (new Date(r.updatedAt).getTime() - new Date(r.createdAt).getTime()) / (1000 * 60 * 60 * 24),
      0
    ) / confirmedReports.length
    : 0;

  const escalatedCount = await prisma.report.count({
    where: {
      status: { in: ["REPORTED", "ASSIGNED", "IN_PROGRESS", "RESOLVED_PENDING_VERIFICATION", "REOPENED"] },
      createdAt: { lt: new Date(Date.now() - 30 * 24 * 60 * 60 * 1000) },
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
    .map((c: any) => ({ name: c.category.replace(/_/g, " "), count: c._count.id }))
    .sort((a: any, b: any) => b.count - a.count);

  const monthLabel = now.toLocaleString("default", { month: "long", year: "numeric" });
  const top3 = sorted.slice(0, 3);

  const tabs = [
    { key: "overall" as const, label: "Overall Score" },
    { key: "rate" as const, label: "Best Resolution Rate" },
    { key: "fixed" as const, label: "Most Fixed" },
    { key: "ignored" as const, label: "Most Ignored" },
    { key: "reopened" as const, label: "Most Reopened" },
  ];

  return (
    <PageShell>


      <div className="p-4 lg:p-8 max-w-full overflow-x-hidden">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between mb-6 lg:mb-8">
          <div className="min-w-0">
            <h1 className="text-2xl lg:text-3xl font-bold text-gray-900 tracking-tight mb-1.5">Hyderabad Civic Health Score</h1>
            <p className="text-gray-500 text-sm font-medium">This month&apos;s snapshot</p>
          </div>
          <div className="flex items-center gap-2">
            <div className="px-5 py-2.5 bg-white text-gray-900 text-xs font-bold rounded-md border-2 border-gray-200">
              {monthLabel}
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-4 gap-6 mb-10">
          <div className="lg:col-span-2 relative overflow-hidden p-5 lg:p-8 rounded-md lg:rounded-md bg-green-600 text-white  group cursor-pointer">
            <div className="absolute -bottom-10 -right-10 opacity-20 group-hover:scale-110 transition-transform duration-700 pointer-events-none">
              <Activity size={180} />
            </div>
            <div className="relative z-10">
              <div className="flex items-center justify-between mb-6">
                <div className="w-14 h-14 bg-white/20 rounded-md flex items-center justify-center backdrop-blur-md border border-white/10">
                  <Activity size={28} />
                </div>
                <div className="text-[10px] font-bold bg-white/20 px-3 py-1.5 rounded-full backdrop-blur-md border border-white/10">
                  LIVE STATUS
                </div>
              </div>
              <div className="flex items-baseline gap-1.5 mb-1.5">
                <span className="text-4xl lg:text-5xl font-bold tracking-tighter">{civicScore}</span>
                <span className="text-xl font-bold opacity-60">/100</span>
              </div>
              <h3 className="text-xl font-bold mb-3 tracking-tight">Civic Health Score</h3>
              <p style={{ color: '#ffffff', fontSize: '12px', lineHeight: '1.75', fontWeight: 500, display: 'flex', alignItems: 'center', gap: '8px' }}>
                <CheckCircle2 size={14} />
                {confirmedThisMonth} confirmed fixed this month
              </p>
            </div>
          </div>

          <div className="lg:col-span-2 grid grid-cols-2 gap-4">
            {[
              { label: "Total Issues", value: totalReports.toLocaleString(), icon: AlertTriangle, color: "text-amber-500", bg: "bg-amber-50 border border-amber-100" },
              { label: "Resolution Rate", value: `${resolutionRate.toFixed(1)}%`, icon: TrendingUp, color: "text-green-600", bg: "bg-white border-2 border-green-100" },
              { label: "Avg Fix Time", value: avgDays > 0 ? `${avgDays.toFixed(1)}d` : "-", icon: Clock, color: "text-blue-500", bg: "bg-blue-50 border border-blue-100" },
              { label: "Escalated (30+ days)", value: escalatedCount.toLocaleString(), icon: XCircle, color: "text-red-500", bg: "bg-red-50 border border-red-100" },
            ].map((stat, i) => (
              <div key={i} className="p-4 lg:p-6 rounded-md bg-white border border-gray-100  flex flex-col justify-between group hover:-translate-y-1 transition-transform">
                <div className={`w-10 h-10 ${stat.bg} ${stat.color} rounded-md flex items-center justify-center mb-4 group-hover:scale-110 transition-transform`}>
                  <stat.icon size={20} />
                </div>
                <div>
                  <div className="text-2xl font-bold text-gray-900 mb-0.5">{stat.value}</div>
                  <div className="text-[9px] font-bold text-gray-400 uppercase tracking-widest leading-tight">{stat.label}</div>
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 mb-10">
          <div className="bg-white rounded-md border border-gray-100  p-6 relative overflow-hidden group">
            <div className="absolute top-0 right-0 p-4 opacity-5 group-hover:opacity-10 transition-opacity pointer-events-none">
              <Trophy size={60} />
            </div>
            <h2 className="text-lg font-bold text-gray-900 mb-6 relative z-10">Issues by Category</h2>
            <div className="relative z-10">
              <StatsCharts data={categoryData} />
            </div>
          </div>

          <div className="bg-white rounded-md border border-gray-100  p-6 relative overflow-hidden group">
            <Leaf className="absolute -top-6 -right-6 text-green-600/5 rotate-45 group-hover:scale-125 transition-transform" size={60} />
            <h2 className="text-lg font-bold text-gray-900 mb-6">Top 5 Wards This Month</h2>
            <div className="space-y-3">
              {top5.length === 0 ? (
                <p className="text-xs text-gray-400">No MLA data yet.</p>
              ) : (
                top5.map((mla, i) => (
                  <Link
                    key={mla.slug}
                    href={`/authorities/mla/${mla.slug}`}
                    className="flex items-center justify-between p-3.5 rounded-md bg-white border-2 border-green-200 hover:border-green-400 transition-all cursor-pointer group/item no-underline"
                  >
                    <div className="flex items-center gap-3">
                      <div className="w-7 h-7 bg-green-600 text-white rounded-md flex items-center justify-center font-bold text-[10px]  group-hover/item:scale-110 transition-transform">
                        {i + 1}
                      </div>
                      <div>
                        <div className="text-xs font-bold text-gray-900">{mla.mlaName}</div>
                        <div className="text-[9px] font-bold text-gray-400 uppercase tracking-widest">{mla.constituency}</div>
                      </div>
                    </div>
                    <div className="flex items-center gap-1.5 text-green-600 font-bold text-xs">
                      <ChevronUp size={14} />
                      {mla.resolutionRate.toFixed(0)}%
                    </div>
                  </Link>
                ))
              )}
            </div>
          </div>

          <div className="bg-white rounded-md border border-gray-100  p-6 relative overflow-hidden group">
            <Leaf className="absolute -bottom-6 -left-6 text-green-600/5 -rotate-12 group-hover:scale-125 transition-transform" size={60} />
            <h2 className="text-lg font-bold text-gray-900 mb-6">Bottom 5 Wards</h2>
            <div className="space-y-3">
              {bottom5.length === 0 ? (
                <p className="text-xs text-gray-400">No MLA data yet.</p>
              ) : (
                bottom5.map((mla, i) => (
                  <Link
                    key={mla.slug}
                    href={`/authorities/mla/${mla.slug}`}
                    className="flex items-center justify-between p-3.5 rounded-md bg-red-50 border border-red-100 hover:border-red-200 transition-all cursor-pointer group/item no-underline"
                  >
                    <div className="flex items-center gap-3">
                      <div className="w-7 h-7 bg-red-500 text-white rounded-md flex items-center justify-center font-bold text-[10px]  group-hover/item:scale-110 transition-transform">
                        {i + 1}
                      </div>
                      <div>
                        <div className="text-xs font-bold text-gray-900">{mla.mlaName}</div>
                        <div className="text-[9px] font-bold text-red-500/50 uppercase tracking-widest">{mla.constituency}</div>
                      </div>
                    </div>
                    <div className="flex items-center gap-1.5 text-red-500 font-bold text-xs">
                      <ChevronDown size={14} />
                      {mla.resolutionRate.toFixed(0)}%
                    </div>
                  </Link>
                ))
              )}
            </div>
          </div>
        </div>

        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between mb-6 lg:mb-8">
          <div className="min-w-0">
            <h2 className="text-xl lg:text-2xl font-bold text-gray-900 tracking-tight mb-1.5">MLA Performance Rankings</h2>
            <p className="text-gray-500 text-sm font-medium">Historical performance data breakdown.</p>
          </div>
        </div>

        <div className="flex flex-wrap gap-2 mb-6">
          {tabs.map((tab) => (
            <Link
              key={tab.key}
              href={`/leaderboard?sort=${tab.key}`}
              className={`px-4 py-2 text-[10px] font-bold uppercase tracking-widest rounded-md border transition-all no-underline ${sortKey === tab.key
                  ? "bg-green-600 text-white border-green-600  "
                  : "bg-white text-gray-400 border-gray-100 hover:border-green-200 hover:text-green-600"
                }`}
            >
              {tab.label}
            </Link>
          ))}
        </div>

        {top3.length > 0 && (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-10">
            {top3.map((mla, i) => (
              <Link
                key={mla.slug}
                href={`/authorities/mla/${mla.slug}`}
                className={`relative overflow-hidden p-6 rounded-md  group cursor-pointer no-underline hover:-translate-y-2 hover:scale-[1.02] transition-all ${i === 0 ? "bg-green-600 text-white" : "bg-white border border-gray-100 text-gray-900"
                  }`}
              >
                <div className={`absolute -bottom-8 -right-8 opacity-10 group-hover:scale-110 transition-transform duration-700 pointer-events-none ${i === 0 ? "text-white" : "text-green-600"}`}>
                  <Trophy size={140} />
                </div>
                <div className="relative z-10">
                  <div className="flex items-center justify-between mb-4">
                    <div className={`w-12 h-12 rounded-md flex items-center justify-center text-xl font-bold ${i === 0 ? "bg-white/20" : "bg-white text-green-600 border-2 border-green-200"}`}>
                      #{i + 1}
                    </div>
                    <TrendingUp size={20} className={i === 0 ? "text-white/60" : "text-green-600"} />
                  </div>
                  <h3 className="text-lg font-bold mb-0.5 tracking-tight">{mla.mlaName}</h3>
                  <p className={`text-[10px] font-bold uppercase tracking-widest mb-4 ${i === 0 ? "text-white/60" : "text-gray-400"}`}>{mla.constituency}</p>
                  <div className="flex items-end justify-between">
                    <div>
                      <div className="text-2xl font-bold mb-0.5">{mla.resolutionRate.toFixed(1)}%</div>
                      <div className={`text-[9px] font-bold uppercase tracking-widest ${i === 0 ? "text-white/60" : "text-gray-400"}`}>Resolution Rate</div>
                    </div>
                  </div>
                </div>
              </Link>
            ))}
          </div>
        )}

        <div className="bg-white rounded-md lg:rounded-md  border border-gray-100 overflow-hidden mb-8 lg:mb-12">
          {sorted.length === 0 ? (
            <div className="p-12 lg:p-20 text-center">
              <p className="text-gray-400 font-bold text-sm">No MLA data yet. Reports will populate the leaderboard.</p>
            </div>
          ) : (
            <>
              <div className="lg:hidden divide-y divide-gray-100">
                {sorted.map((mla, idx) => {
                  const rank = idx + 1;
                  const isTop3 = rank <= 3;
                  return (
                    <Link
                      key={`${mla.mlaName}-${mla.constituency}-mobile`}
                      href={`/authorities/mla/${mla.slug}`}
                      className="block p-4 hover:bg-green-50/30 transition-all no-underline"
                    >
                      <div className="flex items-start gap-3">
                        <div className={`w-8 h-8 rounded-md flex items-center justify-center font-bold text-[10px] shrink-0 ${isTop3 ? "bg-green-600 text-white" : "bg-gray-50 text-gray-900"}`}>
                          #{rank}
                        </div>
                        <div className="min-w-0 flex-1">
                          <div className="text-sm font-bold text-gray-900 truncate">{mla.mlaName}</div>
                          <div className="text-[9px] font-bold text-gray-400 uppercase tracking-widest truncate">{mla.constituency}</div>
                          <div className="mt-2 flex flex-wrap gap-2">
                            <span className="inline-flex items-center gap-1 text-[10px] font-bold text-green-600 bg-white px-2 py-0.5 rounded-full border-2 border-green-100">
                              <CheckCircle2 size={12} /> {mla.resolutionRate.toFixed(0)}%
                            </span>
                            <span className="inline-flex items-center gap-1 text-[10px] font-bold text-gray-500 bg-gray-50 px-2 py-0.5 rounded-full">
                              <CheckCircle2 size={12} /> {mla.confirmedFixed}
                            </span>
                            <span className="inline-flex items-center gap-1 text-[10px] font-bold text-amber-600 bg-amber-50 px-2 py-0.5 rounded-full">
                              <Clock size={12} /> {mla.pending}
                            </span>
                          </div>
                        </div>
                        <ChevronRight size={16} className="text-gray-300 shrink-0 mt-1" />
                      </div>
                    </Link>
                  );
                })}
              </div>
              <div className="hidden lg:block overflow-x-auto">
            <table className="w-full text-left border-collapse min-w-[800px]">
                <thead>
                  <tr className="bg-white border-b-2 border-gray-200">
                    {["Rank", "MLA & Ward", "Resolution %", "Fixed", "Pending", "Avg Days", "Reopened", "Ignored"].map((h) => (
                      <th key={h} className="px-6 py-4 text-[9px] font-bold text-gray-500 uppercase tracking-[0.2em]">{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {sorted.map((mla, idx) => {
                    const rank = idx + 1;
                    const isTop3 = rank <= 3;
                    return (
                      <tr
                        key={`${mla.mlaName}-${mla.constituency}`}
                        className="group hover:bg-green-50/30 transition-all cursor-pointer border-b border-gray-100 last:border-0"
                      >
                        <td className="px-6 py-4">
                          <div className={`w-7 h-7 rounded-md flex items-center justify-center font-bold text-[10px] ${isTop3 ? "bg-green-600 text-white " : "bg-gray-50 text-gray-900"}`}>
                            {rank}
                          </div>
                        </td>
                        <td className="px-6 py-4">
                          <Link href={`/authorities/mla/${mla.slug}`} className="no-underline flex items-center gap-3">
                            <div className="w-8 h-8 rounded-md bg-white overflow-hidden flex-shrink-0 flex items-center justify-center text-green-600 font-bold text-sm border-2 border-green-100">
                              {mla.photoUrl ? (
                                <img src={mla.photoUrl} alt={mla.mlaName} className="w-full h-full object-cover" />
                              ) : (
                                mla.mlaName.charAt(0)
                              )}
                            </div>
                            <div>
                              <div className="text-xs font-bold text-gray-900 group-hover:text-green-600 transition-colors">{mla.mlaName}</div>
                              <div className="text-[9px] font-bold text-gray-400 uppercase tracking-widest">{mla.constituency}</div>
                            </div>
                          </Link>
                        </td>
                        <td className="px-6 py-4">
                          <div className="flex items-center gap-2">
                            <div className="flex-1 h-1 bg-gray-100 rounded-full overflow-hidden max-w-[60px]">
                              <div
                                className="h-full bg-green-600 rounded-full transition-all duration-1000"
                                style={{ width: `${mla.resolutionRate}%` }}
                              />
                            </div>
                            <span className="text-xs font-bold text-gray-900">{mla.resolutionRate.toFixed(1)}%</span>
                          </div>
                        </td>
                        <td className="px-6 py-4">
                          <div className="flex items-center gap-1.5 text-green-600 font-bold text-xs">
                            <CheckCircle2 size={14} />
                            {mla.confirmedFixed}
                          </div>
                        </td>
                        <td className="px-6 py-4">
                          <div className="flex items-center gap-1.5 text-amber-600 font-bold text-xs">
                            <Clock size={14} />
                            {mla.pending}
                          </div>
                        </td>
                        <td className="px-6 py-4">
                          <div className="text-xs font-bold text-gray-900">
                            {mla.avgResolutionDays != null ? `${mla.avgResolutionDays.toFixed(1)}d` : "-"}
                          </div>
                        </td>
                        <td className="px-6 py-4">
                          <div className="flex items-center gap-1.5 text-red-500 font-bold text-xs">
                            <AlertTriangle size={14} />
                            {mla.reopened}
                          </div>
                        </td>
                        <td className="px-6 py-4">
                          <div className="flex items-center gap-1.5 text-gray-400 font-bold text-xs">
                            <XCircle size={14} />
                            {mla.ignoredCount}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
              </div>
            </>
          )}
        </div>

        {/* -- Authorities Section -- */}
        <div className="mt-12 pt-10 border-t border-gray-100">
          <div className="mb-8">
            <h2 className="text-xl lg:text-2xl font-bold text-gray-900 tracking-tight mb-1.5">Authorities & MLAs</h2>
            <p className="text-gray-500 text-sm font-medium">Track municipal bodies and elected representative performance.</p>
          </div>

          {/* Municipal Bodies */}
          <div className="mb-12">
            <div className="flex items-center gap-2.5 mb-6">
              <div className="w-9 h-9 bg-gray-900 text-white rounded-md flex items-center justify-center">
                <Building2 size={18} />
              </div>
              <div>
                <h3 className="text-lg font-bold text-gray-900">Municipal Bodies</h3>
                <p className="text-[9px] font-bold text-gray-400 uppercase tracking-widest">Government infrastructure agencies</p>
              </div>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              {MUNICIPAL_BODIES.map((body) => (
                <div key={body.name} className={`relative overflow-hidden p-6 rounded-md border group hover:-translate-y-1 transition-all cursor-pointer bg-white ${body.color.replace('bg-', 'border-').replace('text-', '')} hover:shadow-md`}>
                  <div className="absolute -bottom-8 -right-8 opacity-[0.06] group-hover:scale-110 transition-transform duration-700 pointer-events-none">
                    <Shield size={120} className={body.color.split(' ')[1]} />
                  </div>
                  <div className="relative z-10">
                    <div className={`w-12 h-12 ${body.iconBg} rounded-md flex items-center justify-center mb-4 group-hover:scale-110 transition-transform ${body.color.split(' ')[1]}`}>
                      <Shield size={24} />
                    </div>
                    <h4 className="text-lg font-bold mb-0.5 tracking-tight text-gray-900">{body.name}</h4>
                    <p className="text-[10px] font-bold text-gray-500 uppercase tracking-widest mb-3">{body.fullName}</p>
                    <p className="text-xs font-medium text-gray-600 leading-relaxed">{body.desc}</p>
                    <div className={`mt-4 flex items-center gap-2 text-[10px] font-bold ${body.color.split(' ')[1]}`}>View Reports <ArrowUpRight size={12} /></div>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* MLA Grid */}
          <div>
            <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between mb-6">
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="w-9 h-9 bg-green-600 text-white rounded-md flex items-center justify-center">
                  <Users size={18} />
                </div>
                <div>
                  <h3 className="text-lg font-bold text-gray-900">MLAs Being Tracked</h3>
                  <p className="text-[9px] font-bold text-gray-400 uppercase tracking-widest">{sortedAuthMlas.length} representatives found</p>
                </div>
              </div>
              <form action="/leaderboard" method="get" className="relative w-full lg:w-auto">
                {sort !== "overall" && <input type="hidden" name="sort" value={sort} />}
                <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-400" size={16} />
                <input
                  type="search" name="q" defaultValue={q ?? ""}
                  placeholder="Search by name or ward..."
                  className="w-full lg:w-64 pl-10 pr-4 py-2 bg-white border-2 border-gray-200 focus:border-green-400 rounded-md text-xs font-medium outline-none transition-all"
                />
              </form>
            </div>

            {sortedAuthMlas.length === 0 ? (
              <div className="py-16 text-center">
                <p className="text-gray-400 font-bold text-sm">{query ? "No MLAs match your search." : "No MLA data yet."}</p>
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
                {sortedAuthMlas.map((mla, idx) => (
                  <Link
                    key={`${mla.mlaName}-${mla.constituency}`}
                    href={`/authorities/mla/${mla.slug}`}
                    className="group relative overflow-hidden bg-white border border-gray-100 rounded-md p-6  hover:-translate-y-1 hover: hover:border-green-200 transition-all no-underline cursor-pointer"
                  >
                    <div className="absolute -bottom-8 -right-8 opacity-[0.03] group-hover:scale-110 transition-transform duration-700 pointer-events-none">
                      <Trophy size={120} />
                    </div>
                    <div className="relative z-10">
                      <div className="flex items-start justify-between mb-6">
                        <div className="w-14 h-14 bg-green-600 rounded-md overflow-hidden flex items-center justify-center text-white text-xl font-bold  group-hover:scale-110 transition-transform">
                          {mla.photoUrl ? (
                            <img src={mla.photoUrl} alt={mla.mlaName} className="w-full h-full object-cover" />
                          ) : (
                            mla.mlaName.charAt(0)
                          )}
                        </div>
                        {idx < 3 && (
                          <div className="w-7 h-7 bg-amber-400 text-white rounded-md flex items-center justify-center font-bold text-[10px] ">
                            #{idx + 1}
                          </div>
                        )}
                      </div>
                      <h4 className="text-base font-bold text-gray-900 group-hover:text-green-600 transition-colors mb-0.5 tracking-tight">{mla.mlaName}</h4>
                      <p className="text-[9px] font-bold text-gray-400 uppercase tracking-widest mb-6">{mla.constituency}</p>
                      <div className="space-y-3.5">
                        <div>
                          <div className="flex items-center justify-between mb-1.5">
                            <span className="text-[9px] font-bold text-gray-400 uppercase tracking-widest">Resolution</span>
                            <span className="text-xs font-bold text-green-600">{mla.resolutionRate.toFixed(0)}%</span>
                          </div>
                          <div className="h-1 bg-gray-100 rounded-full overflow-hidden">
                            <div className="h-full bg-green-600 rounded-full" style={{ width: `${mla.resolutionRate}%` }} />
                          </div>
                        </div>
                        <div className="flex items-center justify-between pt-3 border-t border-gray-100">
                          <div className="flex items-center gap-1.5 text-gray-400">
                            <CheckCircle2 size={12} className="text-green-600" />
                            <span className="text-[10px] font-bold">{mla.confirmedFixed} fixed</span>
                          </div>
                          <div className="flex items-center gap-1.5 text-gray-400">
                            <Clock size={12} className="text-amber-500" />
                            <span className="text-[10px] font-bold">{mla.pending} pending</span>
                          </div>
                          <div className="flex items-center gap-1.5 text-green-600 font-bold text-[10px] group-hover:gap-2 transition-all">
                            View <ChevronRight size={12} />
                          </div>
                        </div>
                      </div>
                    </div>
                  </Link>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </PageShell>
  );
}
