
"use client";

import { useMemo } from "react";
import { MapContainer, Marker, Popup, TileLayer } from "react-leaflet";
import L from "leaflet";

type MapReport = {
  id: string;
  title: string;
  status: string;
  latitude: number;
  longitude: number;
};

function getPinColor(status: string): string {
  switch (status) {
    case "REPORTED":
    case "ASSIGNED":
      return "#ef4444";

    case "IN_PROGRESS":
    case "REOPENED":
      return "#f59e0b";

    case "RESOLVED_PENDING_VERIFICATION":
      return "#a855f7";

    case "CONFIRMED_FIXED":
      return "#22c55e";

    case "REJECTED":
      return "#94a3b8";

    default:
      return "#64748b";
  }
}

function createIcon(status: string) {
  const color = getPinColor(status);

  return L.divIcon({
    className: "mla-ward-custom-pin",
    html: `
      <div style="
        width: 13px;
        height: 13px;
        background: ${color};
        border: 2px solid var(--map-marker-border, white);
        border-radius: 50%;
        box-shadow: 0 2px 5px rgba(0,0,0,0.4);
      "></div>
    `,
    iconSize: [13, 13],
    iconAnchor: [6.5, 6.5],
    popupAnchor: [0, -8],
  });
}

export default function MlaWardMap({
  reports,
}: {
  reports: MapReport[];
}) {
  const validReports = useMemo(
    () =>
      (reports || []).filter(
        (report) =>
          Number.isFinite(report.latitude) &&
          Number.isFinite(report.longitude)
      ),
    [reports]
  );

  const center: [number, number] =
    validReports.length > 0
      ? [
          validReports.reduce((sum, report) => sum + report.latitude, 0) /
            validReports.length,
          validReports.reduce((sum, report) => sum + report.longitude, 0) /
            validReports.length,
        ]
      : [17.385, 78.4867];

  return (
    <div className="mla-ward-map" style={{ height: "320px", width: "100%" }}>
      <MapContainer
        center={center}
        zoom={13}
        style={{ height: "100%", width: "100%" }}
        scrollWheelZoom
      >
        <TileLayer
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
        />

        {validReports.map((report) => (
          <Marker
            key={report.id}
            position={[report.latitude, report.longitude]}
            icon={createIcon(report.status)}
          >
            <Popup>
              <div className="min-w-[180px] p-1">
                <p
                  className="mb-1 text-sm font-bold"
                  style={{ color: "var(--text-heading)" }}
                >
                  {report.title}
                </p>

                <p
                  className="text-xs"
                  style={{ color: "var(--text-body)" }}
                >
                  {report.status.replace(/_/g, " ")}
                </p>

                <a
                  href={`/reports/${report.id}`}
                  className="mt-2 inline-block text-xs font-semibold transition-colors"
                  style={{ color: "var(--primary)" }}
                >
                  View issue →
                </a>
              </div>
            </Popup>
          </Marker>
        ))}
      </MapContainer>

      <style jsx global>{`
        .mla-ward-map {
          --map-marker-border: #ffffff;
          overflow: hidden;
          border-radius: 10px;
          background: var(--bg);
        }

        .dark .mla-ward-map {
          --map-marker-border: #111c17;
        }

        .mla-ward-map .leaflet-popup-content-wrapper,
        .mla-ward-map .leaflet-popup-tip {
          background: var(--surface);
          color: var(--text-primary);
          border: 1px solid var(--border);
        }

        .mla-ward-map .leaflet-popup-content {
          margin: 10px;
          color: var(--text-primary);
        }

        .mla-ward-map .leaflet-popup-close-button {
          color: var(--text-body) !important;
        }

        .mla-ward-map .leaflet-popup-close-button:hover {
          color: var(--primary) !important;
        }

        .mla-ward-map .leaflet-control-zoom a {
          background: var(--surface);
          color: var(--text-primary);
          border-color: var(--border);
        }

        .mla-ward-map .leaflet-control-zoom a:hover {
          background: var(--surface-hover);
          color: var(--primary);
        }

        .mla-ward-map .leaflet-bar {
          border: 1px solid var(--border);
          border-radius: 8px;
          overflow: hidden;
        }

        .mla-ward-map .leaflet-control-attribution {
          background: var(--surface);
          color: var(--text-body);
        }

        .mla-ward-map .leaflet-control-attribution a {
          color: var(--primary);
        }

        .dark .mla-ward-map .leaflet-tile {
          filter: brightness(0.72) invert(1) contrast(0.85)
            hue-rotate(180deg) saturate(0.7);
        }

        .dark .mla-ward-map .leaflet-container {
          background: #101a15;
        }
      `}</style>
    </div>
  );
}
