
"use client";

import { useState, useMemo, useRef, useEffect } from "react";
import {
  MapContainer,
  TileLayer,
  Marker,
  Popup,
  useMap,
} from "react-leaflet";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import Link from "next/link";
import { Maximize2, X } from "lucide-react";

export type GlobalMapReport = {
  id: string;
  title: string;
  areaName: string;
  category: string;
  latitude: number;
  longitude: number;
};

function categoryColor(category: string) {
  const cat = category.toUpperCase();

  if (cat.includes("ROAD") || cat.includes("POTHOLE")) return "#ef4444";
  if (cat.includes("GARBAGE") || cat.includes("DUMPING")) return "#ea580c";
  if (cat.includes("WATER") || cat.includes("FLOOD")) return "#3b82f6";
  if (cat.includes("LIGHT") || cat.includes("TRAFFIC")) return "#eab308";
  if (cat.includes("ANIMAL") || cat.includes("DOG")) return "#8b5cf6";

  return "#10b981";
}

function getCategoryLabel(category: string) {
  const cat = category.toUpperCase();

  if (cat.includes("ROAD") || cat.includes("POTHOLE")) return "Roads";
  if (cat.includes("GARBAGE") || cat.includes("DUMPING")) return "Garbage";
  if (cat.includes("WATER") || cat.includes("FLOOD")) return "Water";
  if (cat.includes("LIGHT") || cat.includes("TRAFFIC")) return "Traffic/Light";
  if (cat.includes("DRAIN")) return "Drainage";
  if (cat.includes("ANIMAL")) return "Stray Animals";
  if (cat.includes("ENCROACH")) return "Encroachment";

  return "City Issue";
}

function createCategoryIcon(category: string, isSelected: boolean) {
  const bg = isSelected ? "#16a34a" : categoryColor(category);
  const scale = isSelected ? 1.4 : 1;
  const size = 16;

  return L.divIcon({
    className: "custom-report-icon",
    html: `
      <div style="
        width:${size}px;
        height:${size}px;
        background:${bg};
        border:2px solid white;
        border-radius:50%;
        box-shadow: 0 2px 5px rgba(0,0,0,0.35);
        transform: scale(${scale});
        transform-origin: center;
        cursor: pointer;
        position: relative;
        z-index: ${isSelected ? 50 : 10};
      "></div>
    `,
    iconSize: [size, size],
    iconAnchor: [size / 2, size / 2],
    popupAnchor: [0, -size / 2 - 10],
  });
}

function MapInvalidate({
  isFullScreen,
}: {
  isFullScreen: boolean;
}) {
  const map = useMap();

  useEffect(() => {
    const first = window.setTimeout(() => map.invalidateSize(), 150);
    const second = window.setTimeout(() => map.invalidateSize(), 350);

    return () => {
      window.clearTimeout(first);
      window.clearTimeout(second);
    };
  }, [isFullScreen, map]);

  return null;
}

