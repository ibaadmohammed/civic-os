
"use client";

import { useEffect, useRef, useMemo, useState } from "react";
import {
  MapContainer,
  TileLayer,
  useMap,
  GeoJSON,
  Marker,
  Popup,
} from "react-leaflet";
import L from "leaflet";
import { Maximize2, X } from "lucide-react";

export type MapReport = {
  id: string;
  title: string;
  areaName: string;
  category: string;
  status: string;
  latitude: number;
  longitude: number;
};

export type WardCountMap = Record<
  string,
  { unresolvedCount: number; totalCount: number }
>;

function getCategoryColor(category: string) {
  const cat = category.toUpperCase();

  if (cat.includes("ROAD") || cat.includes("POTHOLE")) return "#ef4444";
  if (cat.includes("GARBAGE") || cat.includes("DUMPING")) return "#ea580c";
  if (cat.includes("WATER") || cat.includes("FLOOD")) return "#3b82f6";
  if (cat.includes("LIGHT") || cat.includes("TRAFFIC")) return "#eab308";
  if (cat.includes("DOG") || cat.includes("ANIMAL")) return "#8b5cf6";

  return "#10b981";
}

function getCategoryLabel(category: string) {
  const cat = category.toUpperCase();

  if (cat.includes("ROAD") || cat.includes("POTHOLE")) return "Roads";
  if (cat.includes("GARBAGE") || cat.includes("DUMPING")) return "Garbage";
  if (cat.includes("WATER") || cat.includes("FLOOD")) return "Water";
  if (cat.includes("LIGHT") || cat.includes("TRAFFIC")) return "Infra";
  if (cat.includes("DRAIN")) return "Drainage";
  if (cat.includes("ANIMAL")) return "Stray Animals";

  return "Issue";
}

const createPinIcon = (category: string) => {
  const bg = getCategoryColor(category);
  const size = 16;

  return L.divIcon({
    className: "custom-report-icon",
    html: `
      <div style="
        width:${size}px;
        height:${size}px;
        background:${bg};
        border:2px solid var(--map-marker-border, white);
        border-radius:50%;
        box-shadow: 0 2px 5px rgba(0,0,0,0.4);
        position: relative;
      "></div>
    `,
    iconSize: [size, size],
    iconAnchor: [size / 2, size / 2],
    popupAnchor: [0, -size / 2 - 8],
  });
};

function MapInvalidate({ isFullScreen }: { isFullScreen: boolean }) {
  const map = useMap();

  useEffect(() => {
    const first = setTimeout(() => map.invalidateSize(), 150);
    const second = setTimeout(() => map.invalidateSize(), 350);

    return () => {
      clearTimeout(first);
      clearTimeout(second);
    };
  }, [isFullScreen, map]);

  return null;
}

