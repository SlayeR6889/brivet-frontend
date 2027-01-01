"use client";

import { useEffect, useMemo, useState } from "react";
import dynamic from "next/dynamic";
import {
  AlertTriangle,
  BatteryCharging,
  CalendarDays,
  CheckCircle2,
  ChevronRight,
  ClipboardPlus,
  Clock3,
  ExternalLink,
  Loader2,
  MapPin,
  Minus,
  Navigation,
  PackagePlus,
  PauseCircle,
  Play,
  Plus,
  RefreshCw,
  Shield,
  ShoppingCart,
  Trash2,
} from "lucide-react";
import {
  formatDateTime,
  formatInr,
  formatTime,
  getInitials,
  todayLocalDate,
} from "@/components/admin/format";
import { BackendStatus } from "@/components/backend-status";
import {
  EmployeeBackHeader,
  EmployeeBottomNav,
  EmployeeHomeHeader,
  HeroPill,
  NavyHeroCard,
  StatusCallout,
  type EmployeeNavTab,
} from "@/components/employee/employee-ui";
import { EmployeeVisitFlow } from "@/components/employee-visit-flow";
import { useGpsTracker } from "@/components/gps-provider";
import { StatusBadge } from "@/components/status-badge";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  postOrder,
  type DemoAttendance,
  type DemoLocationPoint,
  type DemoOrder,
  type DemoState,
  type DemoUser,
  type QueuedOperation,
} from "@/lib/demo-api";
import { filterRoutePoints, haversineKm } from "@/lib/route-filter";
import { cn } from "@/lib/utils";

const LiveRouteMap = dynamic(() => import("@/components/live-route-map"), {
  ssr: false,
  loading: () => (
    <div className="flex h-[240px] items-center justify-center rounded-[12px] border border-[#DFE7EF] bg-[#F7F9FC] text-xs text-[#53697D]">
      Loading route map...
    </div>
  ),
});

type EmployeeScreen =
  | "home"
  | "location_setup"
  | "history"
  | "gps_point"
  | "visit_flow"
  | "order_new"
  | "order_done"
  | "report"
  | "end_duty_confirm"
  | "shift_complete";

interface EmployeeAppProps {
  demoState: DemoState;
  activeEmployee: DemoUser;
  openShift: DemoAttendance | null;
  simulateOffline: boolean;
  offlineBanner: React.ReactNode;
  queue: QueuedOperation[];
  onToggleOffline: () => void;
  onLogout: () => void;
  onStartDuty: () => Promise<void>;
  onEndDuty: () => Promise<void>;
  onQueueOffline: (ops: QueuedOperation[]) => void;
  onRefresh: (message: string) => Promise<void>;
  headerTrailingSlot?: React.ReactNode;
}

function formatTimer(seconds: number): string {
  const safe = Math.max(0, Math.floor(seconds));
  const h = Math.floor(safe / 3600);
  const m = Math.floor((safe % 3600) / 60);
  const s = safe % 60;
  return [h, m, s].map((v) => String(v).padStart(2, "0")).join(":");
}

function formatDurationHm(seconds: number): string {
  const safe = Math.max(0, Math.floor(seconds));
  const h = Math.floor(safe / 3600);
  const m = Math.floor((safe % 3600) / 60);
  return `${String(h).padStart(2, "0")} h ${String(m).padStart(2, "0")} m`;
}

function formatClock(iso: string | null): string {
  if (!iso) return "—";
  try {
    return new Date(iso).toLocaleTimeString("en-IN", {
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
      hour12: true,
    });
  } catch {
    return iso;
  }
}

function RouteMiniPreview({ points }: { points: DemoLocationPoint[] }) {
  if (points.length === 0) {
    return (
      <div className="flex h-36 flex-col items-center justify-center rounded-[14px] border border-dashed border-[#CBD5E1] bg-[#F7F9FC] px-4 text-center text-xs text-[#53697D]">
        <MapPin className="mb-1.5 h-5 w-5 text-[#53697D]" aria-hidden="true" />
        No recorded GPS points yet for today.
      </div>
    );
  }
  const lats = points.map((p) => p.lat);
  const lngs = points.map((p) => p.lng);
  const minLat = Math.min(...lats);
  const maxLat = Math.max(...lats);
  const minLng = Math.min(...lngs);
  const maxLng = Math.max(...lngs);
  const spanLat = Math.max(0.0005, maxLat - minLat);
  const spanLng = Math.max(0.0005, maxLng - minLng);

  const coords = points.map((p) => {
    const x = 24 + ((p.lng - minLng) / spanLng) * 272;
    const y = 112 - ((p.lat - minLat) / spanLat) * 88;
    return { x, y, id: p.id };
  });
  const polyline = coords.map((c) => `${c.x.toFixed(1)},${c.y.toFixed(1)}`).join(" ");
  const last = coords[coords.length - 1];
  const first = coords[0];

  return (
    <div className="overflow-hidden rounded-[14px] border border-[#DFE7EF] bg-[#EEF3F8]">
      <svg viewBox="0 0 320 136" className="h-36 w-full" role="img" aria-label="Recorded route">
        <defs>
          <pattern id="brivet-grid" width="24" height="24" patternUnits="userSpaceOnUse">
            <path d="M 24 0 L 0 0 0 24" fill="none" stroke="#DCE5EE" strokeWidth="1" />
          </pattern>
        </defs>
        <rect width="320" height="136" fill="url(#brivet-grid)" />
        {coords.length > 1 && (
          <polyline
            points={polyline}
            fill="none"
            stroke="#142E43"
            strokeWidth="3"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        )}
        {first && (
          <circle cx={first.x} cy={first.y} r="5" fill="#279B70" stroke="white" strokeWidth="2" />
        )}
        {last && (
          <circle cx={last.x} cy={last.y} r="6" fill="#F28C28" stroke="white" strokeWidth="2" />
        )}
      </svg>
    </div>
  );
}

