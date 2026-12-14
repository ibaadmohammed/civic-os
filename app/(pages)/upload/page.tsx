
"use client";

import { useEffect, useMemo, useState } from "react";
import dynamic from "next/dynamic";
import {
  AlertCircle,
  ArrowRight,
  CheckCircle2,
  FileImage,
  ImagePlus,
  Loader2,
  MapPin,
  MapPinned,
  Navigation,
  ShieldCheck,
  Upload,
  X,
} from "lucide-react";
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

const inputClass = `
  h-12 w-full rounded-xl border border-[var(--border)]
  bg-[var(--surface)] px-4 text-sm text-[var(--text-primary)]
  outline-none transition-all placeholder:text-[var(--text-muted)]
  focus:border-[var(--primary)]
  focus:ring-4 focus:ring-[var(--primary-light)]
`;

const labelClass =
  "mb-2 block text-sm font-semibold text-[var(--text-heading)]";

const sectionClass =
  "rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-5 shadow-sm sm:p-6";

function SectionHeading({
  number,
  title,
  description,
  icon: Icon,
}: {
  number: string;
  title: string;
  description: string;
  icon: React.ElementType;
}) {
  return (
    <div className="mb-6 flex items-start gap-3">
      <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[var(--primary-light)] text-[var(--primary)]">
        <Icon size={19} />
      </div>

      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-2">
          <h2 className="text-base font-bold text-[var(--text-heading)]">
            {title}
          </h2>
          <span className="rounded-md bg-[var(--bg)] px-2 py-0.5 text-[10px] font-bold text-[var(--text-muted)]">
            STEP {number}
          </span>
        </div>

        <p className="mt-1 text-xs leading-relaxed text-[var(--text-muted)]">
          {description}
        </p>
      </div>
    </div>
  );
}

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

  const createReportMutation = useCreateReportMutation();

  useEffect(() => {
    if (status === "unauthenticated") {
      signIn("google", { callbackUrl: "/upload" });
    }
  }, [status]);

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

      toast.error(msg);
    } finally {
      setGeoLoading(false);
    }
  }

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

  if (status === "loading" || status === "unauthenticated") {
    return (
      <div
        className="flex min-h-screen items-center justify-center"
        style={{ background: "var(--bg)" }}
      >
        <div className="text-center">
          <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-[var(--primary-light)]">
            <Loader2
              className="animate-spin text-[var(--primary)]"
              size={26}
            />
          </div>

          <p className="text-sm font-bold text-[var(--text-heading)]">
            {status === "loading"
              ? "Preparing your workspace..."
              : "Redirecting to login..."}
          </p>

          <p className="mt-1 text-xs text-[var(--text-muted)]">
            Please wait a moment.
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
      <div className="mx-auto w-full max-w-4xl px-4 py-7 sm:px-6 lg:py-10">

        {/* Page heading */}
        <div className="mb-8">
          <div className="mb-3 inline-flex items-center gap-2 rounded-full border border-[var(--border)] bg-[var(--surface)] px-3 py-1.5 text-[10px] font-bold uppercase tracking-wider text-[var(--primary)]">
            <ShieldCheck size={13} />
            Citizen reporting
          </div>

          <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
            <div>
              <h1 className="text-3xl font-extrabold tracking-tight text-[var(--text-heading)] sm:text-4xl">
                Create a report
              </h1>

              <p className="mt-2 max-w-xl text-sm leading-relaxed text-[var(--text-muted)]">
                Help improve your neighbourhood by reporting civic
                issues. Provide the details and location so authorities
                can take action.
              </p>
            </div>

            <div className="flex items-center gap-2 rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 py-2.5">
              <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-emerald-500/10 text-emerald-600">
                <CheckCircle2 size={17} />
              </span>

              <div>
                <p className="text-xs font-bold text-[var(--text-heading)]">
                  Make a difference
                </p>
                <p className="text-[10px] text-[var(--text-muted)]">
                  Every report matters
                </p>
              </div>
            </div>
          </div>

          {/* Progress indicators */}
          <div className="mt-7 grid grid-cols-3 gap-2">
            {[
              { number: "01", label: "Issue details" },
              { number: "02", label: "Location" },
              { number: "03", label: "Evidence" },
            ].map((step, index) => (
              <div key={step.number}>
                <div className="mb-2 flex items-center gap-2">
                  <span className="text-[10px] font-extrabold text-[var(--primary)]">
                    {step.number}
                  </span>
                  <span className="text-[10px] font-semibold text-[var(--text-secondary)] sm:text-xs">
                    {step.label}
                  </span>
                </div>
                <div
                  className={`h-1 rounded-full ${
                    index === 0
                      ? "bg-[var(--primary)]"
                      : "bg-[var(--border)]"
                  }`}
                />
              </div>
            ))}
          </div>
        </div>

        <form onSubmit={onSubmit} className="space-y-5">

          {/* Section 1: Issue details */}
          <section className={sectionClass}>
            <SectionHeading
              number="01"
              title="Issue details"
              description="Tell us what is happening in your neighbourhood."
              icon={FileImage}
            />

            <div className="space-y-5">
              <div>
                <label className={labelClass}>
                  Report title <span className="text-red-500">*</span>
                </label>

                <input
                  className={inputClass}
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="e.g. Large potholes near the main road"
                  required
                />
                <p className="mt-1.5 text-[10px] text-[var(--text-muted)]">
                  Use a short, descriptive title.
                </p>
              </div>

              <div className="grid gap-5 sm:grid-cols-2">
                <div>
                  <label className={labelClass}>
                    Issue category <span className="text-red-500">*</span>
                  </label>

                  <select
                    className={inputClass}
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
                </div>

                <div>
                  <label className={labelClass}>
                    Area / neighbourhood{" "}
                    <span className="text-red-500">*</span>
                  </label>

                  <select
                    className={inputClass}
                    value={areaName}
                    onChange={(e) => setAreaName(e.target.value)}
                  >
                    {AREA_TO_MLA.map((a) => (
                      <option key={a.area} value={a.area}>
                        {a.area}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className={labelClass}>
                  Detailed description{" "}
                  <span className="text-red-500">*</span>
                </label>

                <textarea
                  className="
                    min-h-[140px] w-full resize-y rounded-xl
                    border border-[var(--border)]
                    bg-[var(--surface)] px-4 py-3 text-sm
                    text-[var(--text-primary)] outline-none
                    transition-all placeholder:text-[var(--text-muted)]
                    focus:border-[var(--primary)]
                    focus:ring-4 focus:ring-[var(--primary-light)]
                  "
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Describe the issue, its severity, how it affects residents, and any other useful details..."
                  required
                />

                <p className="mt-1.5 text-[10px] text-[var(--text-muted)]">
                  Clear descriptions help authorities understand and
                  address the problem.
                </p>
              </div>
            </div>
          </section>

          {/* Section 2: Location */}
          <section className={sectionClass}>
            <SectionHeading
              number="02"
              title="Issue location"
              description="Help authorities identify the exact location of the issue."
              icon={MapPinned}
            />

            <div className="space-y-4">
              <div>
                <label className={labelClass}>
                  Search for a location
                </label>

                <div className="flex flex-col gap-2 sm:flex-row">
                  <div className="relative flex-1">
                    <MapPin
                      size={17}
                      className="absolute left-4 top-1/2 -translate-y-1/2 text-[var(--text-muted)]"
                    />

                    <input
                      className={`${inputClass} pl-11`}
                      value={mapAreaText}
                      onChange={(e) => setMapAreaText(e.target.value)}
                      placeholder="Near IKEA junction, Hitech City"
                    />
                  </div>

                  <button
                    type="button"
                    onClick={findOnMap}
                    disabled={geoLoading || !mapAreaText.trim()}
                    className="
                      inline-flex h-12 items-center justify-center gap-2
                      rounded-xl border border-[var(--border)]
                      bg-[var(--surface)] px-5 text-sm font-bold
                      text-[var(--text-heading)] transition-all
                      hover:border-[var(--primary)] hover:text-[var(--primary)]
                      disabled:cursor-not-allowed disabled:opacity-50
                    "
                  >
                    {geoLoading ? (
                      <Loader2 size={16} className="animate-spin" />
                    ) : (
                      <Navigation size={16} />
                    )}
                    {geoLoading ? "Searching..." : "Find location"}
                  </button>
                </div>
              </div>

              <div className="overflow-hidden rounded-2xl border border-[var(--border)] bg-[var(--bg)]">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border)] px-4 py-3">
                  <div className="flex items-center gap-2">
                    <MapPin size={15} className="text-[var(--primary)]" />
                    <span className="text-xs font-bold text-[var(--text-heading)]">
                      Pin the issue location
                    </span>
                  </div>

                  <span className="rounded-full bg-[var(--primary-light)] px-2.5 py-1 text-[9px] font-bold text-[var(--primary)]">
                    INTERACTIVE MAP
                  </span>
                </div>

                <div className="h-[320px] w-full sm:h-[380px]">
                  <ClientMap
                    marker={marker}
                    onMarkerChange={(next: ClientMapMarker) => {
                      setMarker(next);
                      setLatitude(String(next.lat));
                      setLongitude(String(next.lng));
                    }}
                  />
                </div>

                <div className="flex items-start gap-2 border-t border-[var(--border)] px-4 py-3">
                  <AlertCircle
                    size={15}
                    className="mt-0.5 shrink-0 text-[var(--primary)]"
                  />
                  <p className="text-[11px] leading-relaxed text-[var(--text-muted)]">
                    Click anywhere on the map to place or adjust the
                    location pin. You can also enter coordinates below.
                  </p>
                </div>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className={labelClass}>
                    Latitude <span className="font-normal text-[var(--text-muted)]">(optional)</span>
                  </label>

                  <input
                    className={inputClass}
                    value={latitude}
                    onChange={(e) => setLatitude(e.target.value)}
                    placeholder="17.3850"
                  />
                </div>

                <div>
                  <label className={labelClass}>
                    Longitude <span className="font-normal text-[var(--text-muted)]">(optional)</span>
                  </label>

                  <input
                    className={inputClass}
                    value={longitude}
                    onChange={(e) => setLongitude(e.target.value)}
                    placeholder="78.4867"
                  />
                </div>
              </div>
            </div>
          </section>

          {/* Section 3: Evidence */}
          <section className={sectionClass}>
            <SectionHeading
              number="03"
              title="Supporting evidence"
              description="Upload photos that help illustrate the reported issue."
              icon={ImagePlus}
            />

            <div className="space-y-5">
              <div>
                <label className={labelClass}>
                  Main report image{" "}
                  <span className="font-normal text-[var(--text-muted)]">
                    (optional)
                  </span>
                </label>

                <label className="
                  group flex cursor-pointer flex-col items-center
                  justify-center rounded-2xl border-2 border-dashed
                  border-[var(--border)] bg-[var(--bg)] px-5 py-7
                  text-center transition-all
                  hover:border-[var(--primary)]
                  hover:bg-[var(--primary-light)]
                ">
                  <span className="mb-3 flex h-12 w-12 items-center justify-center rounded-xl bg-[var(--surface)] text-[var(--primary)] shadow-sm transition-transform group-hover:scale-105">
                    <Upload size={21} />
                  </span>

                  <span className="text-sm font-bold text-[var(--text-heading)]">
                    {mainImage ? "Change main image" : "Choose main image"}
                  </span>

                  <span className="mt-1 text-[11px] text-[var(--text-muted)]">
                    Select an image from your device
                  </span>

                  <input
                    type="file"
                    accept="image/*"
                    className="sr-only"
                    onChange={(e) =>
                      setMainImage(e.target.files?.[0] ?? null)
                    }
                  />
                </label>

                {previewMain && (
                  <div className="relative mt-4 overflow-hidden rounded-xl border border-[var(--border)]">
                    <img
                      src={previewMain}
                      alt="Main report preview"
                      className="h-56 w-full object-cover"
                    />

                    <div className="absolute bottom-0 left-0 right-0 flex items-center justify-between bg-black/60 px-3 py-2 backdrop-blur-sm">
                      <span className="truncate text-xs font-semibold text-white">
                        {mainImage?.name}
                      </span>

                      <button
                        type="button"
                        onClick={() => setMainImage(null)}
                        aria-label="Remove main image"
                        className="ml-3 rounded-lg bg-white/20 p-1.5 text-white hover:bg-white/30"
                      >
                        <X size={14} />
                      </button>
                    </div>
                  </div>
                )}
              </div>

              <div className="border-t border-[var(--border)] pt-5">
                <div className="mb-3 flex items-center justify-between gap-2">
                  <label className={labelClass}>
                    Additional images
                  </label>

                  <span className="rounded-full bg-[var(--bg)] px-2.5 py-1 text-[10px] font-bold text-[var(--text-muted)]">
                    UP TO 5
                  </span>
                </div>

                <label className="
                  group flex cursor-pointer items-center gap-3
                  rounded-xl border border-[var(--border)]
                  bg-[var(--bg)] p-4 transition-all
                  hover:border-[var(--primary)]
                ">
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[var(--primary-light)] text-[var(--primary)]">
                    <ImagePlus size={19} />
                  </span>

                  <span className="min-w-0 flex-1">
                    <span className="block text-xs font-bold text-[var(--text-heading)]">
                      Add supporting photos
                    </span>
                    <span className="mt-1 block text-[10px] text-[var(--text-muted)]">
                      {bodyImages.length}/5 images selected
                    </span>
                  </span>

                  <ArrowRight
                    size={16}
                    className="text-[var(--text-muted)] transition-transform group-hover:translate-x-1"
                  />

                  <input
                    type="file"
                    accept="image/*"
                    multiple
                    className="sr-only"
                    onChange={(e) =>
                      setBodyImages(
                        Array.from(e.target.files ?? []).slice(0, 5)
                      )
                    }
                  />
                </label>

                {previewBody.length > 0 && (
                  <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3">
                    {previewBody.map((src, index) => (
                      <div
                        key={src}
                        className="group relative overflow-hidden rounded-xl border border-[var(--border)]"
                      >
                        <img
                          src={src}
                          alt={`Supporting report image ${index + 1}`}
                          className="h-28 w-full object-cover transition-transform duration-300 group-hover:scale-105"
                        />

                        <span className="absolute bottom-2 left-2 rounded-md bg-black/60 px-2 py-1 text-[9px] font-bold text-white">
                          IMAGE {index + 1}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </section>

          {/* Error message */}
          {createReportMutation.isError && (
            <div className="flex items-start gap-3 rounded-xl border border-red-500/20 bg-red-500/5 p-4">
              <AlertCircle
                size={18}
                className="mt-0.5 shrink-0 text-red-500"
              />

              <div>
                <p className="text-sm font-bold text-red-600">
                  Unable to create report
                </p>

                <p className="mt-1 text-xs text-red-500">
                  {createReportMutation.error instanceof Error
                    ? createReportMutation.error.message
                    : "Failed to create report"}
                </p>
              </div>
            </div>
          )}

          {/* Submit */}
          <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-5 shadow-sm sm:p-6">
            <div className="mb-5 flex items-start gap-3">
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-emerald-500/10 text-emerald-600">
                <ShieldCheck size={18} />
              </span>

              <div>
                <p className="text-sm font-bold text-[var(--text-heading)]">
                  Ready to make a difference?
                </p>
                <p className="mt-1 text-xs leading-relaxed text-[var(--text-muted)]">
                  Review your details before submitting. Your report
                  will be sent for processing.
                </p>
              </div>
            </div>

            <button
              type="submit"
              disabled={!canSubmit || createReportMutation.isPending}
              className="
                flex h-12 w-full items-center justify-center gap-2
                rounded-xl bg-[var(--primary)] px-5
                text-sm font-bold text-[var(--text-on-primary)]
                shadow-[var(--shadow-green)]
                transition-all duration-200
                hover:-translate-y-0.5 hover:brightness-110
                active:translate-y-0
                disabled:cursor-not-allowed disabled:opacity-50
              "
            >
              {createReportMutation.isPending ? (
                <>
                  <Loader2 size={17} className="animate-spin" />
                  Creating report...
                </>
              ) : (
                <>
                  <Upload size={17} />
                  Submit report
                  <ArrowRight size={16} />
                </>
              )}
            </button>

            <p className="mt-3 text-center text-[10px] text-[var(--text-muted)]">
              Please provide accurate information to help resolve
              civic issues.
            </p>
          </div>
        </form>
      </div>
    </div>
  );
}
