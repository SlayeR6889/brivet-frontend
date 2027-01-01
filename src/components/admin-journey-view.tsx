"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import dynamic from "next/dynamic";
import {
  AlertTriangle,
  CheckCircle2,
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
import { getInitials } from "@/components/admin/format";
import { StatusBadge } from "@/components/status-badge";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { BrivetSpinner } from "@/components/ui/loader";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  fetchLocationTimeline,
  type DemoLocationPoint,
  type DemoState,
  type LocationTimelineResponse,
  type TimelineSegment,
} from "@/lib/demo-api";
import { filterRoutePoints, haversineKm } from "@/lib/route-filter";

const LiveRouteMap = dynamic(() => import("@/components/live-route-map"), {
  ssr: false,
  loading: () => (
    <div className="flex h-[380px] items-center justify-center rounded-[12px] border border-[#DFE7EF] bg-[#F7F9FC] text-xs text-[#53697D]">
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
    return new Date(iso).toLocaleTimeString("en-IN", {
      hour: "2-digit",
      minute: "2-digit",
      timeZone: "Asia/Kolkata",
    });
  } catch {
    return iso;
  }
}

function formatClockSeconds(iso: string): string {
  try {
    return new Date(iso).toLocaleTimeString("en-IN", {
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
      timeZone: "Asia/Kolkata",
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

function minutesSince(iso: string | null): number | null {
  if (!iso) return null;
  const ms = Date.parse(iso);
  if (Number.isNaN(ms)) return null;
  return Math.max(0, Math.round((Date.now() - ms) / 60000));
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
  const [showRouteTimeline, setShowRouteTimeline] = useState(false);
  const [autoRefresh, setAutoRefresh] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [timelineLoading, setTimelineLoading] = useState(false);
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

  const loadTimeline = useCallback(
    async (showSpinner = false) => {
      if (!selectedUserId) return;
      if (showSpinner) setTimelineLoading(true);
      const res = await fetchLocationTimeline(selectedUserId, selectedDate);
      if (!res.ok) {
        setTimelineError(res.message);
        if (showSpinner) setTimelineLoading(false);
        return;
      }
      setTimelineError(null);
      setTimelineData(res.data);
      if (showSpinner) setTimelineLoading(false);
    },
    [selectedUserId, selectedDate],
  );

  useEffect(() => {
    setSelectedSegmentId(null);
    void loadTimeline(true);
  }, [loadTimeline]);

  useEffect(() => {
    if (!autoRefresh) return;
    const timer = setInterval(() => {
      void loadTimeline(false);
    }, 5_000);
    return () => clearInterval(timer);
  }, [autoRefresh, loadTimeline]);

  const handleManualRefresh = async () => {
    setRefreshing(true);
    await Promise.all([loadTimeline(true), onRefresh()]);
    setRefreshing(false);
  };

  const selectedUser = employees.find((e) => e.id === selectedUserId) ?? null;
  const isToday = selectedDate === todayLocalIso();

  const onDutyUserIds = useMemo(() => {
    const today = todayLocalIso();
    return new Set(
      demoState.attendance
        .filter((a) => a.checkOutAt === null && a.date === today)
        .map((a) => a.userId),
    );
  }, [demoState.attendance]);

  const isOnDuty = selectedUserId ? onDutyUserIds.has(selectedUserId) : false;

  const points = useMemo(() => timelineData?.points ?? [], [timelineData?.points]);
  const segments = useMemo(() => timelineData?.segments ?? [], [timelineData?.segments]);
  const filteredPoints = useMemo(() => filterRoutePoints(points), [points]);
  const filteredOutCount = Math.max(0, points.length - filteredPoints.length);

  const filteredDistanceKm = useMemo(() => {
    let total = 0;
    for (let i = 1; i < filteredPoints.length; i++) {
      const prev = filteredPoints[i - 1];
      const curr = filteredPoints[i];
      if (prev && curr) total += haversineKm(prev, curr);
    }
    return total;
  }, [filteredPoints]);

  const summary = timelineData?.summary ?? {
    totalPoints: 0,
    totalDistanceKm: 0,
    movingMinutes: 0,
    stoppedMinutes: 0,
    stopCount: 0,
    moveCount: 0,
  };

  const displayDistanceKm =
    filteredOutCount > 0 ? filteredDistanceKm : summary.totalDistanceKm || filteredDistanceKm;

  const startPoint = filteredPoints[0] ?? points[0] ?? null;
  const latestPoint =
    filteredPoints[filteredPoints.length - 1] ?? points[points.length - 1] ?? null;
  const latestAgeMin = minutesSince(latestPoint?.capturedAt ?? null);
  const isLiveCapture = isToday && isOnDuty && latestAgeMin !== null && latestAgeMin <= 5;

  // Build latest capture row per employee from demoState.locations
  const latestCaptureRows = useMemo(() => {
    const byUser = new Map<string, DemoLocationPoint>();
    for (const loc of demoState.locations) {
      const prev = byUser.get(loc.userId);
      if (!prev || Date.parse(loc.capturedAt) > Date.parse(prev.capturedAt)) {
        byUser.set(loc.userId, loc);
      }
    }
    return employees.map((emp) => ({
      employee: emp,
      latest: byUser.get(emp.id) ?? null,
      onDuty: onDutyUserIds.has(emp.id),
    }));
  }, [demoState.locations, employees, onDutyUserIds]);

  return (
    <div className="space-y-5">
      {/* Compact Filter Bar Card */}
      <Card className="rounded-[16px] border-[#DFE7EF] bg-white">
        <CardContent className="flex flex-wrap items-end justify-between gap-4 p-5">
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
                  <ChevronLeft className="h-4 w-4" aria-hidden="true" />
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
                  <ChevronRight className="h-4 w-4" aria-hidden="true" />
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
              <RefreshCw className={refreshing ? "animate-spin" : ""} aria-hidden="true" />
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

      {/* Main 2-Column Layout: Map (~68%) + Selected Employee Inspector (~32%) */}
      <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_360px]">
        {/* Left Card: Latest recorded employee locations */}
        <Card className="rounded-[16px] border-[#DFE7EF] bg-white">
          <CardHeader className="flex-row flex-wrap items-center justify-between gap-2 space-y-0 p-5 pb-3">
            <div className="space-y-0.5">
              <CardTitle className="font-[family-name:var(--font-manrope)] text-base font-bold text-[#142E43]">
                Latest recorded employee locations
              </CardTitle>
              <CardDescription className="text-xs text-[#53697D]">
                {selectedUser?.name ?? "Employee"} · {selectedDate}
              </CardDescription>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {timelineLoading && (
                <span className="inline-flex items-center gap-1.5 rounded-full border border-[#DFE7EF] bg-[#F7F9FC] px-2.5 py-1 text-[11px] font-semibold text-[#53697D]">
                  <BrivetSpinner size="sm" variant="orange" label="Loading route" />
                  Updating...
                </span>
              )}
              {filteredOutCount > 0 && (
                <span className="inline-flex items-center rounded-full border border-[#F5D3A8] bg-[#FEF3E7] px-2.5 py-1 text-[11px] font-semibold text-[#B86214] tabular-nums">
                  {filteredOutCount} spike{filteredOutCount === 1 ? "" : "s"} filtered
                </span>
              )}
              {segments.length > 0 && (
                <Button
                  type="button"
                  variant={showRouteTimeline ? "navy" : "outline"}
                  size="sm"
                  onClick={() => setShowRouteTimeline((prev) => !prev)}
                >
                  <Route className="h-3.5 w-3.5" aria-hidden="true" />
                  {showRouteTimeline ? "Hide route" : "View route"}
                </Button>
              )}
              {startPoint && (
                <Button asChild variant="outline" size="sm">
                  <a href={mapUrl(startPoint.lat, startPoint.lng)} target="_blank" rel="noreferrer">
                    Start pin <ExternalLink aria-hidden="true" />
                  </a>
                </Button>
              )}
            </div>
          </CardHeader>
          <CardContent
            className={`space-y-3 p-5 pt-0 transition-opacity ${timelineLoading ? "opacity-60" : "opacity-100"}`}
          >
            {points.length === 0 ? (
              <div className="flex h-[380px] flex-col items-center justify-center rounded-[12px] border border-dashed border-[#D5E0EA] bg-[#F7F9FC] px-4 text-center text-xs text-[#53697D]">
                <MapPin className="mb-2 h-6 w-6 text-[#53697D]" aria-hidden="true" />
                <p className="font-semibold text-[#142E43]">
                  No GPS trail saved for {selectedDate}
                </p>
                <p className="mt-1">
                  Start duty tracking in the Brivet Android APK to record points.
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
                <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#DFE7EF] bg-[#F7F9FC] px-3.5 py-2.5 text-[11px] font-medium text-[#53697D]">
                  <div className="flex flex-wrap items-center gap-4">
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
                    Estimated distance connects filtered recorded points
                  </span>
                </div>
              </div>
            )}

            {showRouteTimeline && segments.length > 0 && (
              <div className="rounded-[12px] border border-[#DFE7EF] bg-[#F7F9FC]/60 p-4">
                <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <p className="font-[family-name:var(--font-manrope)] text-sm font-bold text-[#142E43]">
                      Day timeline
                    </p>
                    <p className="text-[11px] text-[#53697D]">
                      {summary.stopCount} stop{summary.stopCount === 1 ? "" : "s"} ·{" "}
                      {summary.moveCount} leg{summary.moveCount === 1 ? "" : "s"} · click to focus
                      map
                    </p>
                  </div>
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
                <ol className="relative max-h-[260px] space-y-2 overflow-y-auto border-l-2 border-[#DFE7EF] pl-4 pr-1">
                  {segments.map((seg: TimelineSegment) => {
                    const isStop = seg.kind === "stop";
                    const isSelected = seg.id === selectedSegmentId;
                    return (
                      <li key={seg.id} className="relative">
                        <span
                          className={`absolute -left-[23px] top-3 flex h-3 w-3 items-center justify-center rounded-full border-2 border-white ${
                            isStop ? "bg-[#F28C28]" : "bg-[#279B70]"
                          }`}
                        />
                        <button
                          type="button"
                          onClick={() =>
                            setSelectedSegmentId((prev) => (prev === seg.id ? null : seg.id))
                          }
                          className={`w-full cursor-pointer rounded-[10px] border px-3 py-2 text-left transition ${
                            isSelected
                              ? isStop
                                ? "border-[#F28C28] bg-[#FEF3E7]"
                                : "border-[#279B70] bg-[#E9F7F1]"
                              : "border-[#DFE7EF] bg-white hover:bg-[#F7F9FC]"
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2 text-xs font-semibold">
                            <span
                              className={`inline-flex items-center gap-1 ${
                                isStop ? "text-[#B86214]" : "text-[#1E7E5A]"
                              }`}
                            >
                              {isStop ? (
                                <StopCircle className="h-3.5 w-3.5" aria-hidden="true" />
                              ) : (
                                <Route className="h-3.5 w-3.5" aria-hidden="true" />
                              )}
                              {isStop ? "Stopped" : "Moving"}
                            </span>
                            <span className="text-[10px] text-[#53697D] tabular-nums">
                              {formatDuration(seg.durationMinutes)}
                            </span>
                          </div>
                          <div className="mt-1 flex items-center gap-1 text-[10px] text-[#53697D] tabular-nums">
                            <Clock3 className="h-3 w-3" aria-hidden="true" />
                            {formatClock(seg.startAt)} – {formatClock(seg.endAt)}
                          </div>
                        </button>
                      </li>
                    );
                  })}
                </ol>
              </div>
            )}
          </CardContent>
        </Card>

        {/* Right Card: Selected Employee Inspector */}
        <div className="space-y-5">
          <Card className="rounded-[16px] border-[#DFE7EF] bg-white">
            <CardContent className="space-y-4 p-5">
              <div className="flex items-start justify-between gap-3">
                <div className="flex min-w-0 items-center gap-3">
                  <Avatar className="h-11 w-11 shrink-0 border border-[#DFE7EF] bg-[#142E43] text-white">
                    <AvatarFallback className="bg-[#142E43] text-xs font-bold text-white">
                      {getInitials(selectedUser?.name ?? "EM")}
                    </AvatarFallback>
                  </Avatar>
                  <div className="min-w-0">
                    <h2 className="truncate font-[family-name:var(--font-manrope)] text-base font-bold text-[#142E43]">
                      {selectedUser?.name ?? "No employee selected"}
                    </h2>
                    <p className="truncate text-xs text-[#53697D]">
                      {selectedUser?.employeeCode ?? "—"} ·{" "}
                      {selectedUser?.territoryLabel ?? "No territory"}
                    </p>
                  </div>
                </div>
                <StatusBadge status={isOnDuty ? "On Duty" : "Off Duty"} />
              </div>

              <div className="divide-y divide-[#DFE7EF] rounded-[12px] border border-[#DFE7EF] bg-[#F7F9FC]/60 px-3.5 text-xs">
                <div className="flex items-center justify-between gap-2 py-2.5">
                  <span className="text-[#53697D]">Latest capture</span>
                  <span className="font-semibold text-[#142E43] tabular-nums">
                    {latestPoint ? formatClockSeconds(latestPoint.capturedAt) : "No capture"}
                  </span>
                </div>
                <div className="flex items-center justify-between gap-2 py-2.5">
                  <span className="text-[#53697D]">Accuracy</span>
                  <span className="font-semibold text-[#142E43] tabular-nums">
                    {latestPoint?.accuracyMeters !== null &&
                    latestPoint?.accuracyMeters !== undefined
                      ? `±${Math.round(latestPoint.accuracyMeters)} m`
                      : "Not reported"}
                  </span>
                </div>
                <div className="flex items-center justify-between gap-2 py-2.5">
                  <span className="text-[#53697D]">Coordinates</span>
                  <span className="font-mono text-[11px] font-semibold text-[#142E43] tabular-nums">
                    {latestPoint
                      ? `${latestPoint.lat.toFixed(5)}, ${latestPoint.lng.toFixed(5)}`
                      : "—"}
                  </span>
                </div>
                <div className="flex items-center justify-between gap-2 py-2.5">
                  <span className="text-[#53697D]">Distance (est.)</span>
                  <span className="font-semibold text-[#142E43] tabular-nums">
                    {displayDistanceKm.toFixed(2)} km
                  </span>
                </div>
                <div className="flex items-center justify-between gap-2 py-2.5">
                  <span className="text-[#53697D]">Filtered points</span>
                  <span className="font-semibold text-[#142E43] tabular-nums">
                    {filteredPoints.length} of {points.length}
                    {filteredOutCount > 0 ? ` (${filteredOutCount} dropped)` : ""}
                  </span>
                </div>
                <div className="flex items-center justify-between gap-2 py-2.5">
                  <span className="text-[#53697D]">Duty status</span>
                  <span className="font-semibold text-[#142E43]">
                    {isOnDuty ? "On duty" : "Off duty"}
                  </span>
                </div>
              </div>

              <div className="space-y-2">
                {latestPoint ? (
                  <Button
                    asChild
                    className="h-11 w-full rounded-[12px] bg-[#F28C28] font-semibold text-white hover:bg-[#DD7A19]"
                  >
                    <a
                      href={mapUrl(latestPoint.lat, latestPoint.lng)}
                      target="_blank"
                      rel="noreferrer"
                    >
                      Open in Maps <ExternalLink aria-hidden="true" />
                    </a>
                  </Button>
                ) : (
                  <Button
                    type="button"
                    disabled
                    className="h-11 w-full rounded-[12px] bg-[#F28C28] font-semibold text-white"
                  >
                    Open in Maps
                  </Button>
                )}

                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setShowRawPings((prev) => !prev)}
                  className="h-10 w-full rounded-[12px] border-[#D5E0EA] font-semibold text-[#142E43]"
                >
                  {showRawPings ? "Hide raw GPS log" : "View raw GPS log"}
                </Button>
              </div>

              {isLiveCapture ? (
                <div className="flex items-start gap-2.5 rounded-[12px] border border-[#BEE5D6] bg-[#E9F7F1] p-3 text-xs text-[#1E7E5A]">
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                  <div>
                    <p className="font-semibold">Recent capture received</p>
                    <p className="mt-0.5 text-[11px] leading-relaxed">
                      Last recorded fix arrived{" "}
                      {latestAgeMin === 0 ? "just now" : `${latestAgeMin} min ago`} from{" "}
                      {latestPoint ? sourceBadgeLabel(latestPoint.source) : "device"}.
                    </p>
                  </div>
                </div>
              ) : (
                <div className="flex items-start gap-2.5 rounded-[12px] border border-[#F5D3A8] bg-[#FEF3E7] p-3 text-xs text-[#B86214]">
                  <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                  <div>
                    <p className="font-semibold">
                      {latestPoint ? "Last-known capture shown" : "No capture recorded"}
                    </p>
                    <p className="mt-0.5 text-[11px] leading-relaxed">
                      {latestPoint
                        ? `Showing the last saved GPS point (${formatClockSeconds(latestPoint.capturedAt)} IST). Continuous tracking only runs while on duty.`
                        : "Waiting for the first valid GPS fix on this date."}
                    </p>
                  </div>
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      </div>

      {/* Bottom Full-Width Card: Latest capture list */}
      <Card className="rounded-[16px] border-[#DFE7EF] bg-white">
        <CardHeader className="p-5 pb-3">
          <CardTitle className="font-[family-name:var(--font-manrope)] text-base font-bold text-[#142E43]">
            Latest capture list
          </CardTitle>
          <CardDescription className="text-xs text-[#53697D]">
            Most recent saved GPS coordinate for each employee.
          </CardDescription>
        </CardHeader>
        <CardContent className="p-0">
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow className="border-[#DFE7EF] bg-[#F7F9FC]/70 hover:bg-[#F7F9FC]/70">
                  <TableHead className="pl-5 text-[11px] font-semibold uppercase text-[#53697D]">
                    Employee
                  </TableHead>
                  <TableHead className="text-[11px] font-semibold uppercase text-[#53697D]">
                    Location / Coordinates
                  </TableHead>
                  <TableHead className="text-[11px] font-semibold uppercase text-[#53697D]">
                    Captured at
                  </TableHead>
                  <TableHead className="text-[11px] font-semibold uppercase text-[#53697D]">
                    Accuracy
                  </TableHead>
                  <TableHead className="text-[11px] font-semibold uppercase text-[#53697D]">
                    Source
                  </TableHead>
                  <TableHead className="text-[11px] font-semibold uppercase text-[#53697D]">
                    Status
                  </TableHead>
                  <TableHead className="pr-5 text-right text-[11px] font-semibold uppercase text-[#53697D]">
                    Action
                  </TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {latestCaptureRows.map(({ employee, latest, onDuty }) => {
                  const isSelectedRow = employee.id === selectedUserId;
                  return (
                    <TableRow
                      key={employee.id}
                      className={
                        isSelectedRow
                          ? "border-[#DFE7EF] bg-[#FEF3E7]/40"
                          : "border-[#DFE7EF] hover:bg-[#F7F9FC]"
                      }
                    >
                      <TableCell className="pl-5 font-semibold text-[#142E43]">
                        <div>
                          <p className="text-xs font-bold">{employee.name}</p>
                          <p className="text-[11px] font-normal text-[#53697D]">
                            {employee.employeeCode ?? employee.territoryLabel}
                          </p>
                        </div>
                      </TableCell>
                      <TableCell className="font-mono text-xs text-[#142E43] tabular-nums">
                        {latest ? `${latest.lat.toFixed(5)}, ${latest.lng.toFixed(5)}` : "—"}
                      </TableCell>
                      <TableCell className="text-xs text-[#53697D] tabular-nums">
                        {latest ? formatClockSeconds(latest.capturedAt) : "No fix"}
                      </TableCell>
                      <TableCell className="text-xs text-[#142E43] tabular-nums">
                        {latest?.accuracyMeters !== null && latest?.accuracyMeters !== undefined
                          ? `±${Math.round(latest.accuracyMeters)} m`
                          : "—"}
                      </TableCell>
                      <TableCell>
                        {latest ? (
                          <Badge variant="info" className="text-[10px]">
                            {sourceBadgeLabel(latest.source)}
                          </Badge>
                        ) : (
                          <span className="text-xs text-[#53697D]">—</span>
                        )}
                      </TableCell>
                      <TableCell>
                        <StatusBadge status={onDuty ? "On Duty" : "Off Duty"} />
                      </TableCell>
                      <TableCell className="pr-5 text-right">
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          onClick={() => setSelectedUserId(employee.id)}
                          className="h-8 px-2.5 text-xs font-semibold text-[#F28C28] hover:bg-[#FEF3E7] hover:text-[#B86214]"
                        >
                          Inspect <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
                        </Button>
                      </TableCell>
                    </TableRow>
                  );
                })}
                {latestCaptureRows.length === 0 && (
                  <TableRow>
                    <TableCell colSpan={7} className="py-8 text-center text-xs text-[#53697D]">
                      No employees found.
                    </TableCell>
                  </TableRow>
                )}
              </TableBody>
            </Table>
          </div>
        </CardContent>
      </Card>

      {/* Expandable Raw GPS Log */}
      <Card className="rounded-[16px] border-[#DFE7EF] bg-white">
        <CardHeader className="flex-row flex-wrap items-center justify-between gap-2 space-y-0 p-5 pb-3">
          <div>
            <CardTitle className="font-[family-name:var(--font-manrope)] text-base font-bold text-[#142E43]">
              Raw GPS log ({points.length})
            </CardTitle>
            <CardDescription className="text-xs text-[#53697D]">
              All unfiltered coordinates saved for {selectedDate} (spike filtering applies only to
              the map path and estimated distance).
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
          <CardContent className="max-h-80 overflow-y-auto p-5 pt-0">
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
                      <Navigation className="h-3.5 w-3.5 text-[#279B70]" aria-hidden="true" />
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
                        Map <ExternalLink className="h-3 w-3" aria-hidden="true" />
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