export function EmployeeApp({
  demoState,
  activeEmployee,
  openShift,
  simulateOffline,
  offlineBanner,
  queue,
  onToggleOffline,
  onLogout,
  onStartDuty,
  onEndDuty,
  onQueueOffline,
  onRefresh,
  headerTrailingSlot,
}: EmployeeAppProps) {
  const gps = useGpsTracker();
  const [screen, setScreen] = useState<EmployeeScreen>("home");
  const [selectedPoint, setSelectedPoint] = useState<DemoLocationPoint | null>(null);
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [dutyBusy, setDutyBusy] = useState(false);
  const [completedShiftSummary, setCompletedShiftSummary] = useState<{
    startedAt: string;
    endedAt: string;
    durationSeconds: number;
    gpsCount: number;
    visitCount: number;
    orderCount: number;
  } | null>(null);

  // Standalone order screen state (strictly assigned distributors only)
  const [orderOutlet, setOrderOutlet] = useState("");
  const [orderLicense, setOrderLicense] = useState("");
  const [orderDistributorKey, setOrderDistributorKey] = useState("");
  const [orderLines, setOrderLines] = useState<Array<{ productId: string; quantity: number }>>(
    () => (demoState.products[0] ? [{ productId: demoState.products[0].id, quantity: 1 }] : []),
  );
  const [orderError, setOrderError] = useState<string | null>(null);
  const [orderSubmitting, setOrderSubmitting] = useState(false);
  const [placedOrder, setPlacedOrder] = useState<DemoOrder | null>(null);

  useEffect(() => {
    if (!openShift) return;
    const t = setInterval(() => setNowMs(Date.now()), 1000);
    return () => clearInterval(t);
  }, [openShift]);

  const today = useMemo(() => todayLocalDate(), []);
  const myVisits = useMemo(
    () => demoState.visits.filter((v) => v.userId === activeEmployee.id),
    [demoState.visits, activeEmployee.id],
  );
  const myOrders = useMemo(
    () => demoState.orders.filter((o) => o.userId === activeEmployee.id),
    [demoState.orders, activeEmployee.id],
  );
  const myPoints = useMemo(
    () =>
      [...demoState.locations]
        .filter((l) => l.userId === activeEmployee.id)
        .sort((a, b) => new Date(a.capturedAt).getTime() - new Date(b.capturedAt).getTime()),
    [demoState.locations, activeEmployee.id],
  );
  const todayPoints = useMemo(
    () => myPoints.filter((p) => p.capturedAt.startsWith(today)),
    [myPoints, today],
  );
  const myAttendance = useMemo(
    () => demoState.attendance.filter((a) => a.userId === activeEmployee.id),
    [demoState.attendance, activeEmployee.id],
  );

  const shiftElapsedSeconds = useMemo(() => {
    if (!openShift) return 0;
    return Math.max(0, Math.floor((nowMs - new Date(openShift.checkInAt).getTime()) / 1000));
  }, [nowMs, openShift]);

  const estimatedDistanceKm = useMemo(() => {
    const pts = filterRoutePoints(todayPoints.length > 0 ? todayPoints : myPoints);
    let total = 0;
    for (let i = 1; i < pts.length; i++) {
      const prev = pts[i - 1];
      const curr = pts[i];
      if (prev && curr) total += haversineKm(prev, curr);
    }
    return total;
  }, [myPoints, todayPoints]);

  const totalDutySecondsToday = useMemo(() => {
    let sec = shiftElapsedSeconds;
    for (const row of myAttendance) {
      if (row.date === today && row.checkOutAt) {
        sec += Math.max(
          0,
          Math.floor(
            (new Date(row.checkOutAt).getTime() - new Date(row.checkInAt).getTime()) / 1000,
          ),
        );
      }
    }
    return sec;
  }, [myAttendance, shiftElapsedSeconds, today]);

  const assignedDistributorOptions = useMemo(() => {
    const assignedRaw = [
      ...(activeEmployee.assignedDistributors ?? []),
      ...(activeEmployee.assignedDistributor ? [activeEmployee.assignedDistributor] : []),
    ]
      .map((v) => v.trim())
      .filter(Boolean);
    if (assignedRaw.length === 0) return [];
    const lower = new Set(assignedRaw.map((v) => v.toLowerCase()));
    const matched = demoState.distributors.filter(
      (d) =>
        lower.has(d.id.toLowerCase()) ||
        lower.has(d.name.trim().toLowerCase()) ||
        lower.has(d.code.trim().toLowerCase()),
    );
    if (matched.length > 0) return matched.map((d) => ({ id: d.id, name: d.name }));
    return Array.from(new Set(assignedRaw)).map((name) => ({ id: name, name }));
  }, [
    activeEmployee.assignedDistributor,
    activeEmployee.assignedDistributors,
    demoState.distributors,
  ]);

  const effectiveOrderDistributor = useMemo(() => {
    if (orderDistributorKey) {
      return (
        assignedDistributorOptions.find((d) => d.id === orderDistributorKey) ??
        assignedDistributorOptions[0] ??
        null
      );
    }
    return assignedDistributorOptions[0] ?? null;
  }, [assignedDistributorOptions, orderDistributorKey]);

  const validOrderLines = useMemo(
    () =>
      orderLines
        .filter((l) => l.productId && l.quantity > 0)
        .map((l) => {
          const product = demoState.products.find((p) => p.id === l.productId);
          const unitPrice = product?.unitPrice ?? 0;
          return {
            ...l,
            productName: product?.name ?? "Medicine",
            unitPrice,
            lineTotal: unitPrice * l.quantity,
          };
        }),
    [demoState.products, orderLines],
  );

  const orderTotal = useMemo(
    () => validOrderLines.reduce((sum, l) => sum + l.lineTotal, 0),
    [validOrderLines],
  );

  const navTab: EmployeeNavTab =
    screen === "history" || screen === "gps_point"
      ? "history"
      : screen === "report"
        ? "report"
        : "home";

  const handleConfirmStartDuty = async () => {
    setDutyBusy(true);
    await onStartDuty();
    setDutyBusy(false);
  };

  const handleConfirmEndDuty = async () => {
    const startedAt = openShift?.checkInAt ?? new Date().toISOString();
    const endedAt = new Date().toISOString();
    const durationSeconds = shiftElapsedSeconds;
    setDutyBusy(true);
    await onEndDuty();
    setDutyBusy(false);
    setCompletedShiftSummary({
      startedAt,
      endedAt,
      durationSeconds,
      gpsCount: todayPoints.length,
      visitCount: myVisits.length,
      orderCount: myOrders.length,
    });
    setScreen("shift_complete");
  };

  const handleSubmitStandaloneOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    setOrderError(null);
    if (orderOutlet.trim().length < 2) {
      setOrderError("Enter the clinic or store name.");
      return;
    }
    if (orderLicense.trim().length < 3) {
      setOrderError("Enter the store license number.");
      return;
    }
    if (!effectiveOrderDistributor) {
      setOrderError("No distributor is assigned to your account. Contact your admin.");
      return;
    }
    if (validOrderLines.length === 0) {
      setOrderError("Add at least one medicine with quantity 1 or more.");
      return;
    }

    const payload = {
      outletName: orderOutlet.trim(),
      notes: "",
      licenseNumber: orderLicense.trim(),
      distributorId: effectiveOrderDistributor.id,
      distributorName: effectiveOrderDistributor.name,
      lines: validOrderLines.map((l) => ({ productId: l.productId, quantity: l.quantity })),
    };

    if (simulateOffline) {
      onQueueOffline([
        {
          id: `q-order-${Date.now()}`,
          type: "order",
          label: `Order: ${payload.outletName} (${formatInr(orderTotal)})`,
          queuedAt: new Date().toISOString(),
          payload: { ...payload, createdAt: new Date().toISOString() },
        },
      ]);
      setOrderOutlet("");
      setOrderLicense("");
      setScreen("home");
      return;
    }

    setOrderSubmitting(true);
    const res = await postOrder(payload);
    setOrderSubmitting(false);
    if (!res.ok) {
      setOrderError(res.message);
      return;
    }
    setPlacedOrder(res.data);
    setOrderOutlet("");
    setOrderLicense("");
    await onRefresh(`Order ${res.data.orderNumber} placed.`);
    setScreen("order_done");
  };

  const lastGpsLabel = gps.snapshot
    ? `${gps.snapshot.lat.toFixed(4)}, ${gps.snapshot.lng.toFixed(4)}`
    : "No GPS fix yet";

  const showBottomNav =
    screen === "home" || screen === "history" || screen === "report" || screen === "gps_point";

  return (
    <div className="min-h-screen bg-[#F7F9FC] text-[#142E43]">
      {/* Top Header */}
      {screen === "home" ? (
        <EmployeeHomeHeader
          simulateOffline={simulateOffline}
          onToggleOffline={onToggleOffline}
          onLogout={onLogout}
          trailingSlot={headerTrailingSlot}
        />
      ) : (
        <EmployeeBackHeader
          title={
            screen === "location_setup"
              ? "Location setup"
              : screen === "history"
                ? "Location history"
                : screen === "gps_point"
                  ? "Recorded GPS point"
                  : screen === "visit_flow"
                    ? "New clinic visit"
                    : screen === "order_new"
                      ? "New product order"
                      : screen === "order_done"
                        ? "Order confirmation"
                        : screen === "report"
                          ? "Daily report"
                          : screen === "end_duty_confirm"
                            ? "End duty"
                            : "Shift complete"
          }
          subtitle={
            screen === "history"
              ? `${today} · Recorded points`
              : screen === "report"
                ? `${activeEmployee.name} · ${today}`
                : screen === "visit_flow"
                  ? "Visit -> Order -> Review -> Photo proof"
                  : undefined
          }
          onBack={() =>
            setScreen(
              screen === "gps_point" ? "history" : screen === "order_done" ? "home" : "home",
            )
          }
        />
      )}
      {offlineBanner}

      <main
        className={cn(
          "mx-auto max-w-2xl space-y-4 px-4 pt-4",
          showBottomNav
            ? "pb-[max(6.5rem,calc(5.25rem+env(safe-area-inset-bottom)))]"
            : "pb-[max(2rem,env(safe-area-inset-bottom))]",
        )}
      >
        {/* 04 / 05 · HOME */}
        {screen === "home" && (
          <>
            {/* Compact Employee Profile Row */}
            <div className="flex items-center justify-between gap-3 rounded-[16px] border border-[#DFE7EF] bg-white px-3.5 py-3 shadow-[0_2px_10px_rgba(20,46,67,0.04)]">
              <div className="flex min-w-0 items-center gap-3">
                <Avatar className="h-10 w-10 shrink-0 bg-[#142E43] text-white">
                  <AvatarFallback className="bg-[#142E43] text-xs font-bold text-white">
                    {getInitials(activeEmployee.name)}
                  </AvatarFallback>
                </Avatar>
                <div className="min-w-0">
                  <p className="truncate font-[family-name:var(--font-manrope)] text-sm font-bold text-[#142E43]">
                    {activeEmployee.name}
                  </p>
                  <p className="truncate text-[11px] text-[#53697D]">
                    {activeEmployee.employeeCode ? `${activeEmployee.employeeCode} · ` : ""}
                    {activeEmployee.territoryLabel}
                  </p>
                </div>
              </div>
              <span className="inline-flex shrink-0 items-center gap-1 rounded-full border border-[#DFE7EF] bg-[#F7F9FC] px-2.5 py-1 text-[11px] font-medium text-[#53697D] tabular-nums">
                <CalendarDays className="h-3 w-3" aria-hidden="true" />
                {today}
              </span>
            </div>

            {/* Dark Navy Duty Hero Card */}
            <NavyHeroCard
              eyebrow="DUTY STATUS"
              icon={
                openShift ? (
                  <Clock3 className="h-5 w-5" aria-hidden="true" />
                ) : (
                  <Play className="h-5 w-5" aria-hidden="true" />
                )
              }
              iconTone={openShift ? "green" : "orange"}
              pill={
                <HeroPill
                  label={openShift ? "On duty" : "Off duty"}
                  tone={openShift ? "green" : "slate"}
                />
              }
              title={openShift ? formatTimer(shiftElapsedSeconds) : "Ready for duty"}
              subtitle={
                openShift
                  ? `Started at ${formatTime(openShift.checkInAt)} IST · Tap End duty when your shift finishes.`
                  : "Start your shift to record attendance and enable work-hours GPS tracking."
              }
            >
              {openShift ? (
                <Button
                  type="button"
                  disabled={dutyBusy}
                  onClick={() => setScreen("end_duty_confirm")}
                  className="h-[48px] w-full rounded-[12px] bg-white font-semibold text-[#142E43] hover:bg-[#F7F9FC]"
                >
                  <PauseCircle className="h-4 w-4" aria-hidden="true" />
                  End duty
                </Button>
              ) : (
                <Button
                  type="button"
                  disabled={dutyBusy}
                  onClick={() => void handleConfirmStartDuty()}
                  className="h-[48px] w-full rounded-[12px] bg-[#F28C28] font-semibold text-white hover:bg-[#DD7A19]"
                >
                  {dutyBusy ? (
                    <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                  ) : (
                    <Play className="h-4 w-4" aria-hidden="true" />
                  )}
                  Start duty
                </Button>
              )}
            </NavyHeroCard>

            {/* Background GPS Status Card */}
            <Card className="rounded-[16px] border-[#DFE7EF] bg-white shadow-[0_2px_10px_rgba(20,46,67,0.04)]">
              <CardContent className="space-y-3 p-4">
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2.5">
                    <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[10px] bg-[#EEF3F8] text-[#142E43]">
                      <Shield className="h-4 w-4" aria-hidden="true" />
                    </span>
                    <div>
                      <p className="text-sm font-bold text-[#142E43]">Background GPS</p>
                      <p className="text-[11px] text-[#53697D]">
                        {gps.isAndroid ? "Native Android foreground service" : "Browser PWA mode"}
                      </p>
                    </div>
                  </div>
                  <StatusBadge
                    status={gps.isTrackingActive ? "Live GPS" : gps.snapshot ? "Synced" : "Pending"}
                  />
                </div>

                <div className="grid grid-cols-2 gap-2 rounded-[12px] bg-[#F7F9FC] p-3 text-[11px]">
                  <div>
                    <p className="text-[#53697D]">Last GPS update</p>
                    <p className="mt-0.5 font-semibold text-[#142E43] tabular-nums">
                      {gps.snapshot ? formatClock(gps.snapshot.capturedAt) : "—"}
                    </p>
                  </div>
                  <div>
                    <p className="text-[#53697D]">
                      {gps.isAndroid && gps.nativeStatus ? "Queued / Uploaded" : "Last fix"}
                    </p>
                    <p className="mt-0.5 font-semibold text-[#142E43] tabular-nums">
                      {gps.isAndroid && gps.nativeStatus
                        ? `${gps.nativeStatus.queuedCount} · ${formatClock(gps.nativeStatus.lastUploadedAt)}`
                        : lastGpsLabel}
                    </p>
                  </div>
                </div>

                {gps.isAndroid && gps.nativeStatus && !gps.nativeStatus.hasBackgroundPermission && (
                  <StatusCallout
                    tone="amber"
                    icon={<AlertTriangle className="h-4 w-4" aria-hidden="true" />}
                    title="Location set to limited access"
                    description="Choose 'Allow all the time' so GPS stays active while minimized or screen is off."
                    action={
                      <button
                        type="button"
                        onClick={() => void gps.openLocationSettings()}
                        className="cursor-pointer font-semibold underline"
                      >
                        Open App Settings
                      </button>
                    }
                  />
                )}

                {gps.isAndroid &&
                  gps.nativeStatus &&
                  !gps.nativeStatus.batteryOptimizationIgnored && (
                    <Button
                      type="button"
                      variant="outline"
                      onClick={() => void gps.requestBatteryExemption()}
                      className="h-[46px] w-full rounded-[12px] border-[#F7D7B5] bg-[#FEF8F0] text-xs font-semibold text-[#B86214] hover:bg-[#FEF3E7]"
                    >
                      <BatteryCharging className="h-4 w-4" aria-hidden="true" />
                      Disable Battery Optimization (Unrestricted)
                    </Button>
                  )}

                {gps.error && (
                  <StatusCallout
                    tone="amber"
                    icon={<AlertTriangle className="h-4 w-4" aria-hidden="true" />}
                    title={gps.error}
                  />
                )}

                <div className="grid grid-cols-2 gap-2">
                  <Button
                    type="button"
                    disabled={gps.startingBg}
                    onClick={() => void gps.toggleBackgroundTracking()}
                    className={cn(
                      "h-[46px] rounded-[12px] text-xs font-semibold",
                      gps.isTrackingActive
                        ? "bg-[#C03535] text-white hover:bg-[#A52B2B]"
                        : "bg-[#142E43] text-white hover:bg-[#1E3F5B]",
                    )}
                  >
                    {gps.startingBg ? (
                      <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                    ) : (
                      <Shield className="h-4 w-4" aria-hidden="true" />
                    )}
                    {gps.isTrackingActive ? "Stop GPS" : "Start GPS"}
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => setScreen("location_setup")}
                    className="h-[46px] rounded-[12px] border-[#D5E0EA] text-xs font-semibold text-[#142E43]"
                  >
                    Location setup
                  </Button>
                </div>
              </CardContent>
            </Card>

            {/* Field Activity 2-Column Action Cards */}
            <section className="space-y-2.5">
              <h2 className="font-[family-name:var(--font-manrope)] text-sm font-bold text-[#142E43]">
                Field activity
              </h2>
              <div className="grid grid-cols-2 gap-3">
                <button
                  type="button"
                  onClick={() => setScreen("visit_flow")}
                  className="flex min-h-[104px] cursor-pointer flex-col items-start justify-between rounded-[16px] border border-[#DFE7EF] bg-white p-4 text-left shadow-[0_2px_10px_rgba(20,46,67,0.04)] transition-colors hover:border-[#F28C28]"
                >
                  <span className="flex h-10 w-10 items-center justify-center rounded-[12px] bg-[#FEF3E7] text-[#F28C28]">
                    <ClipboardPlus className="h-5 w-5" aria-hidden="true" />
                  </span>
                  <div>
                    <p className="font-[family-name:var(--font-manrope)] text-sm font-bold text-[#142E43]">
                      Clinic visit
                    </p>
                    <p className="text-[11px] text-[#53697D]">Log a visit</p>
                  </div>
                </button>
                <button
                  type="button"
                  onClick={() => setScreen("order_new")}
                  className="flex min-h-[104px] cursor-pointer flex-col items-start justify-between rounded-[16px] border border-[#DFE7EF] bg-white p-4 text-left shadow-[0_2px_10px_rgba(20,46,67,0.04)] transition-colors hover:border-[#279B70]"
                >
                  <span className="flex h-10 w-10 items-center justify-center rounded-[12px] bg-[#E9F7F1] text-[#279B70]">
                    <PackagePlus className="h-5 w-5" aria-hidden="true" />
                  </span>
                  <div>
                    <p className="font-[family-name:var(--font-manrope)] text-sm font-bold text-[#142E43]">
                      Product order
                    </p>
                    <p className="text-[11px] text-[#53697D]">New order</p>
                  </div>
                </button>
              </div>
            </section>

            {/* Today's Activity 3-Column Mini Stats */}
            <section className="space-y-2.5">
              <div className="flex items-center justify-between">
                <h2 className="font-[family-name:var(--font-manrope)] text-sm font-bold text-[#142E43]">
                  Today&apos;s activity
                </h2>
                <button
                  type="button"
                  onClick={() => setScreen("report")}
                  className="inline-flex cursor-pointer items-center gap-0.5 text-xs font-semibold text-[#F28C28] hover:underline"
                >
                  View report <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              </div>
              <div className="grid grid-cols-3 gap-2.5">
                <Card className="rounded-[16px] border-[#DFE7EF] bg-white">
                  <CardContent className="p-3.5">
                    <p className="text-[11px] font-medium text-[#53697D]">GPS records</p>
                    <p className="mt-1 font-[family-name:var(--font-manrope)] text-2xl font-bold text-[#142E43] tabular-nums">
                      {todayPoints.length}
                    </p>
                  </CardContent>
                </Card>
                <Card className="rounded-[16px] border-[#DFE7EF] bg-white">
                  <CardContent className="p-3.5">
                    <p className="text-[11px] font-medium text-[#53697D]">Visits</p>
                    <p className="mt-1 font-[family-name:var(--font-manrope)] text-2xl font-bold text-[#142E43] tabular-nums">
                      {myVisits.length}
                    </p>
                  </CardContent>
                </Card>
                <Card className="rounded-[16px] border-[#DFE7EF] bg-white">
                  <CardContent className="p-3.5">
                    <p className="text-[11px] font-medium text-[#53697D]">Orders</p>
                    <p className="mt-1 font-[family-name:var(--font-manrope)] text-2xl font-bold text-[#142E43] tabular-nums">
                      {myOrders.length}
                    </p>
                  </CardContent>
                </Card>
              </div>
              {queue.length > 0 && (
                <StatusCallout
                  tone="amber"
                  icon={<RefreshCw className="h-4 w-4" aria-hidden="true" />}
                  title={`${queue.length} record(s) pending offline sync`}
                  description="Will upload automatically when back online."
                />
              )}
            </section>
          </>
        )}

        {/* 02 / 03 · LOCATION SETUP */}
        {screen === "location_setup" && (
          <div className="space-y-4">
            <NavyHeroCard
              eyebrow="LOCATION PERMISSION"
              icon={<Navigation className="h-5 w-5" aria-hidden="true" />}
              iconTone={gps.nativeStatus?.hasForegroundPermission ? "green" : "orange"}
              pill={
                <HeroPill
                  label={
                    gps.nativeStatus?.hasBackgroundPermission
                      ? "All the time"
                      : gps.nativeStatus?.hasForegroundPermission
                        ? "While using"
                        : "Setup needed"
                  }
                  tone={gps.nativeStatus?.hasBackgroundPermission ? "green" : "amber"}
                />
              }
              title={
                gps.nativeStatus?.hasBackgroundPermission
                  ? "Location is ready"
                  : gps.nativeStatus?.hasForegroundPermission
                    ? "Location access is limited"
                    : "Set up location access"
              }
              subtitle="Brivet only records GPS during active duty hours using a persistent notification."
            />

            <StatusCallout
              tone="slate"
              icon={<Shield className="h-4 w-4" aria-hidden="true" />}
              title="Only while on duty"
              description="Background tracking starts when you tap Start GPS / Start duty and stops immediately when you end duty."
            />

            {!gps.nativeStatus?.hasBackgroundPermission && gps.isAndroid && (
              <StatusCallout
                tone="amber"
                icon={<AlertTriangle className="h-4 w-4" aria-hidden="true" />}
                title="Choose 'Allow all the time'"
                description="Without background permission, Android stops GPS when you minimize the app or lock your screen."
              />
            )}

            <Card className="rounded-[16px] border-[#DFE7EF] bg-white">
              <CardContent className="divide-y divide-[#DFE7EF] p-4 text-xs">
                <div className="flex items-center justify-between py-2.5 first:pt-0">
                  <span className="text-[#53697D]">Foreground permission</span>
                  <span className="font-semibold text-[#142E43]">
                    {gps.nativeStatus?.hasForegroundPermission ? "Granted" : "Not granted"}
                  </span>
                </div>
                <div className="flex items-center justify-between py-2.5">
                  <span className="text-[#53697D]">Background permission</span>
                  <span className="font-semibold text-[#142E43]">
                    {gps.nativeStatus?.hasBackgroundPermission ? "Allow all the time" : "Limited"}
                  </span>
                </div>
                <div className="flex items-center justify-between py-2.5 last:pb-0">
                  <span className="text-[#53697D]">Battery optimization</span>
                  <span className="font-semibold text-[#142E43]">
                    {gps.nativeStatus?.batteryOptimizationIgnored ? "Unrestricted" : "Optimized"}
                  </span>
                </div>
              </CardContent>
            </Card>

            <div className="space-y-2.5">
              <Button
                type="button"
                onClick={() => void gps.captureOnce()}
                disabled={gps.busy}
                className="h-[48px] w-full rounded-[12px] bg-[#F28C28] font-semibold text-white hover:bg-[#DD7A19]"
              >
                {gps.busy ? "Reading GPS..." : "Enable / Test Location"}
              </Button>
              {gps.isAndroid && !gps.nativeStatus?.batteryOptimizationIgnored && (
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => void gps.requestBatteryExemption()}
                  className="h-[46px] w-full rounded-[12px] border-[#F7D7B5] font-semibold text-[#B86214]"
                >
                  Set Battery to Unrestricted
                </Button>
              )}
              <Button
                type="button"
                variant="outline"
                onClick={() => void gps.openLocationSettings()}
                className="h-[46px] w-full rounded-[12px] border-[#D5E0EA] font-semibold text-[#142E43]"
              >
                Open App Settings
              </Button>
              <Button
                type="button"
                variant="ghost"
                onClick={() => setScreen("home")}
                className="h-[46px] w-full rounded-[12px] text-[#53697D]"
              >
                Back to home
              </Button>
            </div>
          </div>
        )}

        {/* 06 · LOCATION HISTORY */}
        {screen === "history" &&
          (() => {
            const historyPoints = todayPoints.length > 0 ? todayPoints : myPoints;
            const filteredHistoryPoints = filterRoutePoints(historyPoints);
            const filteredOutCount = Math.max(
              0,
              historyPoints.length - filteredHistoryPoints.length,
            );
            return (
              <div className="space-y-4">
                <Card className="rounded-[16px] border-[#DFE7EF] bg-white">
                  <CardContent className="space-y-3 p-4">
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div>
                        <p className="text-[10px] font-semibold tracking-wider text-[#53697D] uppercase">
                          DUTY ROUTE
                        </p>
                        <p className="mt-0.5 font-[family-name:var(--font-manrope)] text-2xl font-bold text-[#142E43] tabular-nums">
                          {estimatedDistanceKm.toFixed(1)} km estimated
                        </p>
                      </div>
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="inline-flex items-center rounded-full border border-[#BEE5D6] bg-[#E9F7F1] px-2.5 py-1 text-[11px] font-semibold text-[#1E7E5A] tabular-nums">
                          {historyPoints.length} recorded points
                        </span>
                        {filteredOutCount > 0 && (
                          <span className="inline-flex items-center rounded-full border border-[#DFE7EF] bg-[#EEF3F8] px-2 py-1 text-[10px] font-semibold text-[#53697D] tabular-nums">
                            {filteredOutCount} outlier{filteredOutCount === 1 ? "" : "s"} filtered
                          </span>
                        )}
                      </div>
                    </div>
                    {historyPoints.length === 0 ? (
                      <RouteMiniPreview points={historyPoints} />
                    ) : (
                      <div className="overflow-hidden rounded-[12px] border border-[#DFE7EF]">
                        <div className="[&>div]:h-[240px] [&>div]:rounded-none [&>div]:border-0">
                          <LiveRouteMap points={historyPoints} employeeName={activeEmployee.name} />
                        </div>
                      </div>
                    )}
                    <p className="text-[11px] text-[#53697D]">
                      Route connects filtered recorded points, not the exact road travelled.
                    </p>
                  </CardContent>
                </Card>

                <Card className="rounded-[16px] border-[#DFE7EF] bg-white">
                  <CardContent className="space-y-3 p-4">
                    <div className="flex items-center justify-between">
                      <h2 className="font-[family-name:var(--font-manrope)] text-sm font-bold text-[#142E43]">
                        Recorded updates
                      </h2>
                      <span className="text-[11px] text-[#53697D] tabular-nums">
                        Latest {Math.min(30, historyPoints.length)}
                      </span>
                    </div>
                    <div className="space-y-2">
                      {[...historyPoints]
                        .reverse()
                        .slice(0, 30)
                        .map((pt) => (
                          <button
                            key={pt.id}
                            type="button"
                            onClick={() => {
                              setSelectedPoint(pt);
                              setScreen("gps_point");
                            }}
                            className="flex min-h-[58px] w-full cursor-pointer items-center justify-between gap-3 rounded-[12px] border border-[#DFE7EF] bg-[#F7F9FC]/60 px-3 py-2.5 text-left transition-colors hover:border-[#F28C28] hover:bg-white"
                          >
                            <div className="flex min-w-0 items-center gap-2.5">
                              <span className="h-2.5 w-2.5 shrink-0 rounded-full bg-[#F28C28]" />
                              <div className="min-w-0">
                                <p className="truncate font-mono text-xs font-bold text-[#142E43] tabular-nums">
                                  {pt.lat.toFixed(5)}, {pt.lng.toFixed(5)}
                                </p>
                                <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-[11px] text-[#53697D] tabular-nums">
                                  <span>{formatClock(pt.capturedAt)} IST</span>
                                  {pt.accuracyMeters !== null && (
                                    <span className="rounded-full bg-[#EEF3F8] px-1.5 py-0.5 text-[10px] font-semibold text-[#53697D]">
                                      ±{Math.round(pt.accuracyMeters)}m
                                    </span>
                                  )}
                                </div>
                              </div>
                            </div>
                            <ChevronRight
                              className="h-4 w-4 shrink-0 text-[#53697D]"
                              aria-hidden="true"
                            />
                          </button>
                        ))}
                      {historyPoints.length === 0 && (
                        <p className="rounded-[12px] border border-dashed border-[#D5E0EA] bg-[#F7F9FC] py-8 text-center text-xs text-[#53697D]">
                          No recorded GPS updates yet. Start duty on Home to begin tracking.
                        </p>
                      )}
                    </div>
                  </CardContent>
                </Card>

                <StatusCallout
                  tone={gps.isTrackingActive || gps.nativeStatus?.running ? "green" : "slate"}
                  icon={<CheckCircle2 className="h-4 w-4" aria-hidden="true" />}
                  title={
                    gps.isTrackingActive || gps.nativeStatus?.running
                      ? "Background GPS tracking active"
                      : "Background GPS tracking standby"
                  }
                  description={
                    gps.isTrackingActive || gps.nativeStatus?.running
                      ? `Device is capturing periodic GPS fixes while on duty. ${
                          gps.nativeStatus?.queuedCount
                            ? `${gps.nativeStatus.queuedCount} queued for upload.`
                            : "Queue is synced."
                        }`
                      : "Recorded points remain in your history. Start duty on Home to capture new updates."
                  }
                />
              </div>
            );
          })()}

        {/* 14 · RECORDED GPS POINT */}
        {screen === "gps_point" &&
          selectedPoint &&
          (() => {
            const historyPoints = todayPoints.length > 0 ? todayPoints : myPoints;
            const pointIndex = historyPoints.findIndex((p) => p.id === selectedPoint.id);
            return (
              <div className="space-y-4">
                <NavyHeroCard
                  eyebrow="RECORDED POINT"
                  icon={<MapPin className="h-5 w-5" aria-hidden="true" />}
                  iconTone="orange"
                  pill={<HeroPill label="Recorded fix" tone="green" />}
                  title={formatClock(selectedPoint.capturedAt)}
                  subtitle={`${selectedPoint.lat.toFixed(6)}, ${selectedPoint.lng.toFixed(6)}`}
                />

                <Card className="rounded-[16px] border-[#DFE7EF] bg-white">
                  <CardContent className="divide-y divide-[#DFE7EF] p-4 text-xs">
                    <div className="flex justify-between py-2.5 first:pt-0">
                      <span className="text-[#53697D]">Employee</span>
                      <span className="font-semibold text-[#142E43]">{selectedPoint.userName}</span>
                    </div>
                    <div className="flex justify-between py-2.5">
                      <span className="text-[#53697D]">Capture method</span>
                      <span className="font-semibold text-[#142E43]">{selectedPoint.mode}</span>
                    </div>
                    <div className="flex justify-between py-2.5">
                      <span className="text-[#53697D]">Accuracy</span>
                      <span className="font-semibold text-[#142E43] tabular-nums">
                        {selectedPoint.accuracyMeters !== null
                          ? `±${Math.round(selectedPoint.accuracyMeters)} m`
                          : "Not reported"}
                      </span>
                    </div>
                    <div className="flex justify-between py-2.5">
                      <span className="text-[#53697D]">Point in this route</span>
                      <span className="font-semibold text-[#142E43] tabular-nums">
                        {pointIndex >= 0
                          ? `Point #${pointIndex + 1} of ${historyPoints.length}`
                          : `1 of ${Math.max(1, historyPoints.length)}`}
                      </span>
                    </div>
                    <div className="flex justify-between py-2.5">
                      <span className="text-[#53697D]">Source</span>
                      <span className="font-semibold text-[#142E43]">{selectedPoint.source}</span>
                    </div>
                    <div className="flex justify-between py-2.5 last:pb-0">
                      <span className="text-[#53697D]">Map link</span>
                      <a
                        href={`https://www.openstreetmap.org/?mlat=${selectedPoint.lat}&mlon=${selectedPoint.lng}#map=16/${selectedPoint.lat}/${selectedPoint.lng}`}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1 font-semibold text-[#F28C28] hover:underline"
                      >
                        Open in Maps <ExternalLink className="h-3 w-3" aria-hidden="true" />
                      </a>
                    </div>
                  </CardContent>
                </Card>

                <StatusCallout
                  tone="green"
                  icon={<CheckCircle2 className="h-4 w-4" aria-hidden="true" />}
                  title="This is a recorded point"
                  description="Captured from device location hardware and stored in your shift history."
                />

                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setScreen("history")}
                  className="h-[46px] w-full rounded-[12px] border-[#D5E0EA] font-semibold text-[#142E43]"
                >
                  Back to location history
                </Button>
              </div>
            );
          })()}

        {/* 07 / 08 / 15 / 16 · CLINIC VISIT -> ORDER -> REVIEW -> PHOTO PROOF */}
        {screen === "visit_flow" && (
          <EmployeeVisitFlow
            employee={activeEmployee}
            products={demoState.products}
            distributors={demoState.distributors}
            simulateOffline={simulateOffline}
            onQueueOffline={onQueueOffline}
            onSuccess={async (message) => {
              await onRefresh(message);
            }}
          />
        )}

        {/* 09 · STANDALONE NEW PRODUCT ORDER */}
        {screen === "order_new" && (
          <form onSubmit={(e) => void handleSubmitStandaloneOrder(e)} className="space-y-4">
            <Card className="rounded-[16px] border-[#DFE7EF] bg-white">
              <CardContent className="space-y-4 p-4">
                {orderError && (
                  <StatusCallout
                    tone="amber"
                    icon={<AlertTriangle className="h-4 w-4" aria-hidden="true" />}
                    title={orderError}
                  />
                )}
                <div className="space-y-1.5">
                  <Label
                    htmlFor="emp-order-outlet"
                    className="text-xs font-semibold text-[#142E43]"
                  >
                    Clinic / Store name <span className="text-[#C03535]">*</span>
                  </Label>
                  <Input
                    id="emp-order-outlet"
                    value={orderOutlet}
                    onChange={(e) => setOrderOutlet(e.target.value)}
                    placeholder="e.g., Sunrise Medical Store"
                    className="h-11 rounded-[12px]"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="emp-order-lic" className="text-xs font-semibold text-[#142E43]">
                    Store license number <span className="text-[#C03535]">*</span>
                  </Label>
                  <Input
                    id="emp-order-lic"
                    value={orderLicense}
                    onChange={(e) => setOrderLicense(e.target.value)}
                    placeholder="e.g., CG-RPR-2024-00912"
                    className="h-11 rounded-[12px] font-mono text-sm"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="emp-order-dist" className="text-xs font-semibold text-[#142E43]">
                    Assigned distributor <span className="text-[#C03535]">*</span>
                  </Label>
                  {assignedDistributorOptions.length === 0 ? (
                    <StatusCallout
                      tone="amber"
                      icon={<AlertTriangle className="h-4 w-4" aria-hidden="true" />}
                      title="No distributor assigned yet"
                      description="Contact your admin to assign a distributor to your account before ordering."
                    />
                  ) : (
                    <Select
                      value={effectiveOrderDistributor?.id ?? ""}
                      onValueChange={setOrderDistributorKey}
                    >
                      <SelectTrigger id="emp-order-dist" className="h-11 rounded-[12px]">
                        <SelectValue placeholder="Choose assigned distributor" />
                      </SelectTrigger>
                      <SelectContent>
                        {assignedDistributorOptions.map((d) => (
                          <SelectItem key={d.id} value={d.id}>
                            {d.name}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  )}
                </div>

                <div className="space-y-2.5">
                  <div className="flex items-center justify-between">
                    <Label className="text-xs font-semibold text-[#142E43]">Listed medicines</Label>
                    <button
                      type="button"
                      onClick={() =>
                        setOrderLines((prev) => [
                          ...prev,
                          { productId: demoState.products[0]?.id ?? "", quantity: 1 },
                        ])
                      }
                      className="inline-flex min-h-[40px] cursor-pointer items-center gap-1 text-xs font-semibold text-[#F28C28]"
                    >
                      <Plus className="h-3.5 w-3.5" aria-hidden="true" /> Add product
                    </button>
                  </div>
                  {orderLines.map((line, index) => (
                    <div
                      key={index}
                      className="space-y-2 rounded-[12px] border border-[#DFE7EF] bg-[#F7F9FC] p-3"
                    >
                      <Select
                        value={line.productId}
                        onValueChange={(value) =>
                          setOrderLines((prev) =>
                            prev.map((l, i) => (i === index ? { ...l, productId: value } : l)),
                          )
                        }
                      >
                        <SelectTrigger className="h-11 rounded-[10px] bg-white">
                          <SelectValue placeholder="Select medicine" />
                        </SelectTrigger>
                        <SelectContent>
                          {demoState.products.map((p) => (
                            <SelectItem key={p.id} value={p.id}>
                              {p.name} · {formatInr(p.unitPrice)}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-1.5">
                          <Button
                            type="button"
                            variant="outline"
                            size="icon"
                            aria-label="Decrease quantity"
                            className="h-11 w-11 rounded-[10px] bg-white"
                            onClick={() =>
                              setOrderLines((prev) =>
                                prev.map((l, i) =>
                                  i === index ? { ...l, quantity: Math.max(1, l.quantity - 1) } : l,
                                ),
                              )
                            }
                          >
                            <Minus className="h-4 w-4" aria-hidden="true" />
                          </Button>
                          <Input
                            type="number"
                            min={1}
                            value={line.quantity}
                            onChange={(e) =>
                              setOrderLines((prev) =>
                                prev.map((l, i) =>
                                  i === index
                                    ? { ...l, quantity: Math.max(1, Number(e.target.value) || 1) }
                                    : l,
                                ),
                              )
                            }
                            className="h-11 w-16 rounded-[10px] bg-white text-center font-semibold tabular-nums"
                          />
                          <Button
                            type="button"
                            variant="outline"
                            size="icon"
                            aria-label="Increase quantity"
                            className="h-11 w-11 rounded-[10px] bg-white"
                            onClick={() =>
                              setOrderLines((prev) =>
                                prev.map((l, i) =>
                                  i === index ? { ...l, quantity: l.quantity + 1 } : l,
                                ),
                              )
                            }
                          >
                            <Plus className="h-4 w-4" aria-hidden="true" />
                          </Button>
                        </div>
                        {orderLines.length > 1 && (
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon"
                            aria-label="Remove product"
                            className="h-11 w-11 text-[#53697D] hover:text-[#C03535]"
                            onClick={() =>
                              setOrderLines((prev) => prev.filter((_, i) => i !== index))
                            }
                          >
                            <Trash2 className="h-4 w-4" aria-hidden="true" />
                          </Button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>

            <Card className="rounded-[16px] border-[#DFE7EF] bg-white">
              <CardContent className="flex items-center justify-between p-4">
                <span className="text-xs font-semibold text-[#53697D]">Estimated total</span>
                <span className="font-[family-name:var(--font-manrope)] text-2xl font-extrabold text-[#142E43] tabular-nums">
                  {formatInr(orderTotal)}
                </span>
              </CardContent>
            </Card>

            <StatusCallout
              tone="slate"
              title="Distributor notification"
              description="Orders are routed to your assigned distributor after admin review. For clinic-visit orders with photo proof, use Clinic visit."
            />

            <Button
              type="submit"
              disabled={orderSubmitting || assignedDistributorOptions.length === 0}
              className="h-[48px] w-full rounded-[12px] bg-[#F28C28] font-semibold text-white hover:bg-[#DD7A19]"
            >
              {orderSubmitting ? (
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              ) : (
                <ShoppingCart className="h-4 w-4" aria-hidden="true" />
              )}
              {simulateOffline ? "Queue order offline" : "Place order"}
            </Button>
          </form>
        )}

        {/* 10 · ORDER CONFIRMATION */}
        {screen === "order_done" && placedOrder && (
          <div className="space-y-4">
            <NavyHeroCard
              eyebrow="ORDER PLACED"
              icon={<CheckCircle2 className="h-5 w-5" aria-hidden="true" />}
              iconTone="green"
              pill={<HeroPill label={placedOrder.status} tone="green" />}
              title={placedOrder.orderNumber}
              subtitle={`Submitted ${formatDateTime(placedOrder.createdAt)}`}
            />

            <Card className="rounded-[16px] border-[#DFE7EF] bg-white">
              <CardContent className="divide-y divide-[#DFE7EF] p-4 text-xs">
                <div className="flex justify-between py-2.5 first:pt-0">
                  <span className="text-[#53697D]">Clinic / Store</span>
                  <span className="font-semibold text-[#142E43]">{placedOrder.outletName}</span>
                </div>
                <div className="flex justify-between py-2.5">
                  <span className="text-[#53697D]">License no.</span>
                  <span className="font-mono font-semibold text-[#142E43]">
                    {placedOrder.licenseNumber || "—"}
                  </span>
                </div>
                <div className="flex justify-between py-2.5">
                  <span className="text-[#53697D]">Distributor</span>
                  <span className="font-semibold text-[#142E43]">
                    {placedOrder.distributorName || "Assigned distributor"}
                  </span>
                </div>
                <div className="flex justify-between py-2.5">
                  <span className="text-[#53697D]">Product(s)</span>
                  <span className="font-semibold text-[#142E43] tabular-nums">
                    {placedOrder.lines.length} item(s)
                  </span>
                </div>
                <div className="flex justify-between py-2.5 last:pb-0">
                  <span className="text-[#53697D]">Total</span>
                  <span className="font-[family-name:var(--font-manrope)] text-base font-extrabold text-[#142E43] tabular-nums">
                    {formatInr(placedOrder.totalAmount)}
                  </span>
                </div>
              </CardContent>
            </Card>

            <StatusCallout
              tone="green"
              icon={<CheckCircle2 className="h-4 w-4" aria-hidden="true" />}
              title="Included in daily report"
              description="Your order is saved and visible to your admin for review."
            />

            <Button
              type="button"
              onClick={() => setScreen("report")}
              className="h-[48px] w-full rounded-[12px] bg-[#F28C28] font-semibold text-white hover:bg-[#DD7A19]"
            >
              View daily report
            </Button>
            <Button
              type="button"
              variant="outline"
              onClick={() => setScreen("home")}
              className="h-[46px] w-full rounded-[12px] border-[#D5E0EA] font-semibold text-[#142E43]"
            >
              Back to home
            </Button>
          </div>
        )}

        {/* 11 · DAILY REPORT */}
        {screen === "report" && (
          <div className="space-y-4">
            <NavyHeroCard
              eyebrow="RECORDED DUTY TIME"
              icon={<Clock3 className="h-5 w-5" aria-hidden="true" />}
              iconTone="orange"
              pill={
                <HeroPill
                  label={openShift ? "On duty" : "Completed"}
                  tone={openShift ? "green" : "slate"}
                />
              }
              title={formatDurationHm(totalDutySecondsToday)}
              subtitle={`Summary for ${today} · ${activeEmployee.territoryLabel}`}
            />

            <div className="grid grid-cols-2 gap-3">
              <Card className="rounded-[16px] border-[#DFE7EF] bg-white">
                <CardContent className="p-4">
                  <p className="text-[11px] font-medium text-[#53697D]">GPS records</p>
                  <p className="mt-1 font-[family-name:var(--font-manrope)] text-2xl font-bold text-[#142E43] tabular-nums">
                    {todayPoints.length}
                  </p>
                </CardContent>
              </Card>
              <Card className="rounded-[16px] border-[#DFE7EF] bg-white">
                <CardContent className="p-4">
                  <p className="text-[11px] font-medium text-[#53697D]">Estimated distance</p>
                  <p className="mt-1 font-[family-name:var(--font-manrope)] text-2xl font-bold text-[#142E43] tabular-nums">
                    {estimatedDistanceKm.toFixed(2)} km
                  </p>
                </CardContent>
              </Card>
              <Card className="rounded-[16px] border-[#DFE7EF] bg-white">
                <CardContent className="p-4">
                  <p className="text-[11px] font-medium text-[#53697D]">Clinic visits</p>
                  <p className="mt-1 font-[family-name:var(--font-manrope)] text-2xl font-bold text-[#142E43] tabular-nums">
                    {myVisits.length}
                  </p>
                </CardContent>
              </Card>
              <Card className="rounded-[16px] border-[#DFE7EF] bg-white">
                <CardContent className="p-4">
                  <p className="text-[11px] font-medium text-[#53697D]">Product orders</p>
                  <p className="mt-1 font-[family-name:var(--font-manrope)] text-2xl font-bold text-[#142E43] tabular-nums">
                    {myOrders.length}
                  </p>
                </CardContent>
              </Card>
            </div>

            <section className="space-y-2.5">
              <h2 className="font-[family-name:var(--font-manrope)] text-sm font-bold text-[#142E43]">
                Recent activity
              </h2>
              <div className="space-y-2">
                {myVisits.slice(0, 5).map((visit) => (
                  <Card key={visit.id} className="rounded-[14px] border-[#DFE7EF] bg-white">
                    <CardContent className="flex items-start justify-between gap-2 p-3.5">
                      <div>
                        <p className="text-xs font-bold text-[#142E43]">{visit.outletName}</p>
                        <p className="text-[11px] text-[#53697D]">
                          {visit.contactName}
                          {visit.licenseNumber ? ` · Lic: ${visit.licenseNumber}` : ""}
                        </p>
                      </div>
                      <div className="flex flex-wrap items-center gap-1">
                        {visit.proofPhotoDataUrl && (
                          <Badge variant="success" className="text-[10px]">
                            Photo
                          </Badge>
                        )}
                        <StatusBadge status={visit.syncStatus} />
                      </div>
                    </CardContent>
                  </Card>
                ))}
                {myOrders.slice(0, 5).map((order) => (
                  <Card key={order.id} className="rounded-[14px] border-[#DFE7EF] bg-white">
                    <CardContent className="flex items-center justify-between gap-2 p-3.5">
                      <div>
                        <p className="text-xs font-bold text-[#142E43] tabular-nums">
                          {order.orderNumber} · {order.outletName}
                        </p>
                        <p className="text-[11px] text-[#53697D] tabular-nums">
                          {formatInr(order.totalAmount)}
                        </p>
                      </div>
                      <StatusBadge status={order.status} />
                    </CardContent>
                  </Card>
                ))}
                {myVisits.length === 0 && myOrders.length === 0 && (
                  <Card className="rounded-[14px] border-[#DFE7EF] bg-white">
                    <CardContent className="py-8 text-center text-xs text-[#53697D]">
                      No visits or orders recorded yet.
                    </CardContent>
                  </Card>
                )}
              </div>
            </section>

            {/* Profile & Sign Out */}
            <Card className="rounded-[16px] border-[#DFE7EF] bg-white">
              <CardContent className="space-y-3 p-4">
                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <Avatar className="h-10 w-10">
                      <AvatarFallback className="bg-[#142E43] text-xs font-bold text-white">
                        {getInitials(activeEmployee.name)}
                      </AvatarFallback>
                    </Avatar>
                    <div>
                      <p className="text-sm font-bold text-[#142E43]">{activeEmployee.name}</p>
                      <p className="text-[11px] text-[#53697D]">{activeEmployee.email}</p>
                    </div>
                  </div>
                  <StatusBadge status={activeEmployee.status} />
                </div>
                <Button
                  type="button"
                  variant="outline"
                  onClick={onLogout}
                  className="h-[44px] w-full rounded-[12px] border-[#D5E0EA] font-semibold text-[#142E43]"
                >
                  Sign out
                </Button>
              </CardContent>
            </Card>
            <BackendStatus />
          </div>
        )}

        {/* 12 · END DUTY CONFIRMATION */}
        {screen === "end_duty_confirm" && (
          <div className="space-y-4">
            <NavyHeroCard
              eyebrow="CONFIRM ACTION"
              icon={<PauseCircle className="h-5 w-5" aria-hidden="true" />}
              iconTone="orange"
              pill={<HeroPill label="On duty" tone="green" />}
              title="End your duty?"
              subtitle="Background GPS tracking will stop after you end your shift."
            />

            <Card className="rounded-[16px] border-[#DFE7EF] bg-white">
              <CardContent className="divide-y divide-[#DFE7EF] p-4 text-xs">
                <div className="flex justify-between py-2.5 first:pt-0">
                  <span className="text-[#53697D]">Started at</span>
                  <span className="font-semibold text-[#142E43] tabular-nums">
                    {openShift ? formatTime(openShift.checkInAt) : "—"}
                  </span>
                </div>
                <div className="flex justify-between py-2.5">
                  <span className="text-[#53697D]">Duty time</span>
                  <span className="font-semibold text-[#142E43] tabular-nums">
                    {formatTimer(shiftElapsedSeconds)}
                  </span>
                </div>
                <div className="flex justify-between py-2.5 last:pb-0">
                  <span className="text-[#53697D]">Last GPS record</span>
                  <span className="font-semibold text-[#142E43] tabular-nums">
                    {gps.snapshot ? formatClock(gps.snapshot.capturedAt) : "None"}
                  </span>
                </div>
              </CardContent>
            </Card>

            <StatusCallout
              tone="green"
              icon={<CheckCircle2 className="h-4 w-4" aria-hidden="true" />}
              title="Recorded points stay in history"
              description="All GPS updates, visits, and orders captured during your shift remain saved."
            />

            <Button
              type="button"
              disabled={dutyBusy}
              onClick={() => void handleConfirmEndDuty()}
              className="h-[48px] w-full rounded-[12px] bg-[#F28C28] font-semibold text-white hover:bg-[#DD7A19]"
            >
              {dutyBusy ? "Ending duty..." : "End duty now"}
            </Button>
            <Button
              type="button"
              variant="outline"
              onClick={() => setScreen("home")}
              className="h-[46px] w-full rounded-[12px] border-[#D5E0EA] font-semibold text-[#142E43]"
            >
              Keep duty running
            </Button>
          </div>
        )}

        {/* 13 · SHIFT COMPLETE */}
        {screen === "shift_complete" && (
          <div className="space-y-4">
            <NavyHeroCard
              eyebrow="SHIFT COMPLETE"
              icon={<CheckCircle2 className="h-5 w-5" aria-hidden="true" />}
              iconTone="green"
              pill={<HeroPill label="Off duty" tone="slate" />}
              title="Duty ended"
              subtitle={
                completedShiftSummary
                  ? `${formatDurationHm(completedShiftSummary.durationSeconds)} recorded today.`
                  : "Your shift has ended."
              }
            />

            <div className="grid grid-cols-3 gap-2.5">
              <Card className="rounded-[16px] border-[#DFE7EF] bg-white">
                <CardContent className="p-3.5 text-center">
                  <p className="text-[11px] text-[#53697D]">GPS records</p>
                  <p className="mt-1 font-[family-name:var(--font-manrope)] text-xl font-bold text-[#142E43] tabular-nums">
                    {completedShiftSummary?.gpsCount ?? todayPoints.length}
                  </p>
                </CardContent>
              </Card>
              <Card className="rounded-[16px] border-[#DFE7EF] bg-white">
                <CardContent className="p-3.5 text-center">
                  <p className="text-[11px] text-[#53697D]">Visits</p>
                  <p className="mt-1 font-[family-name:var(--font-manrope)] text-xl font-bold text-[#142E43] tabular-nums">
                    {completedShiftSummary?.visitCount ?? myVisits.length}
                  </p>
                </CardContent>
              </Card>
              <Card className="rounded-[16px] border-[#DFE7EF] bg-white">
                <CardContent className="p-3.5 text-center">
                  <p className="text-[11px] text-[#53697D]">Orders</p>
                  <p className="mt-1 font-[family-name:var(--font-manrope)] text-xl font-bold text-[#142E43] tabular-nums">
                    {completedShiftSummary?.orderCount ?? myOrders.length}
                  </p>
                </CardContent>
              </Card>
            </div>

            <StatusCallout
              tone="slate"
              icon={<Shield className="h-4 w-4" aria-hidden="true" />}
              title="Background attempts stopped"
              description="Off-duty activity does not trigger background GPS tracking."
            />

            <Button
              type="button"
              onClick={() => setScreen("report")}
              className="h-[48px] w-full rounded-[12px] bg-[#F28C28] font-semibold text-white hover:bg-[#DD7A19]"
            >
              View daily report
            </Button>
            <Button
              type="button"
              variant="outline"
              onClick={() => setScreen("home")}
              className="h-[46px] w-full rounded-[12px] border-[#D5E0EA] font-semibold text-[#142E43]"
            >
              Back to home
            </Button>
          </div>
        )}
      </main>

      {showBottomNav && (
        <EmployeeBottomNav
          activeTab={navTab}
          onSelect={(tab) => {
            setScreen(tab);
          }}
        />
      )}
    </div>
  );
}
