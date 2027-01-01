"use client";

import { useEffect, useRef } from "react";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import type { DemoLocationPoint, TimelineSegment } from "@/lib/demo-api";
import { filterRoutePoints } from "@/lib/route-filter";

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

function createPinIcon(kind: "start" | "stop" | "latest", label: string): L.DivIcon {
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
    html: `<div class="brivet-waypoint-pin" style="background:#d97706;width:24px;height:24px;font-size:9px">${escapeHtml(label)}</div>`,
    iconSize: [24, 24],
    iconAnchor: [12, 12],
    popupAnchor: [0, -12],
  });
}

interface LiveRouteMapProps {
  points: DemoLocationPoint[];
  segments?: TimelineSegment[];
  selectedSegmentId?: string | null;
  employeeName?: string;
}

export default function LiveRouteMap({
  points,
  segments = [],
  selectedSegmentId = null,
  employeeName = "Employee",
}: LiveRouteMapProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const layerGroupRef = useRef<L.LayerGroup | null>(null);
  const lastFitKeyRef = useRef<string>("");

  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    const latest = points[points.length - 1];
    const map = L.map(containerRef.current, {
      center: latest ? [latest.lat, latest.lng] : [20.5937, 78.9629],
      zoom: latest ? 16 : 5,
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
      lastFitKeyRef.current = "";
    };
    // Initialize map once; updates are applied in the effect below.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    const group = layerGroupRef.current;
    if (!map || !group) return;

    group.clearLayers();
    if (points.length === 0) return;

    const selectedSegment = selectedSegmentId
      ? (segments.find((s) => s.id === selectedSegmentId) ?? null)
      : null;
    const selectedIdSet = new Set(selectedSegment?.pointIds ?? []);

    const routePoints = filterRoutePoints(points);
    const latLngs: L.LatLngExpression[] = routePoints.map((p) => [p.lat, p.lng]);

    // Base full-day polyline (slightly faded if a specific segment is selected)
    if (latLngs.length > 1) {
      L.polyline(latLngs, {
        color: "#0f172a",
        weight: selectedSegment ? 3 : 4,
        opacity: selectedSegment ? 0.25 : 0.85,
        lineJoin: "round",
        lineCap: "round",
      }).addTo(group);
    }

    // Highlight selected move leg on top in bright blue
    if (selectedSegment && selectedSegment.kind === "move") {
      const segPts = routePoints
        .filter((p) => selectedIdSet.has(p.id))
        .map((p) => [p.lat, p.lng] as L.LatLngExpression);
      if (segPts.length > 1) {
        L.polyline(segPts, {
          color: "#2563eb",
          weight: 5,
          opacity: 0.95,
          lineJoin: "round",
          lineCap: "round",
        }).addTo(group);
      }
    }

    // Render stop markers (Google Maps Timeline style)
    let stopNum = 0;
    for (const seg of segments) {
      if (seg.kind !== "stop") continue;
      stopNum += 1;
      const isSelected = seg.id === selectedSegmentId;
      L.marker([seg.centerLat, seg.centerLng], {
        icon: createPinIcon("stop", `${seg.durationMinutes}m`),
        zIndexOffset: isSelected ? 1200 : 700,
      })
        .bindPopup(
          `<div style="font-size:12px;line-height:1.45;min-width:180px">
            <div style="font-weight:600;color:#b45309">Stop #${stopNum} · ${seg.durationMinutes} min</div>
            <div style="color:#52525b;margin-top:2px">${escapeHtml(formatClock(seg.startAt))} – ${escapeHtml(formatClock(seg.endAt))}</div>
            <div style="font-family:monospace;font-size:11px;margin-top:4px;color:#18181b">${seg.centerLat.toFixed(6)}, ${seg.centerLng.toFixed(6)}</div>
            <div style="color:#71717a;font-size:11px;margin-top:2px">${seg.pointCount} GPS pings recorded</div>
          </div>`,
        )
        .addTo(group);
    }

    // Start pin
    const start = routePoints[0] ?? points[0]!;
    L.marker([start.lat, start.lng], {
      icon: createPinIcon("start", "S"),
      zIndexOffset: 600,
    })
      .bindPopup(
        `<div style="font-size:12px;line-height:1.45;min-width:170px">
          <div style="font-weight:600;color:#09090b">${escapeHtml(employeeName)} (Day Start)</div>
          <div style="color:#52525b;margin-top:2px">${escapeHtml(sourceLabel(start.source))} · ${escapeHtml(start.mode)}</div>
          <div style="font-family:monospace;font-size:11px;margin-top:4px;color:#18181b">${start.lat.toFixed(6)}, ${start.lng.toFixed(6)}</div>
          <div style="color:#71717a;font-size:11px;margin-top:2px">${escapeHtml(formatClock(start.capturedAt))}</div>
        </div>`,
      )
      .addTo(group);

    // Latest live pulsing pin
    const latest = routePoints[routePoints.length - 1] ?? points[points.length - 1]!;
    const accuracyText =
      latest.accuracyMeters !== null ? ` · ±${Math.round(latest.accuracyMeters)} m` : "";
    L.marker([latest.lat, latest.lng], {
      icon: createPinIcon("latest", "●"),
      zIndexOffset: 1000,
    })
      .bindPopup(
        `<div style="font-size:12px;line-height:1.45;min-width:170px">
          <div style="font-weight:600;color:#059669">${escapeHtml(employeeName)} (Live Latest)</div>
          <div style="color:#52525b;margin-top:2px">${escapeHtml(sourceLabel(latest.source))} · ${escapeHtml(latest.mode)}</div>
          <div style="font-family:monospace;font-size:11px;margin-top:4px;color:#18181b">${latest.lat.toFixed(6)}, ${latest.lng.toFixed(6)}</div>
          <div style="color:#71717a;font-size:11px;margin-top:2px">${escapeHtml(formatClock(latest.capturedAt))}${escapeHtml(accuracyText)}</div>
        </div>`,
      )
      .addTo(group);

    // Fit bounds cleanly when date, employee, point count, or selected segment changes
    const fitKey = selectedSegment
      ? `seg:${selectedSegment.id}`
      : `all:${points.length}:${start.id}:${latest.id}`;

    if (lastFitKeyRef.current !== fitKey) {
      lastFitKeyRef.current = fitKey;
      if (selectedSegment) {
        if (selectedSegment.kind === "stop") {
          map.setView([selectedSegment.centerLat, selectedSegment.centerLng], 17, {
            animate: true,
          });
        } else {
          const segPts = points
            .filter((p) => selectedIdSet.has(p.id))
            .map((p) => [p.lat, p.lng] as L.LatLngExpression);
          if (segPts.length > 1) {
            map.fitBounds(L.latLngBounds(segPts), { padding: [48, 48], maxZoom: 17 });
          }
        }
      } else if (latLngs.length === 1) {
        map.setView(latLngs[0]!, 16, { animate: true });
      } else if (latLngs.length > 1) {
        map.fitBounds(L.latLngBounds(latLngs), { padding: [40, 40], maxZoom: 17 });
      } else {
        map.setView([latest.lat, latest.lng], 16, { animate: true });
      }
    }
  }, [points, segments, selectedSegmentId, employeeName]);

  return (
    <div
      ref={containerRef}
      className="h-[300px] w-full overflow-hidden rounded-lg border bg-zinc-100 sm:h-[420px]"
      aria-label="Live employee Google Maps-style timeline street map"
    />
  );
}
