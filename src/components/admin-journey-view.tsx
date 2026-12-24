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
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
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
      <div className="flex h-52 flex-col items-center justify-center rounded-lg border border-dashed bg-muted/30 px-4 text-center text-xs text-muted-foreground">
        <MapPin className="mb-2 h-5 w-5 text-muted-foreground" />
        <p className="font-medium text-foreground">No GPS points recorded for this employee yet</p>
        <p className="mt-1">
          Switch to <span className="font-medium text-foreground">Employee → Home</span> and tap{" "}
          <span className="font-medium text-foreground">Capture GPS</span> to build a live trail.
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
    <div className="overflow-hidden rounded-lg border bg-zinc-50/70">
      <svg
        viewBox={`0 0 ${width} ${height}`}
        className="h-56 w-full"
        role="img"
        aria-label="Employee GPS route polyline"
      >
        <defs>
          <pattern id="brivet-grid" width="40" height="40" patternUnits="userSpaceOnUse">
            <path d="M 40 0 L 0 0 0 40" fill="none" stroke="#e4e4e7" strokeWidth="1" />
          </pattern>
        </defs>
        <rect width={width} height={height} fill="url(#brivet-grid)" />

        {projected.length > 1 && (
          <path
            d={pathD}
            fill="none"
            stroke="#18181b"
            strokeWidth="3"
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeDasharray="6 4"
          />
        )}

        {projected.map(({ point, x, y }, idx) => {
          const isStart = idx === 0;
          const isEnd = idx === projected.length - 1;
          const fill = isEnd ? "#059669" : isStart ? "#18181b" : "#52525b";
          const radius = isStart || isEnd ? 11 : 7;

          return (
            <g key={point.id}>
              {isEnd && <circle cx={x} cy={y} r={18} fill="#059669" fillOpacity={0.16} />}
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
                  fill="#18181b"
                >
                  {isEnd && projected.length > 1 ? "Latest" : "Start"}
                </text>
              )}
            </g>
          );
        })}
      </svg>
      <div className="flex flex-wrap items-center justify-between gap-2 border-t bg-background px-3.5 py-2 text-[11px] text-muted-foreground">
        <div className="flex items-center gap-3">
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2 w-2 rounded-full bg-zinc-900" /> Start
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2 w-2 rounded-full bg-zinc-500" /> Waypoint
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2 w-2 rounded-full bg-emerald-600" /> Latest
          </span>
        </div>
        <span className="tabular-nums">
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
  const [selectedUserId, setSelectedUserId] = useState<string>(employees[0]?.id ?? "");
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
        return <Clock3 className="h-3.5 w-3.5 text-zinc-700" />;
      case "gps":
        return <Navigation className="h-3.5 w-3.5 text-blue-600" />;
      case "visit":
        return <ClipboardList className="h-3.5 w-3.5 text-emerald-600" />;
      case "order":
        return <ShoppingCart className="h-3.5 w-3.5 text-amber-600" />;
      case "order-review":
        return <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />;
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-end gap-2">
        {employees.length > 0 && (
          <Select value={selectedUserId} onValueChange={setSelectedUserId}>
            <SelectTrigger aria-label="Select employee journey" className="w-[210px]">
              <SelectValue placeholder="Select employee" />
            </SelectTrigger>
            <SelectContent>
              {employees.map((e) => (
                <SelectItem key={e.id} value={e.id}>
                  {e.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        )}

        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={() => setAutoRefresh((prev) => !prev)}
          className={
            autoRefresh
              ? "border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-100 hover:text-emerald-800"
              : ""
          }
        >
          <span
            className={`h-1.5 w-1.5 rounded-full ${autoRefresh ? "bg-emerald-500" : "bg-zinc-400"}`}
          />
          {autoRefresh ? "Live 10s" : "Paused"}
        </Button>

        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={() => void handleManualRefresh()}
        >
          <RefreshCw className={refreshing ? "animate-spin" : ""} />
          Refresh
        </Button>
      </div>

      {/* KPI Strip */}
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-5">
        <Card>
          <CardContent className="p-4">
            <p className="text-xs text-muted-foreground">Status</p>
            <div className="mt-2">
              <StatusBadge status={isOnDuty ? "On Duty" : "Draft"} />
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <p className="text-xs text-muted-foreground">Distance Covered</p>
            <p className="mt-1 text-xl font-semibold tracking-tight tabular-nums">
              {totalDistanceKm.toFixed(2)} km
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <p className="text-xs text-muted-foreground">GPS Points</p>
            <p className="mt-1 text-xl font-semibold tracking-tight tabular-nums">
              {userLocations.length}
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <p className="text-xs text-muted-foreground">Visits Logged</p>
            <p className="mt-1 text-xl font-semibold tracking-tight tabular-nums">
              {userVisits.length}
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <p className="text-xs text-muted-foreground">Orders Value</p>
            <p className="mt-1 text-xl font-semibold tracking-tight tabular-nums">
              {formatInr(userOrders.reduce((s, o) => s + o.totalAmount, 0))}
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Route Map Card */}
      <Card>
        <CardHeader className="flex-row flex-wrap items-center justify-between gap-2 space-y-0 pb-4">
          <div className="space-y-1">
            <CardTitle className="text-base">
              {selectedUser?.name ?? "Employee"} Route Trail
            </CardTitle>
            <CardDescription className="text-xs">
              {hasLivePoint
                ? "Includes live GPS coordinates synced from device."
                : "Waiting for live GPS coordinates from this employee's device."}
            </CardDescription>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {startPoint && (
              <Button asChild variant="outline" size="sm">
                <a href={mapUrl(startPoint.lat, startPoint.lng)} target="_blank" rel="noreferrer">
                  Start pin <ExternalLink />
                </a>
              </Button>
            )}
            {latestPoint && (
              <Button
                asChild
                variant="outline"
                size="sm"
                className="border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-100 hover:text-emerald-800"
              >
                <a href={mapUrl(latestPoint.lat, latestPoint.lng)} target="_blank" rel="noreferrer">
                  Latest pin <ExternalLink />
                </a>
              </Button>
            )}
          </div>
        </CardHeader>
        <CardContent className="space-y-3">
          <RouteSvg points={userLocations} />

          {latestPoint && (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border bg-muted/30 px-3.5 py-2 text-xs text-muted-foreground">
              <span>
                Latest position:{" "}
                <strong className="font-mono text-foreground tabular-nums">
                  {latestPoint.lat.toFixed(6)}, {latestPoint.lng.toFixed(6)}
                </strong>{" "}
                ({sourceBadgeLabel(latestPoint.source)} · {latestPoint.mode})
              </span>
              <span className="tabular-nums">{formatClock(latestPoint.capturedAt)}</span>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Chronological Timeline */}
      <Card>
        <CardHeader className="flex-row flex-wrap items-center justify-between gap-2 space-y-0 pb-4">
          <CardTitle className="text-base">Chronological Timeline ({timeline.length})</CardTitle>
          <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-medium text-muted-foreground">
            <input
              type="checkbox"
              checked={showGpsPings}
              onChange={(e) => setShowGpsPings(e.target.checked)}
              className="h-3.5 w-3.5 rounded border-input accent-zinc-900"
            />
            Show GPS pings
          </label>
        </CardHeader>
        <CardContent>
          {timeline.length === 0 ? (
            <p className="rounded-lg border border-dashed bg-muted/30 px-4 py-8 text-center text-xs text-muted-foreground">
              No journey events recorded yet for this employee.
            </p>
          ) : (
            <ol className="space-y-2.5">
              {timeline.map((item) => (
                <li
                  key={item.id}
                  className="flex flex-wrap items-start justify-between gap-3 rounded-lg border bg-muted/20 px-4 py-3"
                >
                  <div className="flex items-start gap-3">
                    <div className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full border bg-background">
                      {iconForKind(item.kind)}
                    </div>
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-sm font-medium text-foreground">{item.title}</span>
                        {item.sourceLabel && (
                          <Badge variant="info" className="text-[10px]">
                            {item.sourceLabel}
                          </Badge>
                        )}
                      </div>
                      <p className="mt-0.5 text-xs text-muted-foreground">{item.detail}</p>
                      {item.lat !== undefined && item.lng !== undefined && (
                        <a
                          href={mapUrl(item.lat, item.lng)}
                          target="_blank"
                          rel="noreferrer"
                          className="mt-1 inline-flex items-center gap-1 text-[11px] font-medium text-foreground underline-offset-4 hover:underline"
                        >
                          Open on map <ExternalLink className="h-3 w-3" />
                        </a>
                      )}
                    </div>
                  </div>
                  <div className="flex flex-col items-end gap-1">
                    <StatusBadge status={item.badge} />
                    <span className="text-[11px] text-muted-foreground tabular-nums">
                      {formatDateTime(item.at)}
                    </span>
                  </div>
                </li>
              ))}
            </ol>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
