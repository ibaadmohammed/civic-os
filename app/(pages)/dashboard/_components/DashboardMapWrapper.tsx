"use client";

import dynamic from "next/dynamic";

const DashboardMapClient = dynamic(
  () => import("@/app/(pages)/dashboard/_components/DashboardMapClient"),
  { ssr: false }
);

import type { MapReport } from "@/app/(pages)/dashboard/_components/DashboardMapClient";
import type { WardCountMap } from "@/app/(pages)/dashboard/_components/DashboardMapClient";

export default function DashboardMapWrapper({
  reports,
  wardCounts,
}: {
  reports: MapReport[];
  wardCounts: WardCountMap;
}) {
  return <DashboardMapClient reports={reports} wardCounts={wardCounts} />;
}
