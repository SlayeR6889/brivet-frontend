"use client";

import { useEffect, useRef } from "react";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import type { DemoLocationPoint } from "@/lib/demo-api";

function sourceLabel(source: DemoLocationPoint["source"]): string {
  if (source === "capacitor-android") return "Android APK";
  if (source === "browser-pwa") return "Browser PWA";
  return "GPS Device";
}

function formatClock(iso: string): string {
  try {
    return new Date(iso).toLocaleTimeString([], {
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
    });
  } catch {
    return iso;
  }
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function createPinIcon(kind: "start" | "waypoint" | "latest", label: string): L.DivIcon {
  if (kind === "latest") {
    return L.divIcon({
      className: "brivet-map-icon",
      html: `
        <div class="brivet-live-pin-wrap">
          <span class="brivet-live-pin-pulse"></span>
          <span class="brivet-live-pin-core">${escapeHtml(label)}</span>
        </div>
      `,
      iconSize: [34, 34],
      iconAnchor: [17, 17],
      popupAnchor: [0, -16],
    });
  }

  if (kind === "start") {
    return L.divIcon({
      className: "brivet-map-icon",
      html: `<div class="brivet-start-pin">${escapeHtml(label)}</div>`,
      iconSize: [26, 26],
      iconAnchor: [13, 13],
      popupAnchor: [0, -13],
    });
  }

  return L.divIcon({
    className: "brivet-map-icon",
    html: `<div class="brivet-waypoint-pin">${escapeHtml(label)}</div>`,
    iconSize: [20, 20],
    iconAnchor: [10, 10],
    popupAnchor: [0, -10],
  });
}

interface LiveRouteMapProps {
  points: DemoLocationPoint[];
  employeeName?: string;
}

export default function LiveRouteMap({ points, employeeName = "Employee" }: LiveRouteMapProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const layerGroupRef = useRef<L.LayerGroup | null>(null);
  const lastFittedCountRef = useRef<number>(0);

  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    const first = points[points.length - 1];
    const map = L.map(containerRef.current, {
      center: first ? [first.lat, first.lng] : [20.5937, 78.9629],
      zoom: first ? 16 : 5,
      zoomControl: true,
      scrollWheelZoom: true,
    });

    L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
      attribution: "&copy; OpenStreetMap contributors",
      maxZoom: 19,
    }).addTo(map);

    const group = L.layerGroup().addTo(map);
    mapRef.current = map;
    layerGroupRef.current = group;

    return () => {
      map.remove();
      mapRef.current = null;
      layerGroupRef.current = null;
      lastFittedCountRef.current = 0;
    };
    // Initialize map once; point updates are handled by the effect below.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    const group = layerGroupRef.current;
    if (!map || !group) return;

    group.clearLayers();

    if (points.length === 0) return;

    const latLngs: L.LatLngExpression[] = points.map((p) => [p.lat, p.lng]);

    if (latLngs.length > 1) {
      L.polyline(latLngs, {
        color: "#0f172a",
        weight: 4,
        opacity: 0.85,
        lineJoin: "round",
        lineCap: "round",
      }).addTo(group);
    }

    points.forEach((point, idx) => {
      const isStart = idx === 0;
      const isLatest = idx === points.length - 1;
      const kind = isLatest ? "latest" : isStart ? "start" : "waypoint";
      const label = isLatest && points.length > 1 ? String(idx + 1) : String(idx + 1);

      const accuracyText =
        point.accuracyMeters !== null ? ` · ±${Math.round(point.accuracyMeters)} m` : "";
      const roleTitle =
        isLatest && points.length > 1
          ? `${employeeName} (Live Latest)`
          : isStart
            ? `${employeeName} (Start)`
            : `Waypoint #${idx + 1}`;

      L.marker([point.lat, point.lng], {
        icon: createPinIcon(kind, label),
        zIndexOffset: isLatest ? 1000 : isStart ? 500 : 100,
      })
        .bindPopup(
          `<div style="font-size:12px;line-height:1.45;min-width:170px">
            <div style="font-weight:600;color:#09090b">${escapeHtml(roleTitle)}</div>
            <div style="color:#52525b;margin-top:2px">${escapeHtml(sourceLabel(point.source))} · ${escapeHtml(point.mode)}</div>
            <div style="font-family:monospace;font-size:11px;margin-top:4px;color:#18181b">${point.lat.toFixed(6)}, ${point.lng.toFixed(6)}</div>
            <div style="color:#71717a;font-size:11px;margin-top:2px">${escapeHtml(formatClock(point.capturedAt))}${escapeHtml(accuracyText)}</div>
          </div>`,
        )
        .addTo(group);
    });

    if (lastFittedCountRef.current !== points.length) {
      lastFittedCountRef.current = points.length;
      if (latLngs.length === 1) {
        map.setView(latLngs[0]!, 16, { animate: true });
      } else {
        const bounds = L.latLngBounds(latLngs);
        map.fitBounds(bounds, { padding: [44, 44], maxZoom: 17 });
      }
    }
  }, [points, employeeName]);

  return (
    <div
      ref={containerRef}
      className="h-[380px] w-full overflow-hidden rounded-lg border bg-zinc-100"
      aria-label="Live employee GPS street map"
    />
  );
}
