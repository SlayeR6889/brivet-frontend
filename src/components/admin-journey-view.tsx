"use client";

import { useEffect, useMemo, useState } from "react";
import {
  CheckCircle2,
  ClipboardList,
  Clock3,
  ExternalLink,
  MapPin,
  Navigation,
  RefreshCw,
  ShoppingCart,
} from "lucide-react";
import { StatusBadge } from "@/components/status-badge";
import type { DemoLocationPoint, DemoState } from "@/lib/demo-api";

type TimelineItem = {
  id: string;
  at: string;
  kind: "duty-start" | "duty-end" | "gps" | "visit" | "order" | "order-review";
  title: string;
  detail: string;
  badge: "On Duty" | "Completed" | "Synced" | "Pending" | "Approved" | "Rejected" | "Draft";
  sourceLabel?: string;
  lat?: number;
  lng?: number;
};

function haversineKm(a: { lat: number; lng: number }, b: { lat: number; lng: number }): number {
  const R = 6371;
  const dLat = ((b.lat - a.lat) * Math.PI) / 180;
  const dLng = ((b.lng - a.lng) * Math.PI) / 180;
  const s1 = Math.sin(dLat / 2);
  const s2 = Math.sin(dLng / 2);
  const h =
    s1 * s1 + Math.cos((a.lat * Math.PI) / 180) * Math.cos((b.lat * Math.PI) / 180) * s2 * s2;
  return R * 2 * Math.atan2(Math.sqrt(h), Math.sqrt(1 - h));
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

function formatDateTime(iso: string): string {
  try {
    return new Date(iso).toLocaleString([], {
      month: "short",
      day: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
  } catch {
    return iso;
  }
}

function formatInr(amount: number): string {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0,
  }).format(amount);
}

function mapUrl(lat: number, lng: number): string {
  return `https://www.openstreetmap.org/?mlat=${lat}&mlon=${lng}#map=16/${lat}/${lng}`;
}

function sourceBadgeLabel(source: DemoLocationPoint["source"]): string {
  if (source === "capacitor-android") return "Android APK";
  if (source === "browser-pwa") return "Browser PWA";
  return "Sample seed";
}

function RouteSvg({ points }: { points: DemoLocationPoint[] }) {
  if (points.length === 0) {
    return (
      <div className="flex h-52 flex-col items-center justify-center rounded-lg border border-dashed border-slate-300 bg-slate-50 px-4 text-center text-xs text-slate-500">
        <MapPin className="mb-2 h-6 w-6 text-slate-400" />
        <p>No GPS points recorded for this employee yet.</p>
        <p className="mt-1">
          Switch to <strong>Employee → Home</strong> and tap <strong>Capture GPS</strong> or start
          tracking to build a live trail.
        </p>
      </div>
    );
  }

  const width = 640;
  const height = 240;
  const pad = 36;

  const lats = points.map((p) => p.lat);
  const lngs = points.map((p) => p.lng);
  const minLat = Math.min(...lats);
  const maxLat = Math.max(...lats);
  const minLng = Math.min(...lngs);
  const maxLng = Math.max(...lngs);

  const latSpan = maxLat - minLat || 0.01;
  const lngSpan = maxLng - minLng || 0.01;

  const project = (p: DemoLocationPoint) => {
    const x =
      points.length === 1 ? width / 2 : pad + ((p.lng - minLng) / lngSpan) * (width - pad * 2);
    const y =
      points.length === 1
        ? height / 2
        : height - pad - ((p.lat - minLat) / latSpan) * (height - pad * 2);
    return { x, y };
  };

  const projected = points.map((p) => ({ point: p, ...project(p) }));
  const pathD = projected
    .map((p, idx) => `${idx === 0 ? "M" : "L"} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`)
    .join(" ");

  return (
    <div className="overflow-hidden rounded-lg border border-slate-200 bg-gradient-to-br from-slate-50 via-blue-50/40 to-slate-50">
      <svg
        viewBox={`0 0 ${width} ${height}`}
        className="h-56 w-full"
        role="img"
        aria-label="Employee GPS route polyline"
      >
        {/* Subtle grid */}
        <defs>
          <pattern id="brivet-grid" width="40" height="40" patternUnits="userSpaceOnUse">
            <path d="M 40 0 L 0 0 0 40" fill="none" stroke="#e2e8f0" strokeWidth="1" />
          </pattern>
        </defs>
        <rect width={width} height={height} fill="url(#brivet-grid)" />

        {/* Route line */}
        {projected.length > 1 && (
          <path
            d={pathD}
            fill="none"
            stroke="#2563eb"
            strokeWidth="3.5"
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeDasharray="6 4"
          />
        )}

        {/* Waypoints */}
        {projected.map(({ point, x, y }, idx) => {
          const isStart = idx === 0;
          const isEnd = idx === projected.length - 1;
          const fill = isEnd ? "#0d9488" : isStart ? "#0f1f38" : "#2563eb";
          const radius = isStart || isEnd ? 11 : 7;

          return (
            <g key={point.id}>
              {isEnd && <circle cx={x} cy={y} r={18} fill="#0d9488" fillOpacity={0.18} />}
              <circle cx={x} cy={y} r={radius} fill={fill} stroke="#ffffff" strokeWidth="2.5" />
              <text
                x={x}
                y={y + 3.5}
                textAnchor="middle"
                fontSize={isStart || isEnd ? 9 : 8}
                fontWeight="700"
                fill="#ffffff"
              >
                {idx + 1}
              </text>
              {(isStart || isEnd) && (
                <text
                  x={x}
                  y={y - 16}
                  textAnchor="middle"
                  fontSize="10"
                  fontWeight="600"
                  fill="#0f1f38"
                >
                  {isEnd && projected.length > 1 ? "Latest" : "Start"}
                </text>
              )}
            </g>
          );
        })}
      </svg>
      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-200 bg-white px-3 py-2 text-[11px] text-slate-600">
        <div className="flex items-center gap-3">
          <span className="inline-flex items-center gap-1">
            <span className="h-2.5 w-2.5 rounded-full bg-[#0f1f38]" /> Start
          </span>
          <span className="inline-flex items-center gap-1">
            <span className="h-2.5 w-2.5 rounded-full bg-[#2563eb]" /> Waypoint
          </span>
          <span className="inline-flex items-center gap-1">
            <span className="h-2.5 w-2.5 rounded-full bg-teal-600" /> Latest
          </span>
        </div>
        <span>
          {points.length} point{points.length === 1 ? "" : "s"} plotted
        </span>
      </div>
    </div>
  );
}

interface AdminJourneyViewProps {
  demoState: DemoState;
  onRefresh: () => Promise<void>;
}

export function AdminJourneyView({ demoState, onRefresh }: AdminJourneyViewProps) {
  const employees = useMemo(
    () => demoState.users.filter((u) => u.role === "employee"),
    [demoState.users],
  );
  const [selectedUserId, setSelectedUserId] = useState<string>(employees[0]?.id ?? "usr-aarav");
  const [showGpsPings, setShowGpsPings] = useState(true);
  const [autoRefresh, setAutoRefresh] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  useEffect(() => {
    if (!employees.some((e) => e.id === selectedUserId) && employees[0]) {
      setSelectedUserId(employees[0].id);
    }
  }, [employees, selectedUserId]);

  useEffect(() => {
    if (!autoRefresh) return;
    const timer = setInterval(() => {
      void onRefresh();
    }, 10_000);
    return () => clearInterval(timer);
  }, [autoRefresh, onRefresh]);

  const handleManualRefresh = async () => {
    setRefreshing(true);
    await onRefresh();
    setRefreshing(false);
  };

  const selectedUser = employees.find((e) => e.id === selectedUserId) ?? null;

  const userLocations = useMemo(
    () =>
      [...demoState.locations]
        .filter((l) => l.userId === selectedUserId)
        .sort((a, b) => Date.parse(a.capturedAt) - Date.parse(b.capturedAt)),
    [demoState.locations, selectedUserId],
  );

  const userAttendance = useMemo(
    () => demoState.attendance.filter((a) => a.userId === selectedUserId),
    [demoState.attendance, selectedUserId],
  );

  const userVisits = useMemo(
    () => demoState.visits.filter((v) => v.userId === selectedUserId),
    [demoState.visits, selectedUserId],
  );

  const userOrders = useMemo(
    () => demoState.orders.filter((o) => o.userId === selectedUserId),
    [demoState.orders, selectedUserId],
  );

  const totalDistanceKm = useMemo(() => {
    let sum = 0;
    for (let i = 1; i < userLocations.length; i++) {
      const prev = userLocations[i - 1];
      const curr = userLocations[i];
      if (prev && curr) sum += haversineKm(prev, curr);
    }
    return sum;
  }, [userLocations]);

  const hasLivePoint = userLocations.some((l) => l.source !== "demo-seed");
  const isOnDuty = userAttendance.some((a) => a.checkOutAt === null);
  const startPoint = userLocations[0] ?? null;
  const latestPoint = userLocations[userLocations.length - 1] ?? null;

  const timeline = useMemo<TimelineItem[]>(() => {
    const items: TimelineItem[] = [];

    for (const att of userAttendance) {
      items.push({
        id: `att-in-${att.id}`,
        at: att.checkInAt,
        kind: "duty-start",
        title: "Duty Started",
        detail: `Shift opened on ${att.date} (manual timestamp).`,
        badge: att.checkOutAt ? "Completed" : "On Duty",
      });
      if (att.checkOutAt) {
        items.push({
          id: `att-out-${att.id}`,
          at: att.checkOutAt,
          kind: "duty-end",
          title: "Duty Ended",
          detail: `Shift closed on ${att.date}.`,
          badge: "Completed",
        });
      }
    }

    if (showGpsPings) {
      for (const loc of userLocations) {
        items.push({
          id: `loc-${loc.id}`,
          at: loc.capturedAt,
          kind: "gps",
          title: `GPS Point (${loc.mode.replace("-", " ")})`,
          detail: `${loc.lat.toFixed(6)}, ${loc.lng.toFixed(6)}${
            loc.accuracyMeters !== null ? ` · ±${loc.accuracyMeters} m` : ""
          }`,
          badge: "Synced",
          sourceLabel: sourceBadgeLabel(loc.source),
          lat: loc.lat,
          lng: loc.lng,
        });
      }
    }

    for (const v of userVisits) {
      items.push({
        id: `vis-${v.id}`,
        at: v.visitedAt,
        kind: "visit",
        title: `Visit: ${v.outletName}`,
        detail: `${v.contactName} · ${v.outcome}${v.notes ? ` · ${v.notes}` : ""}`,
        badge: v.syncStatus === "Synced" ? "Synced" : "Pending",
      });
    }

    for (const o of userOrders) {
      items.push({
        id: `ord-${o.id}`,
        at: o.createdAt,
        kind: "order",
        title: `Order ${o.orderNumber} (${formatInr(o.totalAmount)})`,
        detail: `${o.outletName} · ${o.lines.length} line(s)`,
        badge: o.status,
      });
      if (o.reviewedAt && o.reviewedBy) {
        items.push({
          id: `ord-rev-${o.id}`,
          at: o.reviewedAt,
          kind: "order-review",
          title: `Order ${o.orderNumber} ${o.status}`,
          detail: `Reviewed by ${o.reviewedBy}`,
          badge: o.status,
        });
      }
    }

    return items.sort((a, b) => Date.parse(b.at) - Date.parse(a.at));
  }, [userAttendance, userLocations, userVisits, userOrders, showGpsPings]);

  const iconForKind = (kind: TimelineItem["kind"]) => {
    switch (kind) {
      case "duty-start":
      case "duty-end":
        return <Clock3 className="h-4 w-4 text-[#0f1f38]" />;
      case "gps":
        return <Navigation className="h-4 w-4 text-[#2563eb]" />;
      case "visit":
        return <ClipboardList className="h-4 w-4 text-teal-700" />;
      case "order":
        return <ShoppingCart className="h-4 w-4 text-amber-700" />;
      case "order-review":
        return <CheckCircle2 className="h-4 w-4 text-teal-700" />;
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-[#0f1f38]">End-to-End Employee Journey</h1>
          <p className="text-sm text-slate-600">
            Combined trail of duty start, GPS pings, visits, and orders in one timeline.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            aria-label="Select employee journey"
            value={selectedUserId}
            onChange={(e) => setSelectedUserId(e.target.value)}
            className="min-h-[40px] rounded-lg border border-slate-300 bg-white px-3 text-sm font-medium text-[#0f1f38]"
          >
            {employees.map((e) => (
              <option key={e.id} value={e.id}>
                {e.name}
              </option>
            ))}
          </select>

          <button
            type="button"
            onClick={() => setAutoRefresh((prev) => !prev)}
            className={`inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border px-3 text-xs font-semibold transition ${
              autoRefresh
                ? "border-teal-200 bg-teal-50 text-teal-800"
                : "border-slate-300 bg-white text-slate-600"
            }`}
          >
            <span
              className={`h-2 w-2 rounded-full ${autoRefresh ? "bg-teal-500" : "bg-slate-400"}`}
            />
            {autoRefresh ? "Live 10s" : "Paused"}
          </button>

          <button
            type="button"
            onClick={() => void handleManualRefresh()}
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 text-xs font-semibold text-[#0f1f38] hover:bg-slate-50"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${refreshing ? "animate-spin" : ""}`} />
            Refresh
          </button>
        </div>
      </div>

      {/* KPI Strip */}
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-5">
        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
          <p className="text-xs text-slate-500">Status</p>
          <div className="mt-1.5">
            <StatusBadge status={isOnDuty ? "On Duty" : "Draft"} />
          </div>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
          <p className="text-xs text-slate-500">Distance Covered</p>
          <p className="mt-1 text-xl font-bold text-[#0f1f38]">{totalDistanceKm.toFixed(2)} km</p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
          <p className="text-xs text-slate-500">GPS Points</p>
          <p className="mt-1 text-xl font-bold text-[#2563eb]">{userLocations.length}</p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
          <p className="text-xs text-slate-500">Visits Logged</p>
          <p className="mt-1 text-xl font-bold text-[#0f1f38]">{userVisits.length}</p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
          <p className="text-xs text-slate-500">Orders Value</p>
          <p className="mt-1 text-xl font-bold text-[#0f1f38]">
            {formatInr(userOrders.reduce((s, o) => s + o.totalAmount, 0))}
          </p>
        </div>
      </div>

      {/* Route Map Card */}
      <div className="space-y-3 rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-sm font-semibold text-[#0f1f38]">
              {selectedUser?.name ?? "Employee"} Route Trail
            </h2>
            <p className="text-xs text-slate-500">
              {hasLivePoint
                ? "Includes live GPS coordinates synced from device."
                : "Showing sample seed route until a device sends live GPS."}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2 text-xs">
            {startPoint && (
              <a
                href={mapUrl(startPoint.lat, startPoint.lng)}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 font-medium text-[#0f1f38] hover:border-[#2563eb]"
              >
                Start pin <ExternalLink className="h-3 w-3" />
              </a>
            )}
            {latestPoint && (
              <a
                href={mapUrl(latestPoint.lat, latestPoint.lng)}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1 rounded-lg border border-teal-200 bg-teal-50 px-2.5 py-1 font-medium text-teal-800 hover:bg-teal-100"
              >
                Latest pin <ExternalLink className="h-3 w-3" />
              </a>
            )}
          </div>
        </div>

        <RouteSvg points={userLocations} />

        {latestPoint && (
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-slate-50 px-3 py-2 text-xs text-slate-600">
            <span>
              Latest position:{" "}
              <strong className="font-mono text-[#0f1f38]">
                {latestPoint.lat.toFixed(6)}, {latestPoint.lng.toFixed(6)}
              </strong>{" "}
              ({sourceBadgeLabel(latestPoint.source)} · {latestPoint.mode})
            </span>
            <span>{formatClock(latestPoint.capturedAt)}</span>
          </div>
        )}
      </div>

      {/* Chronological Timeline */}
      <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-sm font-semibold text-[#0f1f38]">
            Chronological Timeline ({timeline.length})
          </h2>
          <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-medium text-slate-600">
            <input
              type="checkbox"
              checked={showGpsPings}
              onChange={(e) => setShowGpsPings(e.target.checked)}
              className="h-4 w-4 rounded border-slate-300 text-[#2563eb]"
            />
            Show GPS pings
          </label>
        </div>

        {timeline.length === 0 ? (
          <p className="mt-4 rounded-lg bg-slate-50 px-4 py-6 text-center text-xs text-slate-500">
            No journey events recorded yet for this employee.
          </p>
        ) : (
          <ol className="mt-4 space-y-3">
            {timeline.map((item) => (
              <li
                key={item.id}
                className="flex flex-wrap items-start justify-between gap-2 rounded-lg border border-slate-100 bg-slate-50 px-3.5 py-3"
              >
                <div className="flex items-start gap-3">
                  <div className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-white ring-1 ring-slate-200">
                    {iconForKind(item.kind)}
                  </div>
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-sm font-semibold text-[#0f1f38]">{item.title}</span>
                      {item.sourceLabel && (
                        <span className="rounded bg-blue-50 px-1.5 py-0.5 text-[10px] font-medium text-blue-700 ring-1 ring-blue-200">
                          {item.sourceLabel}
                        </span>
                      )}
                    </div>
                    <p className="mt-0.5 text-xs text-slate-600">{item.detail}</p>
                    {item.lat !== undefined && item.lng !== undefined && (
                      <a
                        href={mapUrl(item.lat, item.lng)}
                        target="_blank"
                        rel="noreferrer"
                        className="mt-1 inline-flex items-center gap-1 text-[11px] font-medium text-[#2563eb] hover:underline"
                      >
                        Open on map <ExternalLink className="h-3 w-3" />
                      </a>
                    )}
                  </div>
                </div>
                <div className="flex flex-col items-end gap-1">
                  <StatusBadge status={item.badge} />
                  <span className="text-[11px] text-slate-500">{formatDateTime(item.at)}</span>
                </div>
              </li>
            ))}
          </ol>
        )}
      </div>
    </div>
  );
}
