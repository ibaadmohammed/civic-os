"use client";

import dynamic from "next/dynamic";

const DashboardMapClient = dynamic(
  () => import("@/app/(main)/dashboard/_components/DashboardMapClient"),
  { ssr: false }
);

import type { MapReport } from "@/app/(main)/dashboard/_components/DashboardMapClient";
import type { WardCountMap } from "@/app/(main)/dashboard/_components/DashboardMapClient";

export default function DashboardMapWrapper({
  reports,
  wardCounts,
}: {
  reports: MapReport[];
  wardCounts: WardCountMap;
}) {
  return <DashboardMapClient reports={reports} wardCounts={wardCounts} />;
}
