"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import dynamic from "next/dynamic";
import {
  ChevronLeft,
  ChevronRight,
  Clock3,
  ExternalLink,
  MapPin,
  Navigation,
  RefreshCw,
  Route,
  StopCircle,
} from "lucide-react";
import { StatusBadge } from "@/components/status-badge";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  fetchLocationTimeline,
  type DemoLocationPoint,
  type DemoState,
  type LocationTimelineResponse,
  type TimelineSegment,
} from "@/lib/demo-api";

const LiveRouteMap = dynamic(() => import("@/components/live-route-map"), {
  ssr: false,
  loading: () => (
    <div className="flex h-[420px] items-center justify-center rounded-lg border bg-muted/30 text-xs text-muted-foreground">
      Loading live street map...
    </div>
  ),
});

function todayLocalIso(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

function shiftDate(isoDate: string, days: number): string {
  const [y, m, d] = isoDate.split("-").map(Number);
  const dt = new Date(y ?? 2026, (m ?? 1) - 1, (d ?? 1) + days);
  return `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, "0")}-${String(dt.getDate()).padStart(2, "0")}`;
}

function formatClock(iso: string): string {
  try {
    return new Date(iso).toLocaleTimeString([], {
      hour: "2-digit",
      minute: "2-digit",
    });
  } catch {
    return iso;
  }
}

function formatClockSeconds(iso: string): string {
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

function formatDuration(minutes: number): string {
  if (minutes < 1) return "<1 min";
  if (minutes < 60) return `${minutes} min`;
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return m === 0 ? `${h}h` : `${h}h ${m}m`;
}

function mapUrl(lat: number, lng: number): string {
  return `https://www.openstreetmap.org/?mlat=${lat}&mlon=${lng}#map=16/${lat}/${lng}`;
}

function sourceBadgeLabel(source: DemoLocationPoint["source"]): string {
  if (source === "capacitor-android") return "Android APK";
  return "Browser PWA";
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
  const [selectedDate, setSelectedDate] = useState<string>(() => todayLocalIso());
  const [timelineData, setTimelineData] = useState<LocationTimelineResponse | null>(null);
  const [selectedSegmentId, setSelectedSegmentId] = useState<string | null>(null);
  const [showRawPings, setShowRawPings] = useState(false);
  const [autoRefresh, setAutoRefresh] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [timelineError, setTimelineError] = useState<string | null>(null);

  useEffect(() => {
    if (!employees.some((e) => e.id === selectedUserId) && employees[0]) {
      setSelectedUserId(employees[0].id);
    }
  }, [employees, selectedUserId]);

  const loadTimeline = useCallback(async () => {
    if (!selectedUserId) return;
    const res = await fetchLocationTimeline(selectedUserId, selectedDate);
    if (!res.ok) {
      setTimelineError(res.message);
      return;
    }
    setTimelineError(null);
    setTimelineData(res.data);
  }, [selectedUserId, selectedDate]);

  useEffect(() => {
    setSelectedSegmentId(null);
    void loadTimeline();
  }, [loadTimeline]);

  useEffect(() => {
    if (!autoRefresh) return;
    const timer = setInterval(() => {
      void loadTimeline();
      void onRefresh();
    }, 5_000);
    return () => clearInterval(timer);
  }, [autoRefresh, loadTimeline, onRefresh]);

  const handleManualRefresh = async () => {
    setRefreshing(true);
    await Promise.all([loadTimeline(), onRefresh()]);
    setRefreshing(false);
  };

  const selectedUser = employees.find((e) => e.id === selectedUserId) ?? null;
  const userAttendance = useMemo(
    () => demoState.attendance.filter((a) => a.userId === selectedUserId),
    [demoState.attendance, selectedUserId],
  );
  const isOnDuty = userAttendance.some((a) => a.checkOutAt === null && a.date === todayLocalIso());

  const points = timelineData?.points ?? [];
  const segments = timelineData?.segments ?? [];
  const summary = timelineData?.summary ?? {
    totalPoints: 0,
    totalDistanceKm: 0,
    movingMinutes: 0,
    stoppedMinutes: 0,
    stopCount: 0,
    moveCount: 0,
  };

  const startPoint = points[0] ?? null;
  const latestPoint = points[points.length - 1] ?? null;
  const isToday = selectedDate === todayLocalIso();

  return (
    <div className="space-y-5">
      {/* Controls Bar (Google Maps Timeline style date picker + employee switcher) */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1.5">
          <Button
            type="button"
            variant="outline"
            size="icon"
            className="h-9 w-9"
            aria-label="Previous day"
            onClick={() => setSelectedDate((d) => shiftDate(d, -1))}
          >
            <ChevronLeft className="h-4 w-4" />
          </Button>
          <Input
            type="date"
            value={selectedDate}
            onChange={(e) => {
              if (e.target.value) setSelectedDate(e.target.value);
            }}
            className="h-9 w-[150px] text-xs font-medium"
            aria-label="Select timeline date"
          />
          <Button
            type="button"
            variant="outline"
            size="icon"
            className="h-9 w-9"
            aria-label="Next day"
            onClick={() => setSelectedDate((d) => shiftDate(d, 1))}
          >
            <ChevronRight className="h-4 w-4" />
          </Button>
          {!isToday && (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              className="h-9 text-xs"
              onClick={() => setSelectedDate(todayLocalIso())}
            >
              Today
            </Button>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {employees.length > 0 && (
            <Select value={selectedUserId} onValueChange={setSelectedUserId}>
              <SelectTrigger aria-label="Select employee journey" className="h-9 w-[195px]">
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
            {autoRefresh ? "Live 5s" : "Paused"}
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
      </div>

      {timelineError && (
        <div
          role="alert"
          className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-xs font-medium text-red-700"
        >
          {timelineError}
        </div>
      )}

      {/* Day Summary KPIs */}
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-5">
        <Card>
          <CardContent className="p-4">
            <p className="text-xs text-muted-foreground">Status</p>
            <div className="mt-2">
              <StatusBadge status={isOnDuty ? "On Duty" : "Off Duty"} />
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <p className="text-xs text-muted-foreground">Distance Covered</p>
            <p className="mt-1 text-xl font-semibold tracking-tight tabular-nums">
              {summary.totalDistanceKm.toFixed(2)} km
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <p className="text-xs text-muted-foreground">Moving Time</p>
            <p className="mt-1 text-xl font-semibold tracking-tight tabular-nums">
              {formatDuration(summary.movingMinutes)}
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <p className="text-xs text-muted-foreground">Stopped Time</p>
            <p className="mt-1 text-xl font-semibold tracking-tight tabular-nums">
              {formatDuration(summary.stoppedMinutes)}
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <p className="text-xs text-muted-foreground">Saved Points</p>
            <p className="mt-1 text-xl font-semibold tracking-tight tabular-nums">
              {summary.totalPoints}
              <span className="ml-1.5 text-[11px] font-normal text-muted-foreground">
                (360/hr target)
              </span>
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Main Split View: Google Maps Timeline Rail + Live Street Map */}
      <div className="grid gap-5 lg:grid-cols-12">
        {/* Timeline Rail */}
        <Card className="lg:col-span-4">
          <CardHeader className="pb-3">
            <div className="flex items-center justify-between gap-2">
              <CardTitle className="text-base">Day Timeline</CardTitle>
              {selectedSegmentId && (
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  className="h-7 px-2 text-xs"
                  onClick={() => setSelectedSegmentId(null)}
                >
                  Show all
                </Button>
              )}
            </div>
            <CardDescription className="text-xs">
              {segments.length === 0
                ? "No stops or travel legs recorded for this date."
                : `${summary.stopCount} stop${summary.stopCount === 1 ? "" : "s"} · ${summary.moveCount} travel leg${summary.moveCount === 1 ? "" : "s"} · click to zoom map`}
            </CardDescription>
          </CardHeader>
          <CardContent className="max-h-[460px] overflow-y-auto pr-2">
            {segments.length === 0 ? (
              <div className="rounded-lg border border-dashed bg-muted/30 px-4 py-10 text-center text-xs text-muted-foreground">
                <MapPin className="mx-auto mb-2 h-5 w-5" />
                No GPS timeline recorded on {selectedDate}.
              </div>
            ) : (
              <ol className="relative space-y-2 border-l border-border pl-4">
                {segments.map((seg: TimelineSegment) => {
                  const isStop = seg.kind === "stop";
                  const isSelected = seg.id === selectedSegmentId;
                  return (
                    <li key={seg.id} className="relative">
                      <span
                        className={`absolute -left-[22px] top-3 flex h-3 w-3 items-center justify-center rounded-full border-2 border-background ${
                          isStop ? "bg-amber-500" : "bg-blue-600"
                        }`}
                      />
                      <button
                        type="button"
                        onClick={() =>
                          setSelectedSegmentId((prev) => (prev === seg.id ? null : seg.id))
                        }
                        className={`w-full rounded-lg border px-3 py-2.5 text-left transition ${
                          isSelected
                            ? isStop
                              ? "border-amber-400 bg-amber-50/70 ring-1 ring-amber-300"
                              : "border-blue-400 bg-blue-50/70 ring-1 ring-blue-300"
                            : "bg-background hover:bg-muted/40"
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-foreground">
                            {isStop ? (
                              <StopCircle className="h-3.5 w-3.5 text-amber-600" />
                            ) : (
                              <Route className="h-3.5 w-3.5 text-blue-600" />
                            )}
                            {isStop ? "Stopped" : "Moving"}
                          </span>
                          <span className="text-[11px] font-medium text-muted-foreground tabular-nums">
                            {formatDuration(seg.durationMinutes)}
                          </span>
                        </div>
                        <div className="mt-1 flex items-center gap-1 text-[11px] text-muted-foreground tabular-nums">
                          <Clock3 className="h-3 w-3" />
                          {formatClock(seg.startAt)} – {formatClock(seg.endAt)}
                        </div>
                        <div className="mt-1.5 flex flex-wrap items-center justify-between gap-1 text-[11px] text-muted-foreground">
                          {isStop ? (
                            <span className="font-mono text-[10px]">
                              {seg.centerLat.toFixed(5)}, {seg.centerLng.toFixed(5)}
                            </span>
                          ) : (
                            <span className="tabular-nums">
                              {seg.distanceKm.toFixed(2)} km · {seg.avgSpeedKmh} km/h avg
                            </span>
                          )}
                          <span className="tabular-nums">{seg.pointCount} pts</span>
                        </div>
                      </button>
                    </li>
                  );
                })}
              </ol>
            )}
          </CardContent>
        </Card>

        {/* Interactive Leaflet Street Map */}
        <Card className="lg:col-span-8">
          <CardHeader className="flex-row flex-wrap items-center justify-between gap-2 space-y-0 pb-3">
            <div className="space-y-1">
              <CardTitle className="text-base">
                {selectedUser?.name ?? "Employee"} · {selectedDate}
              </CardTitle>
              <CardDescription className="text-xs">
                Real street map powered by OpenStreetMap · saves 6 GPS points/min (every 10s).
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
                  <a
                    href={mapUrl(latestPoint.lat, latestPoint.lng)}
                    target="_blank"
                    rel="noreferrer"
                  >
                    Latest pin <ExternalLink />
                  </a>
                </Button>
              )}
            </div>
          </CardHeader>
          <CardContent className="space-y-3">
            {points.length === 0 ? (
              <div className="flex h-[420px] flex-col items-center justify-center rounded-lg border border-dashed bg-muted/30 px-4 text-center text-xs text-muted-foreground">
                <MapPin className="mb-2 h-6 w-6 text-muted-foreground" />
                <p className="font-medium text-foreground">No GPS trail saved for {selectedDate}</p>
                <p className="mt-1">
                  Start tracking in the Brivet Android APK to record 6 points every minute into
                  MongoDB.
                </p>
              </div>
            ) : (
              <div className="overflow-hidden rounded-lg border">
                <LiveRouteMap
                  points={points}
                  segments={segments}
                  selectedSegmentId={selectedSegmentId}
                  employeeName={selectedUser?.name ?? "Employee"}
                />
                <div className="flex flex-wrap items-center justify-between gap-2 border-t bg-background px-3.5 py-2 text-[11px] text-muted-foreground">
                  <div className="flex items-center gap-3">
                    <span className="inline-flex items-center gap-1.5">
                      <span className="h-2 w-2 rounded-full bg-zinc-900" /> Start
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <span className="h-2 w-2 rounded-full bg-amber-500" /> Stop
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <span className="h-2 w-2 rounded-full bg-emerald-600" /> Live Latest
                    </span>
                  </div>
                  <span className="tabular-nums">
                    {points.length} real GPS point{points.length === 1 ? "" : "s"} plotted
                  </span>
                </div>
              </div>
            )}

            {latestPoint && (
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border bg-muted/30 px-3.5 py-2 text-xs text-muted-foreground">
                <span>
                  Latest position:{" "}
                  <strong className="font-mono text-foreground tabular-nums">
                    {latestPoint.lat.toFixed(6)}, {latestPoint.lng.toFixed(6)}
                  </strong>{" "}
                  ({sourceBadgeLabel(latestPoint.source)} · {latestPoint.mode})
                </span>
                <span className="tabular-nums">{formatClockSeconds(latestPoint.capturedAt)}</span>
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Expandable Raw 10-Second GPS Audit Log */}
      <Card>
        <CardHeader className="flex-row flex-wrap items-center justify-between gap-2 space-y-0 pb-3">
          <div>
            <CardTitle className="text-base">Raw GPS Log ({points.length})</CardTitle>
            <CardDescription className="text-xs">
              Every 10-second coordinate saved to MongoDB for {selectedDate}.
            </CardDescription>
          </div>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => setShowRawPings((prev) => !prev)}
          >
            {showRawPings ? "Hide raw pings" : "Show raw pings"}
          </Button>
        </CardHeader>
        {showRawPings && (
          <CardContent className="max-h-80 overflow-y-auto">
            {points.length === 0 ? (
              <p className="rounded-lg border border-dashed bg-muted/30 px-4 py-6 text-center text-xs text-muted-foreground">
                No raw GPS points recorded on {selectedDate}.
              </p>
            ) : (
              <ol className="space-y-1.5">
                {[...points].reverse().map((pt) => (
                  <li
                    key={pt.id}
                    className="flex flex-wrap items-center justify-between gap-2 rounded-md border bg-muted/20 px-3 py-2 text-xs"
                  >
                    <div className="flex items-center gap-2">
                      <Navigation className="h-3.5 w-3.5 text-blue-600" />
                      <span className="font-mono text-foreground tabular-nums">
                        {pt.lat.toFixed(6)}, {pt.lng.toFixed(6)}
                      </span>
                      <Badge variant="info" className="text-[10px]">
                        {sourceBadgeLabel(pt.source)}
                      </Badge>
                      {pt.accuracyMeters !== null && (
                        <span className="text-muted-foreground tabular-nums">
                          ±{Math.round(pt.accuracyMeters)}m
                        </span>
                      )}
                    </div>
                    <div className="flex items-center gap-3">
                      <a
                        href={mapUrl(pt.lat, pt.lng)}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1 text-[11px] font-medium text-foreground hover:underline"
                      >
                        Map <ExternalLink className="h-3 w-3" />
                      </a>
                      <span className="text-muted-foreground tabular-nums">
                        {formatClockSeconds(pt.capturedAt)}
                      </span>
                    </div>
                  </li>
                ))}
              </ol>
            )}
          </CardContent>
        )}
      </Card>
    </div>
  );
}
