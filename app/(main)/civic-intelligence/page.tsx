
import type { Metadata } from "next";
import { Flame } from "lucide-react";
import { PageShell } from "@/app/_components/global";
import { CivicIntelligenceClient } from "./_components";

export const metadata: Metadata = {
  title: "Community Insights",
  description:
    "Discover civic issue concentrations, recurring problems, and unresolved hotspots across local areas.",
};

export default function CivicIntelligencePage() {
  return (
    <PageShell>
      <div className="mx-auto max-w-[1600px] px-4 py-6 lg:p-10">
        <div className="mb-6 lg:mb-10">
          <div className="mb-3 flex items-center gap-2">
            <Flame className="h-5 w-5 text-[var(--primary)]" />
            <span className="text-sm font-bold uppercase tracking-wider text-[var(--primary)]">
              Civic Intelligence
            </span>
          </div>

          <h1 className="text-2xl font-bold tracking-tight text-gray-900 dark:text-gray-100 sm:text-3xl lg:text-4xl">
            Community Hotspot Analysis
          </h1>

          <p className="mt-2 max-w-3xl text-sm leading-6 text-gray-500 dark:text-gray-400 sm:text-base">
            Identify recurring civic problems through geographic complaint
            clustering. Discover high-concentration areas, monitor unresolved
            issues, and understand what needs attention.
          </p>
        </div>

        <CivicIntelligenceClient />
      </div>
    </PageShell>
  );
}
