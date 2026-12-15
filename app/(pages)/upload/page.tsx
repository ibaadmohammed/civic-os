
"use client";

import { useState, useRef, useEffect } from "react";
import {
  Camera,
  Upload,
  Loader2,
  CheckCircle2,
  XCircle,
  MapPin,
  Info,
  Sparkles,
  ChevronDown,
  ChevronUp,
} from "lucide-react";
import { toast } from "sonner";
import { useSession, signIn } from "next-auth/react";
import { useRouter } from "next/navigation";
import { motion, AnimatePresence } from "framer-motion";

interface PipelineEvent {
  step: string;
  status: "running" | "done" | "failed";
  message: string;
  detail?: string;
  errorType?: "rejection" | "server";
  ms?: number;
  data?: any;
}

interface StepDisplay {
  key: string;
  status: "running" | "done" | "failed";
  message: string;
  detail?: string;
  ms?: number;
}

export default function MLUploadPage() {
  const { status } = useSession();
  const router = useRouter();

  const [image, setImage] = useState<File | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);
  const [steps, setSteps] = useState<StepDisplay[]>([]);
  const [result, setResult] = useState<any>(null);
  const [error, setError] = useState<string | null>(null);
  const [errorType, setErrorType] = useState<"rejection" | "server">(
    "server"
  );
  const [elapsedTime, setElapsedTime] = useState(0);
  const [showDetails, setShowDetails] = useState(false);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const startTimeRef = useRef<number>(0);
  const timerRef = useRef<NodeJS.Timeout | null>(null);

  useEffect(() => {
    if (status === "unauthenticated") {
      signIn("google", { callbackUrl: "/upload" });
    }
  }, [status]);

  useEffect(() => {
    if (!image) {
      setPreview(null);
      return;
    }

    const url = URL.createObjectURL(image);
    setPreview(url);

    return () => URL.revokeObjectURL(url);
  }, [image]);

  useEffect(() => {
    if (uploading) {
      startTimeRef.current = Date.now();

      timerRef.current = setInterval(() => {
        setElapsedTime(Date.now() - startTimeRef.current);
      }, 100);
    } else {
      if (timerRef.current) {
        clearInterval(timerRef.current);
        timerRef.current = null;
      }
    }

    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
    };
  }, [uploading]);

  const handleFileSelect = (file: File) => {
    if (!file.type.startsWith("image/")) {
      toast.error("Please select an image file");
      return;
    }

    if (file.size > 10 * 1024 * 1024) {
      toast.error("Image must be less than 10MB");
      return;
    }

    setImage(file);
    setResult(null);
    setError(null);
    setErrorType("server");
    setSteps([]);
    setElapsedTime(0);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();

    const file = e.dataTransfer.files[0];

    if (file) handleFileSelect(file);
  };

  const handleCapture = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];

    if (file) handleFileSelect(file);

    e.target.value = "";
  };

  const getCurrentLocation = (): Promise<{
    latitude: number;
    longitude: number;
    accuracy: number;
  }> => {
    return new Promise((resolve, reject) => {
      if (!navigator.geolocation) {
        reject(new Error("Geolocation not supported"));
        return;
      }

      navigator.geolocation.getCurrentPosition(
        (position) => {
          resolve({
            latitude: position.coords.latitude,
            longitude: position.coords.longitude,
            accuracy: position.coords.accuracy,
          });
        },
        (error) => {
          reject(error);
        },
        {
          enableHighAccuracy: true,
          timeout: 10000,
        }
      );
    });
  };

  const handleSubmit = async () => {
    if (!image || uploading) return;

    setUploading(true);
    setSteps([]);
    setError(null);
    setErrorType("server");
    setResult(null);
    setElapsedTime(0);

    try {
      let location: {
        latitude: number;
        longitude: number;
        accuracy: number;
      } | null = null;

      try {
        location = await getCurrentLocation();
      } catch (locError) {
        console.warn("Could not get location:", locError);
      }

      const formData = new FormData();
      formData.append("image", image);

      if (location) {
        formData.append("latitude", String(location.latitude));
        formData.append("longitude", String(location.longitude));
        formData.append("locationSource", "GPS");
        formData.append("accuracyMeters", String(location.accuracy));
      }

      const response = await fetch("/api/ml/upload", {
        method: "POST",
        body: formData,
      });

      if (!response.ok || !response.body) {
        throw new Error("Upload request failed");
      }

      const reader = response.body.getReader();
      const decoder = new TextDecoder();

      let buffer = "";
      let streamFailed = false;
      let streamSucceeded = false;

      while (true) {
        const { done, value } = await reader.read();

        if (done) break;

        buffer += decoder.decode(value, { stream: true });

        const lines = buffer.split("\n");
        buffer = lines.pop() || "";

        for (const line of lines) {
          if (!line.trim()) continue;

          let event: PipelineEvent;

          try {
            event = JSON.parse(line);
          } catch (parseError) {
            console.error("Failed to parse pipeline event:", parseError);
            continue;
          }

          setSteps((prev) => {
            const existing = prev.findIndex(
              (step) => step.key === event.step
            );

            const newStep: StepDisplay = {
              key: event.step,
              status: event.status,
              message: event.message,
              detail:
                event.status === "failed" ? undefined : event.detail,
              ms: event.ms,
            };

            if (existing >= 0) {
              const updated = [...prev];
              updated[existing] = newStep;
              return updated;
            }

            return [...prev, newStep];
          });

          if (event.step === "success" && event.data) {
            streamSucceeded = true;

            setResult(event.data);
            toast.success("Report created successfully!");

            setTimeout(() => {
              router.push(`/reports/${event.data.reportId}`);
            }, 3000);
          }

          if (event.status === "failed") {
            streamFailed = true;

            const type =
              event.errorType === "rejection"
                ? "rejection"
                : "server";

            const message =
              type === "rejection"
                ? "Image rejected"
                : "Something went wrong, please try again";

            setErrorType(type);
            setError(message);
            toast.error(message);

            break;
          }
        }

        if (streamFailed) {
          await reader.cancel();
          break;
        }
      }

      // Process any final event left in the stream buffer.
      if (!streamFailed && buffer.trim()) {
        try {
          const event: PipelineEvent = JSON.parse(buffer);

          setSteps((prev) => {
            const existing = prev.findIndex(
              (step) => step.key === event.step
            );

            const newStep: StepDisplay = {
              key: event.step,
              status: event.status,
              message: event.message,
              detail:
                event.status === "failed" ? undefined : event.detail,
              ms: event.ms,
            };

            if (existing >= 0) {
              const updated = [...prev];
              updated[existing] = newStep;
              return updated;
            }

            return [...prev, newStep];
          });

          if (event.step === "success" && event.data) {
            streamSucceeded = true;

            setResult(event.data);
            toast.success("Report created successfully!");

            setTimeout(() => {
              router.push(`/reports/${event.data.reportId}`);
            }, 3000);
          }

          if (event.status === "failed") {
            streamFailed = true;

            const type =
              event.errorType === "rejection"
                ? "rejection"
                : "server";

            const message =
              type === "rejection"
                ? "Image rejected"
                : "Something went wrong, please try again";

            setErrorType(type);
            setError(message);
            toast.error(message);
          }
        } catch (parseError) {
          console.error("Failed to parse final pipeline event:", parseError);
        }
      }

      if (!streamFailed && !streamSucceeded) {
        throw new Error("Pipeline ended without a result");
      }
    } catch (err) {
      console.error("Upload request failed:", err);

      const message = "Something went wrong, please try again";

      setErrorType("server");
      setError(message);
      toast.error(message);
    } finally {
      setUploading(false);
    }
  };

  if (status === "loading" || status === "unauthenticated") {
    return (
      <div
        className="flex min-h-screen items-center justify-center"
        style={{ background: "var(--bg)" }}
      >
        <div className="text-center">
          <Loader2 className="mx-auto mb-4 h-12 w-12 animate-spin text-[var(--primary)]" />

          <p className="text-sm font-bold text-[var(--text-heading)]">
            {status === "loading"
              ? "Loading..."
              : "Redirecting to login..."}
          </p>
        </div>
      </div>
    );
  }

  const formatTime = (ms: number) => {
    return (ms / 1000).toFixed(1);
  };

  return (
    <div className="min-h-screen" style={{ background: "var(--bg)" }}>
      <div className="mx-auto w-full max-w-2xl px-4 py-8">
        {/* Header */}
        <div className="mb-8 text-center">
          <div className="mb-4 inline-flex items-center gap-2 rounded-full border border-[var(--border)] bg-[var(--surface)] px-4 py-2">
            <Sparkles size={16} className="text-[var(--primary)]" />

            <span className="text-xs font-bold text-[var(--primary)]">
              AI-POWERED REPORTING
            </span>
          </div>

          <h1 className="text-3xl font-extrabold text-[var(--text-heading)] sm:text-4xl">
            Quick Report
          </h1>

          <p className="mt-2 text-sm text-[var(--text-muted)]">
            Just snap a photo. We&apos;ll handle the rest with AI.
          </p>
        </div>

        {/* Upload Area */}
        {!image && (
          <div
            onDrop={handleDrop}
            onDragOver={(e) => e.preventDefault()}
            className="mb-6 overflow-hidden rounded-2xl border-2 border-dashed border-[var(--border)] bg-[var(--surface)] p-8 text-center transition-colors hover:border-[var(--primary)]"
          >
            <div className="mx-auto mb-4 flex h-20 w-20 items-center justify-center rounded-full bg-[var(--primary-light)] text-[var(--primary)]">
              <Camera size={36} />
            </div>

            <h3 className="mb-2 text-lg font-bold text-[var(--text-heading)]">
              Take or upload a photo
            </h3>

            <p className="mb-6 text-sm text-[var(--text-muted)]">
              Snap a photo of the civic issue (pothole, garbage, broken
              streetlight, etc.)
            </p>

            <div className="flex flex-col gap-3 sm:flex-row sm:justify-center">
              <label className="inline-flex h-12 cursor-pointer items-center justify-center gap-2 rounded-xl bg-[var(--primary)] px-6 text-sm font-bold text-white shadow-lg transition-transform hover:scale-105">
                <Camera size={18} />
                Take Photo

                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*"
                  capture="environment"
                  className="sr-only"
                  onChange={handleCapture}
                />
              </label>

              <label className="inline-flex h-12 cursor-pointer items-center justify-center gap-2 rounded-xl border border-[var(--border)] bg-[var(--surface)] px-6 text-sm font-bold text-[var(--text-heading)] transition-colors hover:border-[var(--primary)] hover:text-[var(--primary)]">
                <Upload size={18} />
                Choose File

                <input
                  type="file"
                  accept="image/*"
                  className="sr-only"
                  onChange={handleCapture}
                />
              </label>
            </div>

            <p className="mt-4 text-xs text-[var(--text-muted)]">
              Max 10MB • JPEG, PNG, WebP
            </p>
          </div>
        )}

        {/* Image Preview */}
        {preview && !result && !error && (
          <div className="mb-6 overflow-hidden rounded-2xl border border-[var(--border)] bg-[var(--surface)]">
            <img
              src={preview}
              alt="Preview"
              className="h-64 w-full object-cover sm:h-96"
            />

            <div className="p-6">
              <div className="mb-4 flex items-center justify-between">
                <div>
                  <p className="text-sm font-bold text-[var(--text-heading)]">
                    {image?.name}
                  </p>

                  <p className="text-xs text-[var(--text-muted)]">
                    {((image?.size || 0) / 1024 / 1024).toFixed(2)} MB
                  </p>
                </div>

                {!uploading && (
                  <button
                    onClick={() => {
                      setImage(null);
                      setSteps([]);
                      setError(null);
                      setErrorType("server");
                    }}
                    className="rounded-lg bg-[var(--bg)] px-4 py-2 text-xs font-bold text-[var(--text-muted)] transition-colors hover:text-[var(--text-heading)]"
                  >
                    Change
                  </button>
                )}
              </div>

              {/* Live Progress */}
              {uploading && steps.length > 0 && (
                <div className="mb-4 space-y-2">
                  <div className="flex items-center justify-between text-sm">
                    <span className="font-medium text-[var(--text-heading)]">
                      {result
                        ? `Done in ${formatTime(elapsedTime)}s`
                        : `Processing... ${formatTime(elapsedTime)}s`}
                    </span>
                  </div>

                  <div
                    className="space-y-2"
                    aria-live="polite"
                    aria-atomic="false"
                  >
                    <AnimatePresence mode="popLayout">
                      {steps.map((step, index) => (
                        <motion.div
                          key={step.key}
                          initial={{ opacity: 0, y: -10 }}
                          animate={{ opacity: 1, y: 0 }}
                          transition={{
                            duration: 0.3,
                            delay: 0.05 * index,
                          }}
                          className="flex items-start gap-3 rounded-lg bg-[var(--bg)] p-3"
                        >
                          <div className="mt-0.5 shrink-0">
                            {step.status === "running" && (
                              <Loader2
                                size={16}
                                className="animate-spin text-[var(--primary)]"
                              />
                            )}

                            {step.status === "done" && (
                              <CheckCircle2
                                size={16}
                                className="text-emerald-600"
                              />
                            )}

                            {step.status === "failed" && (
                              <XCircle
                                size={16}
                                className="text-red-600"
                              />
                            )}
                          </div>

                          <div className="min-w-0 flex-1">
                            <p
                              className={`text-sm font-medium ${
                                step.status === "running"
                                  ? "text-[var(--text-heading)] animate-pulse"
                                  : "text-[var(--text-heading)]"
                              }`}
                              style={{
                                animation:
                                  step.status === "running" &&
                                  window.matchMedia(
                                    "(prefers-reduced-motion: no-preference)"
                                  ).matches
                                    ? "shimmer 2s infinite"
                                    : "none",
                              }}
                            >
                              {step.message}
                            </p>

                            {step.detail && (
                              <p className="mt-0.5 text-xs text-[var(--text-muted)]">
                                {step.detail}
                              </p>
                            )}
                          </div>

                          {step.ms !== undefined && (
                            <span className="shrink-0 text-[10px] text-[var(--text-muted)]">
                              {step.ms}ms
                            </span>
                          )}
                        </motion.div>
                      ))}
                    </AnimatePresence>
                  </div>
                </div>
              )}

              {!uploading && steps.length === 0 && (
                <button
                  onClick={handleSubmit}
                  className="flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-[var(--primary)] text-sm font-bold text-white shadow-lg transition-transform hover:scale-[1.02]"
                >
                  <Sparkles size={18} />
                  Analyze &amp; Submit
                </button>
              )}

              {!uploading && steps.length > 0 && !error && !result && (
                <div className="mt-4 flex items-start gap-2 rounded-lg bg-[var(--bg)] p-3">
                  <Info
                    size={16}
                    className="mt-0.5 shrink-0 text-[var(--primary)]"
                  />

                  <p className="text-xs text-[var(--text-muted)]">
                    Our AI will automatically detect the issue type,
                    generate a description, and assign it to the right
                    authority.
                  </p>
                </div>
              )}
            </div>
          </div>
        )}

        {/* Success Result */}
        {result && (
          <motion.div
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            className="overflow-hidden rounded-2xl border border-emerald-500/20 bg-emerald-500/5"
          >
            <div className="border-b border-emerald-500/20 bg-emerald-500/10 px-6 py-4">
              <div className="flex items-center gap-3">
                <CheckCircle2 className="h-6 w-6 text-emerald-600" />

                <div>
                  <h3 className="font-bold text-emerald-900">
                    Report Created Successfully!
                  </h3>

                  <p className="text-xs text-emerald-700">
                    Redirecting to your report...
                  </p>
                </div>
              </div>
            </div>

            <div className="space-y-4 p-6">
              <div>
                <p className="text-xs font-semibold uppercase text-[var(--text-muted)]">
                  Title
                </p>

                <p className="mt-1 text-sm font-bold text-[var(--text-heading)]">
                  {result.report.title}
                </p>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <p className="text-xs font-semibold uppercase text-[var(--text-muted)]">
                    Category
                  </p>

                  <p className="mt-1 text-sm font-medium text-[var(--text-heading)]">
                    {result.report.category}
                  </p>
                </div>

                <div>
                  <p className="text-xs font-semibold uppercase text-[var(--text-muted)]">
                    Severity
                  </p>

                  <p className="mt-1 text-sm font-medium text-[var(--text-heading)]">
                    {result.report.severity}
                  </p>
                </div>
              </div>

              {result.report.mlaName && (
                <div>
                  <p className="text-xs font-semibold uppercase text-[var(--text-muted)]">
                    Assigned To
                  </p>

                  <p className="mt-1 text-sm font-medium text-[var(--text-heading)]">
                    {result.report.mlaName} • {result.report.areaName}
                  </p>
                </div>
              )}

              {result.report.tags && result.report.tags.length > 0 && (
                <div>
                  <p className="mb-2 text-xs font-semibold uppercase text-[var(--text-muted)]">
                    Tags
                  </p>

                  <div className="flex flex-wrap gap-2">
                    {result.report.tags.map((tag: string) => (
                      <span
                        key={tag}
                        className="rounded-full bg-[var(--primary-light)] px-3 py-1 text-xs font-medium text-[var(--primary)]"
                      >
                        {tag}
                      </span>
                    ))}
                  </div>
                </div>
              )}

              <div className="border-t border-[var(--border)] pt-4">
                <p className="mb-2 text-xs font-semibold uppercase text-[var(--text-muted)]">
                  AI Confidence
                </p>

                <div className="flex items-center gap-3">
                  <div className="h-2 flex-1 overflow-hidden rounded-full bg-[var(--bg)]">
                    <motion.div
                      initial={{ width: 0 }}
                      animate={{
                        width: `${result.report.aiConfidence * 100}%`,
                      }}
                      transition={{ duration: 0.5, delay: 0.2 }}
                      className="h-full bg-emerald-500"
                    />
                  </div>

                  <span className="text-sm font-bold text-emerald-600">
                    {(result.report.aiConfidence * 100).toFixed(0)}%
                  </span>
                </div>
              </div>

              {/* Pipeline Details */}
              {steps.length > 0 && (
                <div className="border-t border-[var(--border)] pt-4">
                  <button
                    onClick={() => setShowDetails(!showDetails)}
                    className="flex w-full items-center justify-between text-xs font-semibold uppercase text-[var(--text-muted)] hover:text-[var(--text-heading)]"
                  >
                    Pipeline Details

                    {showDetails ? (
                      <ChevronUp size={14} />
                    ) : (
                      <ChevronDown size={14} />
                    )}
                  </button>

                  <AnimatePresence>
                    {showDetails && (
                      <motion.div
                        initial={{ height: 0, opacity: 0 }}
                        animate={{ height: "auto", opacity: 1 }}
                        exit={{ height: 0, opacity: 0 }}
                        className="mt-3 space-y-2 overflow-hidden"
                      >
                        {steps.map((step) => (
                          <div
                            key={step.key}
                            className="flex items-center justify-between text-xs"
                          >
                            <span className="text-[var(--text-muted)]">
                              {step.message}
                            </span>

                            {step.ms !== undefined && (
                              <span className="font-mono text-[var(--text-muted)]">
                                {step.ms}ms
                              </span>
                            )}
                          </div>
                        ))}

                        <div className="flex items-center justify-between border-t border-[var(--border)] pt-2 text-xs font-bold">
                          <span className="text-[var(--text-heading)]">
                            Total
                          </span>

                          <span className="font-mono text-[var(--text-heading)]">
                            {formatTime(elapsedTime)}s
                          </span>
                        </div>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>
              )}
            </div>
          </motion.div>
        )}

        {/* Error Result */}
        {error && (
          <motion.div
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            className="overflow-hidden rounded-2xl border border-red-500/20 bg-red-500/5"
          >
            <div className="border-b border-red-500/20 bg-red-500/10 px-6 py-4">
              <div className="flex items-center gap-3">
                <XCircle className="h-6 w-6 text-red-600" />

                <div>
                  <h3 className="font-bold text-red-900">
                    {errorType === "rejection"
                      ? "Image rejected"
                      : "Something went wrong, please try again"}
                  </h3>

                  <p className="text-xs text-red-700">
                    {errorType === "rejection"
                      ? "Please upload a valid civic issue photo from within GHMC."
                      : "Our service could not process your request. Please try again."}
                  </p>
                </div>
              </div>
            </div>

            <div className="p-6">
              <p className="text-sm text-[var(--text-heading)]">
                {error}
              </p>

              <button
                onClick={() => {
                  setImage(null);
                  setError(null);
                  setErrorType("server");
                  setSteps([]);
                  setResult(null);
                }}
                className="mt-4 flex h-10 w-full items-center justify-center gap-2 rounded-xl border border-[var(--border)] bg-[var(--surface)] text-sm font-bold text-[var(--text-heading)] transition-colors hover:border-[var(--primary)] hover:text-[var(--primary)]"
              >
                Try Another Photo
              </button>
            </div>
          </motion.div>
        )}

        {/* Info Cards */}
        {!image && (
          <div className="mt-8 grid gap-4 sm:grid-cols-2">
            <div className="rounded-xl border border-[var(--border)] bg-[var(--surface)] p-4">
              <div className="mb-2 flex h-8 w-8 items-center justify-center rounded-lg bg-[var(--primary-light)] text-[var(--primary)]">
                <Sparkles size={16} />
              </div>

              <h4 className="mb-1 text-sm font-bold text-[var(--text-heading)]">
                AI-Powered
              </h4>

              <p className="text-xs text-[var(--text-muted)]">
                Advanced AI automatically detects issue type, severity, and
                generates descriptions
              </p>
            </div>

            <div className="rounded-xl border border-[var(--border)] bg-[var(--surface)] p-4">
              <div className="mb-2 flex h-8 w-8 items-center justify-center rounded-lg bg-[var(--primary-light)] text-[var(--primary)]">
                <MapPin size={16} />
              </div>

              <h4 className="mb-1 text-sm font-bold text-[var(--text-heading)]">
                Auto-Location
              </h4>

              <p className="text-xs text-[var(--text-muted)]">
                GPS coordinates are automatically extracted and matched to
                the correct ward and MLA
              </p>
            </div>
          </div>
        )}
      </div>

      <style jsx>{`
        @keyframes shimmer {
          0%,
          100% {
            opacity: 1;
          }
          50% {
            opacity: 0.7;
          }
        }

        @media (prefers-reduced-motion: reduce) {
          * {
            animation-duration: 0.01ms !important;
            animation-iteration-count: 1 !important;
            transition-duration: 0.01ms !important;
          }
        }
      `}</style>
    </div>
  );
}
