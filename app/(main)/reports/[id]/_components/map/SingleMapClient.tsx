
"use client";

import dynamic from "next/dynamic";

const SingleMap = dynamic(() => import("./SingleMap"), {
  ssr: false,
  loading: () => (
    <div className="h-full flex items-center justify-center rounded-xl border border-[var(--border)] bg-[var(--surface-muted, var(--surface-tint))] text-xs font-bold text-[var(--text-muted, var(--text-body))]">
      Loading Map...
    </div>
  ),
});

export default function SingleMapClient({
  lat,
  lng,
  category,
}: {
  lat: number;
  lng: number;
  category?: string;
}) {
  return <SingleMap lat={lat} lng={lng} category={category} />;
}
