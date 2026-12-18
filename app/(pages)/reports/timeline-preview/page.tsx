import { notFound } from "next/navigation";

import ReportTimeline from "../_components/timeline/ReportTimeline";
import { buildFixtures } from "../_components/timeline/fixtures";

export const dynamic = "force-dynamic";

export default function TimelinePreviewPage() {
  if (process.env.NODE_ENV !== "development") {
    notFound();
  }

  const fixtures = buildFixtures();

  return (
    <div className="px-4 lg:px-6 py-6 max-w-3xl mx-auto space-y-10">
      <header>
        <h1 className="text-xl font-bold text-slate-900 dark:text-gray-100">
          Report timeline preview
        </h1>
        <p className="text-sm text-slate-500 dark:text-gray-400 mt-1">
          Development-only fixture scenarios for the tracking timeline.
        </p>
      </header>

      {fixtures.map((fixture) => (
        <section key={fixture.id} className="space-y-2">
          <h2 className="text-[10px] font-bold uppercase tracking-wider text-slate-400 dark:text-gray-500">
            {fixture.title}
          </h2>
          <ReportTimeline
            report={fixture.report}
            events={fixture.events}
            authorities={fixture.authorities}
          />
        </section>
      ))}
    </div>
  );
}
