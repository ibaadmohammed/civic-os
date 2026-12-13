
"use client";

import {
  useEffect,
  useMemo,
  useState,
} from "react";
import dynamic from "next/dynamic";
import { toast } from "sonner";
import { useSession, signIn } from "next-auth/react";
import { useCreateReportMutation } from "@/hooks/useCreateReportMutation";

import {
  REPORT_CATEGORIES,
  type ReportCategoryValue,
} from "@/lib/reportCategories";

import { AREA_TO_MLA } from "@/public/data/areaToMla";
import type { ClientMapMarker } from "@/components/maps/ClientMap";

const ClientMap = dynamic(
  () => import("@/components/maps/ClientMap"),
  { ssr: false }
);

export default function NewReportPage() {
  const { status } = useSession();

  const [title, setTitle] = useState("");
  const [areaName, setAreaName] = useState(AREA_TO_MLA[0]?.area ?? "");
  const [mapAreaText, setMapAreaText] = useState("");
  const [description, setDescription] = useState("");
  const [category, setCategory] =
    useState<ReportCategoryValue>("POTHOLES");

  const [latitude, setLatitude] = useState("");
  const [longitude, setLongitude] = useState("");
  const [marker, setMarker] = useState<ClientMapMarker | null>(null);

  const [mainImage, setMainImage] = useState<File | null>(null);
  const [bodyImages, setBodyImages] = useState<File[]>([]);

  const [geoLoading, setGeoLoading] = useState(false);

  const [previewMain, setPreviewMain] = useState<string | null>(null);
  const [previewBody, setPreviewBody] = useState<string[]>([]);

  // TanStack Query Mutation
  const createReportMutation = useCreateReportMutation();

  // Auto-trigger login if not authenticated
  useEffect(() => {
    if (status === "unauthenticated") {
      signIn("google", { callbackUrl: "/upload" });
    }
  }, [status]);

  // Image previews
  useEffect(() => {
    if (!mainImage) {
      setPreviewMain(null);
      return;
    }

    const url = URL.createObjectURL(mainImage);
    setPreviewMain(url);

    return () => URL.revokeObjectURL(url);
  }, [mainImage]);

  useEffect(() => {
    const urls = bodyImages.map((file) =>
      URL.createObjectURL(file)
    );

    setPreviewBody(urls);

    return () => urls.forEach(URL.revokeObjectURL);
  }, [bodyImages]);

  const canSubmit = useMemo(
    () =>
      Boolean(
        title.trim() &&
        areaName.trim() &&
        description.trim() &&
        category
      ),
    [title, areaName, description, category]
  );

  useEffect(() => {
    const lat = Number(latitude);
    const lng = Number(longitude);

    if (!Number.isFinite(lat) || !Number.isFinite(lng)) return;

    setMarker({ lat, lng });
  }, [latitude, longitude]);

  // Location search
  async function findOnMap() {
    const q = mapAreaText.trim();

    if (!q) return;

    setGeoLoading(true);

    try {
      const query = encodeURIComponent(
        `${q}, Hyderabad, Telangana, India`
      );

      const url =
        `https://nominatim.openstreetmap.org/search?format=json&limit=1&q=${query}`;

      const res = await fetch(url, {
        headers: { Accept: "application/json" },
      });

      const data = await res.json();
      const first = data?.[0];

      const lat = first?.lat ? Number(first.lat) : NaN;
      const lon = first?.lon ? Number(first.lon) : NaN;

      if (!Number.isFinite(lat) || !Number.isFinite(lon)) {
        throw new Error(
          "Location not found. Try a more specific place."
        );
      }

      setMarker({ lat, lng: lon });
      setLatitude(String(lat));
      setLongitude(String(lon));

      toast.success("Location found on map");
    } catch (e: unknown) {
      const msg =
        e instanceof Error
          ? e.message
          : "Failed to locate area on map";

      //setError(msg);
      toast.error(msg);
    } finally {
      setGeoLoading(false);
    }
  }

  // Report submission with TanStack Query
  async function onSubmit(
    e: React.FormEvent<HTMLFormElement>
  ) {
    e.preventDefault();

    if (!canSubmit) return;

    const form = new FormData();

    form.set("title", title);
    form.set("areaName", areaName);
    form.set("mapAreaText", mapAreaText);
    form.set("description", description);
    form.set("category", category);
    form.set("latitude", latitude);
    form.set("longitude", longitude);

    if (mainImage) {
      form.set("mainImage", mainImage);
    }

    for (const file of bodyImages.slice(0, 5)) {
      form.append("bodyImages", file);
    }

    createReportMutation.mutate(form);
  }

  // Show loading while checking auth
  if (status === "loading" || status === "unauthenticated") {
    return (
      <div className="min-h-screen flex items-center justify-center" style={{ background: "var(--bg)" }}>
        <div className="text-center">
          <div className="w-16 h-16 border-4 border-green-600 border-t-transparent rounded-full animate-spin mx-auto mb-4" />
          <p className="text-sm font-bold text-gray-600">
            {status === "loading" ? "Loading..." : "Redirecting to login..."}
          </p>
        </div>
      </div>
    );
  }

  return (
    <div
      className="min-h-screen"
      style={{ background: "var(--bg)" }}
    >
      <div className="mx-auto w-full max-w-2xl px-4 py-6 sm:px-6 lg:py-10">
        <div
          className="rounded-md border p-4 sm:p-6"
          style={{
            background: "var(--surface)",
            borderColor: "var(--border)",
          }}
        >
          <h1
            className="text-2xl font-semibold"
            style={{ color: "var(--text-heading)" }}
          >
            Create report
          </h1>

          {/* Existing Report Form */}
          <form
            className="mt-6 grid gap-4"
            onSubmit={onSubmit}
          >
            <label className="grid gap-2 text-sm">
              Main report image (optional)

              <input
                type="file"
                accept="image/*"
                className="h-11 rounded-md border px-3 text-sm"
                style={{
                  background: "var(--surface)",
                  borderColor: "var(--border)",
                }}
                onChange={(e) =>
                  setMainImage(e.target.files?.[0] ?? null)
                }
              />
            </label>

            {previewMain && (
              <div>
                <p className="mb-2 text-sm font-medium">
                  Main report image
                </p>
                <img
                  src={previewMain}
                  alt="Main report"
                  className="h-48 w-full rounded-md object-cover"
                />
              </div>
            )}

            <label className="grid gap-2 text-sm">
              Title

              <input
                className="h-11 rounded-md border px-3 text-sm outline-none"
                style={{
                  background: "var(--surface)",
                  borderColor: "var(--border)",
                }}
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g. Huge potholes near main road"
                required
              />
            </label>

            <label className="grid gap-2 text-sm">
              Area

              <select
                className="h-11 rounded-md border px-3 text-sm"
                style={{
                  background: "var(--surface)",
                  borderColor: "var(--border)",
                }}
                value={areaName}
                onChange={(e) => setAreaName(e.target.value)}
              >
                {AREA_TO_MLA.map((a) => (
                  <option key={a.area} value={a.area}>
                    {a.area}
                  </option>
                ))}
              </select>
            </label>

            <div className="grid gap-2">
              <label className="grid gap-2 text-sm">
                Map location

                <input
                  className="h-11 rounded-md border px-3 text-sm"
                  style={{
                    background: "var(--surface)",
                    borderColor: "var(--border)",
                  }}
                  value={mapAreaText}
                  onChange={(e) => setMapAreaText(e.target.value)}
                  placeholder="Near IKEA junction, Hitech City"
                />
              </label>

              <button
                type="button"
                onClick={findOnMap}
                disabled={geoLoading || !mapAreaText.trim()}
                className="h-11 rounded-md border text-sm"
                style={{
                  borderColor: "var(--border)",
                  color: "var(--text-primary)",
                }}
              >
                {geoLoading ? "Finding..." : "Find on map"}
              </button>
            </div>

            <label className="grid gap-2 text-sm">
              Category

              <select
                className="h-11 rounded-md border px-3 text-sm"
                style={{
                  background: "var(--surface)",
                  borderColor: "var(--border)",
                }}
                value={category}
                onChange={(e) =>
                  setCategory(
                    e.target.value as ReportCategoryValue
                  )
                }
              >
                {REPORT_CATEGORIES.map((c) => (
                  <option key={c.value} value={c.value}>
                    {c.label}
                  </option>
                ))}
              </select>
            </label>

            <div
              className="mt-2 rounded-md border p-3"
              style={{
                borderColor: "var(--border)",
                background: "var(--primary-light)",
              }}
            >
              <p className="text-xs">
                Click on the map to set the location pin, or type latitude/longitude.
              </p>

              <div className="mt-3 overflow-hidden rounded-md border"
                style={{ borderColor: "var(--border)" }}
              >
                <div className="h-72 w-full">
                  <ClientMap
                    marker={marker}
                    onMarkerChange={(next: ClientMapMarker) => {
                      setMarker(next);
                      setLatitude(String(next.lat));
                      setLongitude(String(next.lng));
                    }}
                  />
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <label className="grid gap-2 text-sm">
                Latitude (optional)

                <input
                  className="h-11 rounded-md border px-3 text-sm"
                  style={{
                    background: "var(--surface)",
                    borderColor: "var(--border)",
                  }}
                  value={latitude}
                  onChange={(e) => setLatitude(e.target.value)}
                  placeholder="17.3850"
                />
              </label>

              <label className="grid gap-2 text-sm">
                Longitude (optional)

                <input
                  className="h-11 rounded-md border px-3 text-sm"
                  style={{
                    background: "var(--surface)",
                    borderColor: "var(--border)",
                  }}
                  value={longitude}
                  onChange={(e) => setLongitude(e.target.value)}
                  placeholder="78.4867"
                />
              </label>
            </div>

            <label className="grid gap-2 text-sm">
              Description

              <textarea
                className="min-h-[120px] rounded-md border px-3 py-2 text-sm"
                style={{
                  background: "var(--surface)",
                  borderColor: "var(--border)",
                }}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Describe the issue clearly..."
                required
              />
            </label>

            <label className="grid gap-2 text-sm">
              Body images (optional, up to 5)

              <input
                type="file"
                accept="image/*"
                multiple
                className="h-11 rounded-md border px-3 text-sm"
                style={{
                  background: "var(--surface)",
                  borderColor: "var(--border)",
                }}
                onChange={(e) =>
                  setBodyImages(
                    Array.from(e.target.files ?? []).slice(0, 5)
                  )
                }
              />
            </label>

            {previewBody.length > 0 && (
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                {previewBody.map((src) => (
                  <div
                    key={src}
                    className="overflow-hidden rounded-md border"
                    style={{ borderColor: "var(--border)" }}
                  >
                    <img
                      src={src}
                      alt="Report attachment"
                      className="h-24 w-full object-cover"
                    />
                  </div>
                ))}
              </div>
            )}

            {createReportMutation.isError && (
              <div className="rounded-md border px-3 py-2 text-sm text-red-600">
                {createReportMutation.error instanceof Error
                  ? createReportMutation.error.message
                  : 'Failed to create report'}
              </div>
            )}

            <button
              type="submit"
              disabled={!canSubmit || createReportMutation.isPending}
              className="mt-2 h-11 rounded-md px-4 text-sm font-medium disabled:opacity-50 disabled:cursor-wait"
              style={{
                background: "var(--primary)",
                color: "var(--text-on-primary)",
                boxShadow: "var(--shadow-green)",
              }}
            >
              {createReportMutation.isPending ? "Creating..." : "Create report"}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