export default function ReportsGlobalMap({
  reports,
}: {
  reports: GlobalMapReport[];
}) {
  const containerRef = useRef<HTMLDivElement | null>(null);

  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [isFullScreen, setIsFullScreen] = useState(false);

  useEffect(() => {
    const handleFullscreenChange = () => {
      setIsFullScreen(!!document.fullscreenElement);
    };

    document.addEventListener("fullscreenchange", handleFullscreenChange);

    return () => {
      document.removeEventListener(
        "fullscreenchange",
        handleFullscreenChange
      );
    };
  }, []);

  const toggleFullScreen = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();

    if (!document.fullscreenElement && containerRef.current) {
      containerRef.current
        .requestFullscreen()
        .catch((err) => console.error("Fullscreen error:", err));
    } else if (document.fullscreenElement) {
      document
        .exitFullscreen()
        .catch((err) => console.error("Exit fullscreen error:", err));
    }
  };

  const selected = useMemo(
    () => reports.find((report) => report.id === selectedId) ?? null,
    [reports, selectedId]
  );

  const center = useMemo<[number, number]>(() => {
    if (selected) {
      return [selected.latitude, selected.longitude];
    }

    if (reports.length) {
      return [reports[0].latitude, reports[0].longitude];
    }

    return [17.385, 78.4867];
  }, [reports, selected]);

  if (!reports.length) {
    return (
      <div className="flex min-h-[400px] h-full w-full items-center justify-center bg-[var(--surface-tint)]">
        <p className="font-bold text-[var(--text-body)]">
          No reports with location data yet.
        </p>
      </div>
    );
  }

  return (
    <div
      ref={containerRef}
      className={`relative w-full overflow-hidden bg-[var(--surface)] transition-colors duration-300 ${
        isFullScreen ? "h-screen" : "h-full min-h-[400px]"
      }`}
    >
      {/* Fullscreen button */}
      <div className="absolute right-3 top-3 z-[400] lg:right-6 lg:top-6">
        <button
          type="button"
          onClick={toggleFullScreen}
          aria-label={isFullScreen ? "Exit fullscreen" : "Enter fullscreen"}
          className="flex items-center gap-2 rounded-lg border border-[var(--border)] bg-[var(--surface)]/95 px-4 py-2 text-[10px] font-bold uppercase tracking-widest text-[var(--text-primary)] shadow-[var(--shadow-md)] backdrop-blur-xl transition-all hover:border-[var(--primary)] hover:bg-[var(--surface-tint)] hover:text-[var(--text-green)] active:scale-95"
        >
          {isFullScreen ? (
            <>
              <X size={14} />
              EXIT FULL SCREEN
            </>
          ) : (
            <>
              <Maximize2 size={14} />
              FULL SCREEN
            </>
          )}
        </button>
      </div>

      {/* Issue legend */}
      <div className="absolute bottom-3 left-3 z-[1000] flex max-w-[calc(100%-1.5rem)] flex-col gap-1 rounded-xl border border-[var(--border)] bg-[var(--surface)]/95 p-2.5 shadow-[var(--shadow-md)] backdrop-blur-xl pointer-events-auto lg:bottom-6 lg:left-[80px] lg:p-3">
        <h4 className="mb-1 text-[9px] font-bold uppercase tracking-widest text-[var(--text-muted)]">
          Issue Types
        </h4>

        {["ROAD", "GARBAGE", "WATER", "LIGHT", "ANIMAL", "OTHER"].map(
          (category) => (
            <div key={category} className="flex items-center gap-2">
              <div
                className="h-2.5 w-2.5 rounded-full border border-[var(--border)]"
                style={{ backgroundColor: categoryColor(category) }}
              />

              <span className="text-[10px] font-bold text-[var(--text-primary)]">
                {getCategoryLabel(category)}
              </span>
            </div>
          )
        )}
      </div>

      {/* Map */}
      <MapContainer
        center={center}
        zoom={11}
        style={{
          height: "100%",
          width: "100%",
          background: "var(--bg)",
        }}
        scrollWheelZoom
        zoomControl={false}
        attributionControl={false}
      >
        <MapInvalidate isFullScreen={isFullScreen} />

        <TileLayer
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
        />

        {reports.map((report) => (
          <Marker
            key={report.id}
            position={[report.latitude, report.longitude]}
            icon={createCategoryIcon(
              report.category,
              selectedId === report.id
            )}
            eventHandlers={{
              click: () => setSelectedId(report.id),
            }}
          >
            <Popup className="civicos-report-popup">
              <div className="min-w-[150px] p-2 text-[var(--text-primary)]">
                <h3 className="mb-1 text-sm font-bold text-[var(--text-heading)]">
                  {report.title}
                </h3>

                <p className="mb-2 text-xs text-[var(--text-body)]">
                  {report.areaName}
                </p>

                <Link
                  href={`/reports/${report.id}`}
                  className="text-xs font-bold text-[var(--text-green)] hover:underline"
                >
                  View Details →
                </Link>
              </div>
            </Popup>
          </Marker>
        ))}
      </MapContainer>
    </div>
  );
}
