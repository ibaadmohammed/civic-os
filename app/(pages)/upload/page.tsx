
"use client";

import {
  useEffect,
  useMemo,
  useRef,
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

type Detection = {
  label: string;
  confidence: number;
  bbox?: number[] | {
    x: number;
    y: number;
    width: number;
    height: number;
  };
};

type DetectionResponse = {
  detections: Detection[];
  suggestedCategory?: string;
};

type Mode = "photo" | "camera";

export default function NewReportPage() {
  const { data: session, status } = useSession();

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

  // ML detection state
  const [mode, setMode] = useState<Mode>("photo");
  const [detecting, setDetecting] = useState(false);
  const [detections, setDetections] = useState<Detection[]>([]);
  const [suggestedCategory, setSuggestedCategory] = useState("");
  const [cameraActive, setCameraActive] = useState(false);
  const [cameraError, setCameraError] = useState("");

  const videoRef = useRef<HTMLVideoElement>(null);
  const cameraCanvasRef = useRef<HTMLCanvasElement>(null);
  const cameraStreamRef = useRef<MediaStream | null>(null);
  const cameraBusyRef = useRef(false);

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

  // Stop camera when page is closed
  useEffect(() => {
    return () => {
      cameraStreamRef.current?.getTracks().forEach((track) =>
        track.stop()
      );
    };
  }, []);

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

  // ML detection API
  async function runDetection(
    file: File
  ): Promise<DetectionResponse> {
    const formData = new FormData();
    formData.append("image", file);

    const response = await fetch("/api/ml/detect", {
      method: "POST",
      body: formData,
    });

    const data = await response.json();

    if (!response.ok) {
      throw new Error(
        data?.error || "AI detection failed"
      );
    }

    return data as DetectionResponse;
  }

  // Photo detection
  async function detectPhoto() {
    if (!mainImage) {
      toast.error("Please select a photo first");
      return;
    }

    setDetecting(true);
    setDetections([]);
    setSuggestedCategory("");

    try {
      const result = await runDetection(mainImage);

      setDetections(result.detections ?? []);

      if (result.suggestedCategory) {
        const validCategory = REPORT_CATEGORIES.find(
          (item) => item.value === result.suggestedCategory
        );

        if (validCategory) {
          setCategory(
            validCategory.value as ReportCategoryValue
          );

          setSuggestedCategory(validCategory.label);
        }
      }

      if (result.detections?.length) {
        toast.success(
          `${result.detections.length} object(s) detected`
        );
      } else {
        toast.info("No objects detected");
      }
    } catch (e: unknown) {
      const msg =
        e instanceof Error
          ? e.message
          : "Detection failed";

      toast.error(msg);
    } finally {
      setDetecting(false);
    }
  }

  // Bounding box coordinate helper
  function getBox(
    bbox: Detection["bbox"],
    width: number,
    height: number
  ) {
    if (!bbox) return null;

    let x: number;
    let y: number;
    let w: number;
    let h: number;

    if (Array.isArray(bbox)) {
      [x, y, w, h] = bbox;
    } else {
      ({ x, y, width: w, height: h } = bbox);
    }

    if (![x, y, w, h].every(Number.isFinite)) {
      return null;
    }

    // Support normalized or pixel coordinates
    if (
      x >= 0 && x <= 1 &&
      y >= 0 && y <= 1 &&
      w >= 0 && w <= 1 &&
      h >= 0 && h <= 1
    ) {
      x *= width;
      y *= height;
      w *= width;
      h *= height;
    }

    return { x, y, w, h };
  }

  // Camera setup
  async function startCamera() {
    try {
      setCameraError("");

      if (!navigator.mediaDevices?.getUserMedia) {
        throw new Error(
          "Camera access is unavailable. Use HTTPS or localhost."
        );
      }

      const stream =
        await navigator.mediaDevices.getUserMedia({
          video: {
            facingMode: { ideal: "environment" },
          },
          audio: false,
        });

      cameraStreamRef.current = stream;

      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play();
      }

      setCameraActive(true);
      toast.success("Camera started");
    } catch (e: unknown) {
      const msg =
        e instanceof Error
          ? e.message
          : "Unable to access camera";

      setCameraError(msg);
      toast.error(msg);
    }
  }

  function stopCamera() {
    cameraStreamRef.current?.getTracks().forEach((track) =>
      track.stop()
    );

    cameraStreamRef.current = null;
    setCameraActive(false);
    setDetections([]);

    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }

    const canvas = cameraCanvasRef.current;
    const ctx = canvas?.getContext("2d");

    if (canvas && ctx) {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
    }
  }

  // Live detection every 1000ms
  useEffect(() => {
    if (!cameraActive) return;

    const interval = window.setInterval(async () => {
      const video = videoRef.current;

      if (
        !video ||
        video.readyState < 2 ||
        cameraBusyRef.current
      ) {
        return;
      }

      const canvas = document.createElement("canvas");

      canvas.width = video.videoWidth;
      canvas.height = video.videoHeight;

      const ctx = canvas.getContext("2d");

      if (!ctx) return;

      ctx.drawImage(video, 0, 0);

      cameraBusyRef.current = true;

      try {
        const blob = await new Promise<Blob | null>(
          (resolve) =>
            canvas.toBlob(
              resolve,
              "image/jpeg",
              0.8
            )
        );

        if (!blob) return;

        const file = new File(
          [blob],
          "camera-frame.jpg",
          { type: "image/jpeg" }
        );

        const result = await runDetection(file);

        setDetections(result.detections ?? []);

        if (result.suggestedCategory) {
          const valid = REPORT_CATEGORIES.find(
            (item) =>
              item.value === result.suggestedCategory
          );

          if (valid) {
            setCategory(
              valid.value as ReportCategoryValue
            );

            setSuggestedCategory(valid.label);
          }
        }
      } catch (e) {
        console.error("Live detection error:", e);
      } finally {
        cameraBusyRef.current = false;
      }
    }, 1000);

    return () => window.clearInterval(interval);
  }, [cameraActive]);

  // Capture current camera frame for report
  async function captureFrame() {
    const video = videoRef.current;

    if (!video || video.readyState < 2) {
      toast.error("Camera is not ready");
      return;
    }

    const canvas = document.createElement("canvas");

    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;

    const ctx = canvas.getContext("2d");

    if (!ctx) return;

    ctx.drawImage(video, 0, 0);

    canvas.toBlob(
      (blob) => {
        if (!blob) {
          toast.error("Failed to capture frame");
          return;
        }

        const file = new File(
          [blob],
          `civicos-capture-${Date.now()}.jpg`,
          { type: "image/jpeg" }
        );

        setMainImage(file);
        setMode("photo");

        toast.success(
          "Camera frame added to report"
        );

        stopCamera();
      },
      "image/jpeg",
      0.9
    );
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

          {/* AI Detection Section */}
          <section
            className="mt-6 rounded-md border p-4"
            style={{
              borderColor: "var(--border)",
              background: "var(--primary-light)",
            }}
          >
            <div className="mb-4">
              <h2
                className="text-lg font-semibold"
                style={{ color: "var(--text-heading)" }}
              >
                AI-powered issue detection
              </h2>

              <p
                className="mt-1 text-sm"
                style={{ color: "var(--text-muted)" }}
              >
                Detect civic issues using a photo or live camera.
              </p>
            </div>

            <div className="mb-4 grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => {
                  stopCamera();
                  setMode("photo");
                }}
                className="rounded-md px-3 py-3 text-sm font-medium"
                style={{
                  background:
                    mode === "photo"
                      ? "var(--primary)"
                      : "var(--surface)",
                  color:
                    mode === "photo"
                      ? "var(--text-on-primary)"
                      : "var(--text-primary)",
                }}
              >
                <span className="block text-lg">??</span>
                Photo detection
              </button>

              <button
                type="button"
                onClick={() => setMode("camera")}
                className="rounded-md px-3 py-3 text-sm font-medium"
                style={{
                  background:
                    mode === "camera"
                      ? "var(--primary)"
                      : "var(--surface)",
                  color:
                    mode === "camera"
                      ? "var(--text-on-primary)"
                      : "var(--text-primary)",
                }}
              >
                <span className="block text-lg">??</span>
                Live camera
              </button>
            </div>

            {mode === "photo" && (
              <div className="grid gap-3">
                <label className="grid gap-2 text-sm">
                  Select an image for AI analysis

                  <input
                    type="file"
                    accept="image/*"
                    className="w-full rounded-md border p-3 text-sm"
                    style={{
                      background: "var(--surface)",
                      borderColor: "var(--border)",
                    }}
                    onChange={(e) => {
                      setMainImage(
                        e.target.files?.[0] ?? null
                      );
                      setDetections([]);
                      setSuggestedCategory("");
                    }}
                  />
                </label>

                {previewMain && (
                  <div className="relative overflow-hidden rounded-md border">
                    <img
                      src={previewMain}
                      alt="Selected report"
                      className="block w-full object-contain"
                      id="civicos-photo-preview"
                    />

                    <div className="pointer-events-none absolute inset-0">
                      {detections.map((detection, index) => {
                        const image = document.getElementById(
                          "civicos-photo-preview"
                        ) as HTMLImageElement | null;

                        if (!image?.naturalWidth || !image?.naturalHeight) {
                          return null;
                        }

                        const box = getBox(
                          detection.bbox,
                          image.naturalWidth,
                          image.naturalHeight
                        );

                        if (!box) return null;

                        return (
                          <div
                            key={index}
                            className="absolute border-2 border-green-500"
                            style={{
                              left: `${(box.x / image.naturalWidth) * 100}%`,
                              top: `${(box.y / image.naturalHeight) * 100}%`,
                              width: `${(box.w / image.naturalWidth) * 100}%`,
                              height: `${(box.h / image.naturalHeight) * 100}%`,
                            }}
                          >
                            <span className="absolute -top-6 left-0 whitespace-nowrap rounded bg-green-600 px-2 py-1 text-xs text-white">
                              {detection.label}{" "}
                              {(detection.confidence * 100).toFixed(1)}%
                            </span>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}

                <button
                  type="button"
                  onClick={detectPhoto}
                  disabled={!mainImage || detecting}
                  className="h-11 rounded-md px-4 text-sm font-semibold disabled:opacity-50"
                  style={{
                    background: "var(--primary)",
                    color: "var(--text-on-primary)",
                  }}
                >
                  {detecting
                    ? "Analyzing image..."
                    : "Detect civic issues"}
                </button>
              </div>
            )}

            {mode === "camera" && (
              <div className="grid gap-3">
                <div className="relative overflow-hidden rounded-md bg-black">
                  <video
                    ref={videoRef}
                    autoPlay
                    playsInline
                    muted
                    className="block w-full"
                  />

                  <canvas
                    ref={cameraCanvasRef}
                    className="hidden"
                  />

                  <div className="pointer-events-none absolute inset-0">
                    {videoRef.current &&
                      detections.map((detection, index) => {
                        const video = videoRef.current;

                        if (!video?.videoWidth) return null;

                        const box = getBox(
                          detection.bbox,
                          video.videoWidth,
                          video.videoHeight
                        );

                        if (!box) return null;

                        return (
                          <div
                            key={index}
                            className="absolute border-2 border-green-400"
                            style={{
                              left: `${(box.x / video.videoWidth) * 100}%`,
                              top: `${(box.y / video.videoHeight) * 100}%`,
                              width: `${(box.w / video.videoWidth) * 100}%`,
                              height: `${(box.h / video.videoHeight) * 100}%`,
                            }}
                          >
                            <span className="absolute -top-6 left-0 whitespace-nowrap rounded bg-green-600 px-2 py-1 text-xs text-white">
                              {detection.label}{" "}
                              {(detection.confidence * 100).toFixed(1)}%
                            </span>
                          </div>
                        );
                      })}
                  </div>
                </div>

                {cameraError && (
                  <p className="text-sm text-red-500">
                    {cameraError}
                  </p>
                )}

                {!cameraActive ? (
                  <button
                    type="button"
                    onClick={startCamera}
                    className="h-11 rounded-md font-semibold"
                    style={{
                      background: "var(--primary)",
                      color: "var(--text-on-primary)",
                    }}
                  >
                    Start live camera
                  </button>
                ) : (
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={captureFrame}
                      className="h-11 rounded-md text-sm font-semibold"
                      style={{
                        background: "var(--primary)",
                        color: "var(--text-on-primary)",
                      }}
                    >
                      Capture for report
                    </button>

                    <button
                      type="button"
                      onClick={stopCamera}
                      className="h-11 rounded-md border text-sm font-semibold"
                      style={{
                        borderColor: "var(--border)",
                        color: "var(--text-primary)",
                      }}
                    >
                      Stop camera
                    </button>
                  </div>
                )}

                <p
                  className="text-xs"
                  style={{ color: "var(--text-muted)" }}
                >
                  Live detection runs approximately once per second.
                  Camera access requires permission.
                </p>
              </div>
            )}

            {/* Detection Results */}
            {detections.length > 0 && (
              <div className="mt-4 rounded-md border p-3"
                style={{
                  background: "var(--surface)",
                  borderColor: "var(--border)",
                }}
              >
                <h3 className="mb-3 text-sm font-semibold">
                  Detection results
                </h3>

                <div className="grid gap-2">
                  {detections.map((item, index) => (
                    <div
                      key={index}
                      className="flex items-center justify-between text-sm"
                    >
                      <span>{item.label}</span>
                      <span className="font-semibold text-green-600">
                        {(item.confidence * 100).toFixed(1)}%
                      </span>
                    </div>
                  ))}
                </div>

                {suggestedCategory && (
                  <p className="mt-3 text-sm text-green-600">
                    Suggested category: {suggestedCategory}
                  </p>
                )}
              </div>
            )}
          </section>

          {/* Existing Report Form */}
          <form
            className="mt-6 grid gap-4"
            onSubmit={onSubmit}
          >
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
