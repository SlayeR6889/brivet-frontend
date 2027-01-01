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
  initialEmployeeId?: string | null;
}

export function AdminJourneyView({
  demoState,
  onRefresh,
  initialEmployeeId,
}: AdminJourneyViewProps) {
  const employees = useMemo(
    () => demoState.users.filter((u) => u.role === "employee"),
    [demoState.users],
  );
  const [selectedUserId, setSelectedUserId] = useState<string>(
    initialEmployeeId && employees.some((e) => e.id === initialEmployeeId)
      ? initialEmployeeId
      : (employees[0]?.id ?? ""),
  );
  const [selectedDate, setSelectedDate] = useState<string>(() => todayLocalIso());
  const [timelineData, setTimelineData] = useState<LocationTimelineResponse | null>(null);
  const [selectedSegmentId, setSelectedSegmentId] = useState<string | null>(null);
  const [showRawPings, setShowRawPings] = useState(false);
  const [autoRefresh, setAutoRefresh] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [timelineError, setTimelineError] = useState<string | null>(null);

  useEffect(() => {
    if (initialEmployeeId && employees.some((e) => e.id === initialEmployeeId)) {
      setSelectedUserId(initialEmployeeId);
    }
  }, [employees, initialEmployeeId]);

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
    }, 5_000);
    return () => clearInterval(timer);
  }, [autoRefresh, loadTimeline]);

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
      {/* Figma Filter Bar Card */}
      <Card>
        <CardContent className="flex flex-wrap items-end justify-between gap-4 p-4 sm:p-5">
          <div className="flex flex-wrap items-end gap-3">
            <div className="space-y-1">
              <p className="text-[11px] font-semibold tracking-wider text-[#53697D] uppercase">
                Employee
              </p>
              {employees.length > 0 ? (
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
              ) : (
                <p className="text-xs text-[#53697D]">No employees found</p>
              )}
            </div>

            <div className="space-y-1">
              <p className="text-[11px] font-semibold tracking-wider text-[#53697D] uppercase">
                Date (IST)
              </p>
              <div className="flex items-center gap-1.5">
                <Button
                  type="button"
                  variant="outline"
                  size="icon"
                  className="h-10 w-10"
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
                  className="w-[155px] text-xs font-medium"
                  aria-label="Select timeline date"
                />
                <Button
                  type="button"
                  variant="outline"
                  size="icon"
                  className="h-10 w-10"
                  aria-label="Next day"
                  onClick={() => setSelectedDate((d) => shiftDate(d, 1))}
                >
                  <ChevronRight className="h-4 w-4" />
                </Button>
                {!isToday && (
                  <Button
                    type="button"
                    variant="secondary"
                    size="sm"
                    className="h-10 px-3 text-xs"
                    onClick={() => setSelectedDate(todayLocalIso())}
                  >
                    Today
                  </Button>
                )}
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setAutoRefresh((prev) => !prev)}
              className={
                autoRefresh
                  ? "h-10 border-[#BEE5D6] bg-[#E9F7F1] px-3.5 text-[#1E7E5A] hover:bg-[#D9F0E6] hover:text-[#176548]"
                  : "h-10 px-3.5"
              }
            >
              <span
                className={`h-2 w-2 rounded-full ${autoRefresh ? "bg-[#279B70]" : "bg-[#53697D]"}`}
              />
              {autoRefresh ? "Live 5s" : "Paused"}
            </Button>

            <Button
              type="button"
              variant="navy"
              size="sm"
              className="h-10 px-4"
              onClick={() => void handleManualRefresh()}
            >
              <RefreshCw className={refreshing ? "animate-spin" : ""} />
              Refresh
            </Button>
          </div>
        </CardContent>
      </Card>

      {timelineError && (
        <div
          role="alert"
          className="rounded-[12px] border border-[#F7CFCF] bg-[#FEEFEF] px-4 py-2.5 text-xs font-medium text-[#C03535]"
        >
          {timelineError}
        </div>
      )}

      {/* Day Summary KPIs */}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-5">
        <Card>
          <CardContent className="p-4 sm:p-5">
            <p className="text-xs font-medium text-[#53697D]">Duty status</p>
            <div className="mt-2.5">
              <StatusBadge status={isOnDuty ? "On Duty" : "Off Duty"} />
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4 sm:p-5">
            <p className="text-xs font-medium text-[#53697D]">Distance covered</p>
            <p className="mt-1 font-[family-name:var(--font-manrope)] text-2xl font-bold tracking-tight text-[#142E43] tabular-nums">
              {summary.totalDistanceKm.toFixed(2)} km
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4 sm:p-5">
            <p className="text-xs font-medium text-[#53697D]">Moving time</p>
            <p className="mt-1 font-[family-name:var(--font-manrope)] text-2xl font-bold tracking-tight text-[#279B70] tabular-nums">
              {formatDuration(summary.movingMinutes)}
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4 sm:p-5">
            <p className="text-xs font-medium text-[#53697D]">Stopped time</p>
            <p className="mt-1 font-[family-name:var(--font-manrope)] text-2xl font-bold tracking-tight text-[#B86214] tabular-nums">
              {formatDuration(summary.stoppedMinutes)}
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4 sm:p-5">
            <p className="text-xs font-medium text-[#53697D]">Saved points</p>
            <p className="mt-1 font-[family-name:var(--font-manrope)] text-2xl font-bold tracking-tight text-[#142E43] tabular-nums">
              {summary.totalPoints}
              <span className="ml-1.5 font-sans text-[11px] font-normal text-[#53697D]">
                / 360 hr
              </span>
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Main Split View: Live Street Map (Left) + Figma Day Timeline Inspector (Right) */}
      <div className="grid gap-5 lg:grid-cols-[1fr_360px]">
        {/* Interactive Leaflet Street Map */}
        <Card>
          <CardHeader className="flex-row flex-wrap items-center justify-between gap-2 space-y-0 pb-3">
            <div className="space-y-0.5">
              <CardTitle className="text-base">
                {selectedUser?.name ?? "Employee"} · Recorded locations
              </CardTitle>
              <CardDescription className="text-xs">
                {selectedDate} · Connected segments are estimated between saved GPS pins.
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
                <Button asChild size="sm">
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
              <div className="flex h-[420px] flex-col items-center justify-center rounded-[12px] border border-dashed border-[#D5E0EA] bg-[#F7F9FC] px-4 text-center text-xs text-[#53697D]">
                <MapPin className="mb-2 h-6 w-6 text-[#53697D]" />
                <p className="font-semibold text-[#142E43]">
                  No GPS trail saved for {selectedDate}
                </p>
                <p className="mt-1">
                  Start tracking in the Brivet Android APK to record points into MongoDB.
                </p>
              </div>
            ) : (
              <div className="overflow-hidden rounded-[12px] border border-[#DFE7EF]">
                <LiveRouteMap
                  points={points}
                  segments={segments}
                  selectedSegmentId={selectedSegmentId}
                  employeeName={selectedUser?.name ?? "Employee"}
                />
                <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#DFE7EF] bg-[#F7F9FC] px-3.5 py-2 text-[11px] font-medium text-[#53697D]">
                  <div className="flex items-center gap-4">
                    <span className="inline-flex items-center gap-1.5">
                      <span className="h-2.5 w-2.5 rounded-full bg-[#142E43]" /> Start
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <span className="h-2.5 w-2.5 rounded-full bg-[#F28C28]" /> Stop
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <span className="h-2.5 w-2.5 rounded-full bg-[#279B70]" /> Live latest
                    </span>
                  </div>
                  <span className="tabular-nums">
                    {points.length} real GPS point{points.length === 1 ? "" : "s"} plotted
                  </span>
                </div>
              </div>
            )}

            {latestPoint && (
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-[12px] border border-[#BEE5D6] bg-[#E9F7F1] px-4 py-3 text-xs text-[#1E7E5A]">
                <div>
                  <p className="font-semibold">Last successful GPS capture</p>
                  <p className="mt-0.5 font-mono text-[11px] text-[#142E43] tabular-nums">
                    {latestPoint.lat.toFixed(6)}, {latestPoint.lng.toFixed(6)} ·{" "}
                    {sourceBadgeLabel(latestPoint.source)} ({latestPoint.mode})
                  </p>
                </div>
                <span className="font-semibold tabular-nums">
                  {formatClockSeconds(latestPoint.capturedAt)}
                </span>
              </div>
            )}
          </CardContent>
        </Card>

        {/* Timeline Rail Inspector */}
        <Card>
          <CardHeader className="border-b border-[#DFE7EF] pb-4">
            <div className="flex items-center justify-between gap-2">
              <CardTitle className="text-base">Day timeline</CardTitle>
              {selectedSegmentId && (
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  className="h-7 px-2 text-xs text-[#F28C28] hover:bg-[#FEF3E7] hover:text-[#B86214]"
                  onClick={() => setSelectedSegmentId(null)}
                >
                  Show all
                </Button>
              )}
            </div>
            <CardDescription className="text-xs">
              {segments.length === 0
                ? "No stops or travel legs recorded."
                : `${summary.stopCount} stop${summary.stopCount === 1 ? "" : "s"} · ${summary.moveCount} leg${summary.moveCount === 1 ? "" : "s"} · click to focus map`}
            </CardDescription>
          </CardHeader>
          <CardContent className="max-h-[500px] overflow-y-auto p-4 sm:p-5">
            {segments.length === 0 ? (
              <div className="rounded-[12px] border border-dashed border-[#D5E0EA] bg-[#F7F9FC] px-4 py-10 text-center text-xs text-[#53697D]">
                <MapPin className="mx-auto mb-2 h-5 w-5" />
                No GPS timeline recorded on {selectedDate}.
              </div>
            ) : (
              <ol className="relative space-y-2.5 border-l-2 border-[#DFE7EF] pl-4">
                {segments.map((seg: TimelineSegment) => {
                  const isStop = seg.kind === "stop";
                  const isSelected = seg.id === selectedSegmentId;
                  return (
                    <li key={seg.id} className="relative">
                      <span
                        className={`absolute -left-[23px] top-3.5 flex h-3.5 w-3.5 items-center justify-center rounded-full border-2 border-white shadow-xs ${
                          isStop ? "bg-[#F28C28]" : "bg-[#279B70]"
                        }`}
                      />
                      <button
                        type="button"
                        onClick={() =>
                          setSelectedSegmentId((prev) => (prev === seg.id ? null : seg.id))
                        }
                        className={`w-full rounded-[12px] border px-3.5 py-3 text-left transition cursor-pointer ${
                          isSelected
                            ? isStop
                              ? "border-[#F28C28] bg-[#FEF3E7] ring-1 ring-[#F28C28]/40"
                              : "border-[#279B70] bg-[#E9F7F1] ring-1 ring-[#279B70]/40"
                            : "border-[#DFE7EF] bg-white hover:bg-[#F7F9FC]"
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span
                            className={`inline-flex items-center gap-1.5 text-xs font-semibold ${
                              isStop ? "text-[#B86214]" : "text-[#1E7E5A]"
                            }`}
                          >
                            {isStop ? (
                              <StopCircle className="h-3.5 w-3.5" />
                            ) : (
                              <Route className="h-3.5 w-3.5" />
                            )}
                            {isStop ? "Stopped" : "Moving"}
                          </span>
                          <span className="rounded-full bg-white/80 px-2 py-0.5 text-[10px] font-semibold text-[#142E43] tabular-nums ring-1 ring-[#DFE7EF]">
                            {formatDuration(seg.durationMinutes)}
                          </span>
                        </div>
                        <div className="mt-1.5 flex items-center gap-1.5 text-[11px] font-medium text-[#53697D] tabular-nums">
                          <Clock3 className="h-3 w-3" />
                          {formatClock(seg.startAt)} – {formatClock(seg.endAt)}
                        </div>
                        <div className="mt-2 flex flex-wrap items-center justify-between gap-1 border-t border-[#DFE7EF]/70 pt-2 text-[11px] text-[#53697D]">
                          {isStop ? (
                            <span className="font-mono text-[10px] text-[#142E43]">
                              {seg.centerLat.toFixed(5)}, {seg.centerLng.toFixed(5)}
                            </span>
                          ) : (
                            <span className="font-medium text-[#142E43] tabular-nums">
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
      </div>

      {/* Expandable Raw GPS Log */}
      <Card>
        <CardHeader className="flex-row flex-wrap items-center justify-between gap-2 space-y-0 pb-3">
          <div>
            <CardTitle className="text-base">Raw GPS log ({points.length})</CardTitle>
            <CardDescription className="text-xs">
              Every coordinate saved to MongoDB for {selectedDate}.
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
              <p className="rounded-[12px] border border-dashed border-[#D5E0EA] bg-[#F7F9FC] px-4 py-6 text-center text-xs text-[#53697D]">
                No raw GPS points recorded on {selectedDate}.
              </p>
            ) : (
              <ol className="space-y-1.5">
                {[...points].reverse().map((pt) => (
                  <li
                    key={pt.id}
                    className="flex flex-wrap items-center justify-between gap-2 rounded-[10px] border border-[#DFE7EF] bg-[#F7F9FC]/60 px-3.5 py-2 text-xs"
                  >
                    <div className="flex items-center gap-2">
                      <Navigation className="h-3.5 w-3.5 text-[#279B70]" />
                      <span className="font-mono text-[#142E43] tabular-nums">
                        {pt.lat.toFixed(6)}, {pt.lng.toFixed(6)}
                      </span>
                      <Badge variant="info" className="text-[10px]">
                        {sourceBadgeLabel(pt.source)}
                      </Badge>
                      {pt.accuracyMeters !== null && (
                        <span className="text-[#53697D] tabular-nums">
                          ±{Math.round(pt.accuracyMeters)}m
                        </span>
                      )}
                    </div>
                    <div className="flex items-center gap-3">
                      <a
                        href={mapUrl(pt.lat, pt.lng)}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#142E43] hover:text-[#F28C28]"
                      >
                        Map <ExternalLink className="h-3 w-3" />
                      </a>
                      <span className="text-[#53697D] tabular-nums">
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