export default function DashboardMapClient({
  reports,
  wardCounts,
}: {
  reports: MapReport[];
  wardCounts: WardCountMap;
}) {
  const containerRef = useRef<HTMLDivElement | null>(null);

  const [isFullScreen, setIsFullScreen] = useState(false);
  const [geoData, setGeoData] = useState<any>(null);
  const [view, setView] = useState<"pins" | "zones">("zones");

  useEffect(() => {
    const handleFullscreenChange = () => {
      setIsFullScreen(!!document.fullscreenElement);
    };

    document.addEventListener("fullscreenchange", handleFullscreenChange);

    return () =>
      document.removeEventListener("fullscreenchange", handleFullscreenChange);
  }, []);

  const toggleFullScreen = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();

    if (!document.fullscreenElement && containerRef.current) {
      containerRef.current.requestFullscreen().catch(console.error);
    } else if (document.fullscreenElement) {
      document.exitFullscreen().catch(console.error);
    }
  };

  useEffect(() => {
    fetch("/data/ghmc-wards.geojson")
      .then((res) => {
        if (!res.ok) throw new Error("GeoJSON fetch failed");
        return res.json();
      })
      .then(setGeoData)
      .catch((err) => console.error("Failed to load geojson:", err));
  }, []);

  const getStatsForWard = (wardNameFromGeo: string) => {
    if (!wardNameFromGeo) return null;

    if (wardCounts[wardNameFromGeo]) {
      return wardCounts[wardNameFromGeo];
    }

    const cleanGeoName = wardNameFromGeo
      .toLowerCase()
      .replace(/ward\s+\d+\s+/i, "")
      .trim();

    const key = Object.keys(wardCounts).find((k) => {
      const cleanKey = k
        .toLowerCase()
        .replace(/ward\s+\d+\s+/i, "")
        .trim();

      return (
        cleanKey === cleanGeoName ||
        cleanKey.includes(cleanGeoName) ||
        cleanGeoName.includes(cleanKey)
      );
    });

    return key ? wardCounts[key] : null;
  };

  const onEachWard = (feature: any, layer: any) => {
    const wardName =
      feature.properties?.name || feature.properties?.ward_name;

    const stats = getStatsForWard(wardName);

    if (stats) {
      const popupContent = `
        <div style="
          padding: 10px;
          min-width: 150px;
          font-family: sans-serif;
          background: var(--surface);
          color: var(--text-primary);
        ">
          <div style="
            font-weight: 700;
            font-size: 14px;
            margin-bottom: 8px;
            color: var(--text-heading);
          ">${wardName}</div>

          <div style="
            font-size: 12px;
            margin-bottom: 4px;
            color: var(--text-body);
          ">
            Unresolved Issues:
            <b style="color: var(--primary)">${stats.unresolvedCount}</b>
          </div>

          <div style="
            font-size: 12px;
            color: var(--text-body);
          ">
            Total Reports: <b>${stats.totalCount}</b>
          </div>
        </div>
      `;

      layer.bindPopup(popupContent, {
        className: "civic-ward-popup",
      });
    }
  };

  const maxUnresolved = useMemo(() => {
    return Object.values(wardCounts).reduce(
      (max, ward) => Math.max(max, ward.unresolvedCount),
      0
    );
  }, [wardCounts]);

  const wardStyle = (feature: any) => {
    const wardName =
      feature.properties?.name || feature.properties?.ward_name;

    const stats = getStatsForWard(wardName);
    const count = stats?.unresolvedCount || 0;
    const ratio = maxUnresolved > 0 ? count / maxUnresolved : 0;

    let color = "#94a3b8";
    let stroke = "#64748b";
    let fillOpacity = 0.3;

    if (count > 0 && ratio >= 0.6) {
      color = "#dc2626";
      stroke = "#b91c1c";
      fillOpacity = 0.75;
    } else if (count > 0 && ratio >= 0.3) {
      color = "#f97316";
      stroke = "#ea580c";
      fillOpacity = 0.75;
    } else if (count > 0) {
      color = "#22c55e";
      stroke = "#16a34a";
      fillOpacity = 0.75;
    }

    return {
      fillColor: color,
      weight: 2,
      opacity: 1,
      color: stroke,
      fillOpacity,
    };
  };

  const validReports = (reports || []).filter(
    (report) =>
      Number.isFinite(report.latitude) &&
      Number.isFinite(report.longitude)
  );

  return (
    <div
      ref={containerRef}
      className={`dashboard-report-map relative w-full overflow-hidden transition-all duration-300 ${
        isFullScreen ? "h-screen" : "h-full min-h-[500px]"
      }`}
      style={{
        background: "var(--bg)",
        color: "var(--text-primary)",
      }}
    >
      {/* Map view selector */}
      <div className="absolute top-3 left-1/2 z-[400] flex max-w-[calc(100%-1.5rem)] -translate-x-1/2 flex-col gap-3 lg:top-6">
        <div
          className="flex gap-1 rounded-md border p-1 shadow-lg backdrop-blur-xl"
          style={{
            background: "var(--surface)",
            borderColor: "var(--border)",
          }}
        >
          {[
            { id: "pins", label: "Pins", short: "P" },
            { id: "zones", label: "Zones", short: "Z" },
          ].map((opt) => (
            <button
              key={opt.id}
              onClick={() => setView(opt.id as "pins" | "zones")}
              className="rounded-md px-2.5 py-1.5 text-[10px] font-bold transition-all lg:px-4"
              style={
                view === opt.id
                  ? {
                      background: "var(--primary)",
                      color: "var(--text-on-primary)",
                    }
                  : {
                      color: "var(--text-body)",
                      background: "transparent",
                    }
              }
            >
              <span className="lg:hidden">{opt.short}</span>
              <span className="hidden lg:inline">{opt.label}</span>
            </button>
          ))}
        </div>
      </div>

      {/* Fullscreen control */}
      <div className="absolute right-3 top-3 z-[400] lg:right-6 lg:top-6">
        <button
          onClick={toggleFullScreen}
          className="flex items-center justify-center gap-2 rounded-md border p-2.5 text-[10px] font-bold uppercase tracking-widest shadow-lg transition-all active:scale-95 lg:px-4 lg:py-2"
          style={{
            background: "var(--surface)",
            color: "var(--text-primary)",
            borderColor: "var(--border)",
          }}
          title={isFullScreen ? "Exit full screen" : "Full screen"}
        >
          {isFullScreen ? (
            <>
              <X size={14} />
              <span className="hidden lg:inline">EXIT</span>
            </>
          ) : (
            <>
              <Maximize2 size={14} />
              <span className="hidden lg:inline">Full Screen</span>
            </>
          )}
        </button>
      </div>

      {/* Issue type legend */}
      {view === "pins" && (
        <div
          className="absolute bottom-3 left-3 z-[1000] flex max-w-[calc(100%-1.5rem)] flex-col gap-1 rounded-md border p-2.5 shadow-lg backdrop-blur-xl lg:bottom-6 lg:left-[80px] lg:p-3"
          style={{
            background: "var(--surface)",
            borderColor: "var(--border)",
          }}
        >
          <h4
            className="mb-1 text-[9px] font-bold uppercase tracking-widest"
            style={{ color: "var(--text-secondary)" }}
          >
            Issue Types
          </h4>

          {["ROAD", "GARBAGE", "WATER", "LIGHT", "ANIMAL", "OTHER"].map(
            (cat) => (
              <div key={cat} className="flex items-center gap-2">
                <div
                  className="h-2.5 w-2.5 rounded-full border border-white/50"
                  style={{ backgroundColor: getCategoryColor(cat) }}
                />
                <span
                  className="text-[10px] font-semibold"
                  style={{ color: "var(--text-primary)" }}
                >
                  {getCategoryLabel(cat)}
                </span>
              </div>
            )
          )}
        </div>
      )}

      <MapContainer
        center={[17.385, 78.4867]}
        zoom={11}
        style={{ height: "100%", width: "100%" }}
        scrollWheelZoom
        zoomControl
      >
        <MapInvalidate isFullScreen={isFullScreen} />

        <TileLayer
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
        />

        {view === "pins" &&
          validReports.map((report) => (
            <Marker
              key={report.id}
              position={[report.latitude, report.longitude]}
              icon={createPinIcon(report.category)}
            >
              <Popup>
                <div className="p-1">
                  <div
                    className="text-sm font-bold"
                    style={{ color: "var(--text-heading)" }}
                  >
                    {report.title}
                  </div>

                  <div
                    className="text-xs"
                    style={{ color: "var(--text-body)" }}
                  >
                    {report.areaName}
                  </div>

                  <div
                    className="mt-1 text-xs font-semibold"
                    style={{ color: "var(--primary)" }}
                  >
                    {report.status.replace(/_/g, " ")}
                  </div>
                </div>
              </Popup>
            </Marker>
          ))}

        {view === "zones" && geoData && (
          <GeoJSON
            data={geoData}
            style={wardStyle}
            onEachFeature={onEachWard}
          />
        )}
      </MapContainer>

      <style jsx global>{`
        .dashboard-report-map {
          --map-marker-border: #ffffff;
        }

        .dark .dashboard-report-map {
          --map-marker-border: #111c17;
        }

        .dashboard-report-map .leaflet-popup-content-wrapper,
        .dashboard-report-map .leaflet-popup-tip {
          background: var(--surface);
          color: var(--text-primary);
          border: 1px solid var(--border);
        }

        .dashboard-report-map .leaflet-popup-content {
          margin: 0;
          color: var(--text-primary);
        }

        .dashboard-report-map .leaflet-popup-close-button {
          color: var(--text-body) !important;
        }

        .dashboard-report-map .leaflet-popup-close-button:hover {
          color: var(--primary) !important;
        }

        .dashboard-report-map .leaflet-control-zoom a {
          background: var(--surface);
          color: var(--text-primary);
          border-color: var(--border);
        }

        .dashboard-report-map .leaflet-control-zoom a:hover {
          background: var(--surface-hover);
          color: var(--primary);
        }

        .dashboard-report-map .leaflet-bar {
          border: 1px solid var(--border);
          border-radius: 8px;
          overflow: hidden;
        }

        .dashboard-report-map .leaflet-control-attribution {
          background: var(--surface);
          color: var(--text-body);
        }

        .dashboard-report-map .leaflet-control-attribution a {
          color: var(--primary);
        }

        .dark .dashboard-report-map .leaflet-tile {
          filter: brightness(0.72) invert(1) contrast(0.85)
            hue-rotate(180deg) saturate(0.7);
        }

        .dark .dashboard-report-map .leaflet-container {
          background: #101a15;
        }

        .dashboard-report-map .leaflet-container {
          font-family: inherit;
        }
      `}</style>
    </div>
  );
}
