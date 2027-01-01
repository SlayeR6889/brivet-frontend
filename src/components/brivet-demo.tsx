"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  BarChart3,
  ClipboardList,
  Clock3,
  Command,
  LayoutDashboard,
  Loader2,
  LogOut,
  Menu,
  Navigation,
  RefreshCw,
  Route,
  Settings,
  ShoppingCart,
  Truck,
  Users,
  Wifi,
  WifiOff,
  X,
} from "lucide-react";
import { AdminDashboardOverview } from "@/components/admin/admin-dashboard-overview";
import {
  AdminAttendanceSection,
  AdminDistributorsSection,
  AdminOrdersSection,
  AdminReportsSection,
  AdminSettingsSection,
  AdminTeamSection,
  AdminVisitsSection,
} from "@/components/admin/admin-sections";
import { AdminJourneyView } from "@/components/admin-journey-view";
import { EmployeeApp } from "@/components/employee/employee-app";
import { GpsProvider, useGpsTracker, type GpsSyncState } from "@/components/gps-provider";
import { GpsTrackerCard } from "@/components/gps-tracker-card";
import { LoginScreen } from "@/components/login-screen";
import { StatusBadge } from "@/components/status-badge";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";
import { getStoredSession, logoutSession, type AuthSession } from "@/lib/auth";
import {
  downloadReportCsv,
  fetchDemoBootstrap,
  patchDistributorWhatsappStatus,
  patchOrderStatus,
  patchTeamMemberRole,
  patchTeamMemberStatus,
  postCheckIn,
  postCheckOut,
  postDistributor,
  postLocationPoint,
  postSyncBatch,
  postTeamMember,
  type DemoState,
  type QueuedOperation,
} from "@/lib/demo-api";
import { publicEnv } from "@/lib/env";
import type { GpsSnapshot } from "@/lib/location";
import { cn } from "@/lib/utils";

type ViewMode = "employee" | "admin";
type AdminTab =
  | "dashboard"
  | "journey"
  | "team"
  | "attendance"
  | "visits"
  | "orders"
  | "reports"
  | "distributors"
  | "settings";

const QUEUE_STORAGE_KEY = "brivet_starter_offline_queue_v1";

function todayLocalDate(): string {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
}

function getInitials(name: string): string {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? "")
    .join("");
}

const ADMIN_TABS: Array<{ id: AdminTab; label: string; icon: typeof LayoutDashboard }> = [
  { id: "dashboard", label: "Dashboard", icon: LayoutDashboard },
  { id: "journey", label: "GPS Tracking", icon: Route },
  { id: "team", label: "Employees", icon: Users },
  { id: "attendance", label: "History", icon: Clock3 },
  { id: "visits", label: "Clinic Visits", icon: ClipboardList },
  { id: "orders", label: "Orders", icon: ShoppingCart },
  { id: "reports", label: "Reports", icon: BarChart3 },
  { id: "distributors", label: "Distributors", icon: Truck },
  { id: "settings", label: "Settings", icon: Settings },
];

const ADMIN_TITLES: Record<AdminTab, { eyebrow: string; title: string; description: string }> = {
  dashboard: {
    eyebrow: "WORKSPACE",
    title: "Field operations overview",
    description: "Live overview of your field team, visits, and orders.",
  },
  journey: {
    eyebrow: "FIELD ACTIVITY",
    title: "GPS tracking",
    description: "Recorded location pins, route segments, and activity timeline.",
  },
  team: {
    eyebrow: "TEAM",
    title: "Employee directory",
    description: "Manage field employees, assignments and current duty status.",
  },
  attendance: {
    eyebrow: "FIELD ACTIVITY",
    title: "Location & shift history",
    description: "Daily check-in and check-out logs across your team.",
  },
  visits: {
    eyebrow: "FIELD ACTIVITY",
    title: "Clinic visits",
    description: "Manual outlet and clinic visit records submitted by field reps.",
  },
  orders: {
    eyebrow: "FIELD ACTIVITY",
    title: "Orders",
    description: "Search, filter, and review submitted field orders.",
  },
  reports: {
    eyebrow: "EXPORTS",
    title: "Reports",
    description: "Download authenticated CSV exports from MongoDB.",
  },
  distributors: {
    eyebrow: "WORKSPACE",
    title: "Distributors",
    description: "Manage distributor coverage and WhatsApp contact details.",
  },
  settings: {
    eyebrow: "WORKSPACE",
    title: "Settings",
    description: "Workspace preferences, backend health, and security.",
  },
};

function ActiveGpsHeaderPill({ onOpen }: { onOpen: () => void }) {
  const { watchId, bgWatcherId } = useGpsTracker();
  if (!watchId && !bgWatcherId) return null;

  return (
    <Button
      type="button"
      variant="outline"
      size="sm"
      onClick={onOpen}
      className="h-8 border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-100 hover:text-emerald-800"
    >
      <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
      <Navigation className="h-3.5 w-3.5" aria-hidden="true" />
      <span>{bgWatcherId ? "BG GPS Live" : "GPS Live"}</span>
    </Button>
  );
}

export function BrivetDemo() {
  const [authReady, setAuthReady] = useState(false);
  const [session, setSession] = useState<AuthSession | null>(null);
  const [adminTab, setAdminTab] = useState<AdminTab>("dashboard");
  const [journeyEmployeeId, setJourneyEmployeeId] = useState<string | null>(null);
  const [drawerOpen, setDrawerOpen] = useState(false);

  const [demoState, setDemoState] = useState<DemoState | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [simulateOffline, setSimulateOffline] = useState(false);
  const [queue, setQueue] = useState<QueuedOperation[]>([]);
  const [syncing, setSyncing] = useState(false);
  const [toast, setToast] = useState<{ kind: "ok" | "warn" | "err"; text: string } | null>(null);

  // Admin Team form state
  const [newName, setNewName] = useState("");
  const [newEmployeeCode, setNewEmployeeCode] = useState("");
  const [newEmail, setNewEmail] = useState("");
  const [newPhone, setNewPhone] = useState("");
  const [newDistributor, setNewDistributor] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [newRole, setNewRole] = useState<"employee" | "admin" | "manager">("employee");
  const [newTerritory, setNewTerritory] = useState("");
  const [teamError, setTeamError] = useState<string | null>(null);

  // Admin filters
  const [orderFilter, setOrderFilter] = useState<"ALL" | "Pending" | "Approved" | "Rejected">(
    "ALL",
  );
  const [searchQuery, setSearchQuery] = useState("");

  const showToast = useCallback((text: string, kind: "ok" | "warn" | "err" = "ok") => {
    setToast({ text, kind });
    setTimeout(() => {
      setToast((current) => (current?.text === text ? null : current));
    }, 3500);
  }, []);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    const res = await fetchDemoBootstrap();
    if (res.ok) {
      setDemoState(res.data);
    } else if (res.unauthorized) {
      setSession(null);
      setDemoState(null);
    } else {
      setError(res.message);
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem(QUEUE_STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved) as QueuedOperation[];
        if (Array.isArray(parsed)) setQueue(parsed);
      }
    } catch {
      // Ignore invalid local storage state.
    }
    const stored = getStoredSession();
    if (stored) {
      setSession(stored);
      void loadData();
    } else {
      setLoading(false);
    }
    setAuthReady(true);
  }, [loadData]);

  useEffect(() => {
    try {
      window.localStorage.setItem(QUEUE_STORAGE_KEY, JSON.stringify(queue));
    } catch {
      // Ignore storage quota issues.
    }
  }, [queue]);

  const isAdmin = session?.user.role === "admin";
  const viewMode: ViewMode = isAdmin ? "admin" : "employee";
  const activeEmployee = useMemo(() => session?.user ?? null, [session]);

  const employeeOpenShift = useMemo(() => {
    if (!demoState || !activeEmployee) return null;
    const today = todayLocalDate();
    return (
      demoState.attendance.find(
        (a) => a.userId === activeEmployee.id && a.checkOutAt === null && a.date === today,
      ) ?? null
    );
  }, [demoState, activeEmployee]);

  const handleQueueOp = (op: QueuedOperation) => {
    setQueue((prev) => [...prev, op]);
    showToast(`Saved offline: ${op.label}`, "warn");
  };

  const simulateOfflineRef = useRef(simulateOffline);

  useEffect(() => {
    simulateOfflineRef.current = simulateOffline;
  }, [simulateOffline]);

  const handleLocationCaptured = useCallback(
    async (snapshot: GpsSnapshot): Promise<{ state: GpsSyncState; message?: string }> => {
      const payload = {
        lat: snapshot.lat,
        lng: snapshot.lng,
        accuracyMeters: snapshot.accuracyMeters,
        source: snapshot.source,
        mode: snapshot.mode,
        ...(snapshot.simulated ? { simulated: true } : {}),
        capturedAt: snapshot.capturedAt,
      };

      if (simulateOfflineRef.current) {
        setQueue((prev) => [
          ...prev,
          {
            id: `q-loc-${Date.now()}`,
            type: "location",
            label: `GPS (${snapshot.lat.toFixed(4)}, ${snapshot.lng.toFixed(4)})`,
            queuedAt: new Date().toISOString(),
            payload,
          },
        ]);
        return { state: "queued", message: "Queued offline for Admin Journey sync." };
      }

      const res = await postLocationPoint(payload);
      if (!res.ok) {
        if (res.unauthorized) {
          setSession(null);
          return { state: "error", message: "Session expired. Sign in again." };
        }
        setQueue((prev) => [
          ...prev,
          {
            id: `q-loc-${Date.now()}`,
            type: "location",
            label: `GPS (${snapshot.lat.toFixed(4)}, ${snapshot.lng.toFixed(4)})`,
            queuedAt: new Date().toISOString(),
            payload,
          },
        ]);
        return {
          state: "queued",
          message: "Backend unreachable right now. Point queued offline.",
        };
      }

      setDemoState((prev) => (prev ? { ...prev, locations: [...prev.locations, res.data] } : prev));
      return { state: "synced", message: "Synced live to Admin Journey." };
    },
    [],
  );

  const handleSyncQueue = async () => {
    if (queue.length === 0 || simulateOffline) return;
    setSyncing(true);
    const res = await postSyncBatch(queue);
    setSyncing(false);

    if (!res.ok) {
      showToast(res.message, "err");
      return;
    }

    setQueue([]);
    await loadData();
    showToast(`Synced ${res.data.syncedCount} queued record(s) to MongoDB.`, "ok");
  };

  const queueRef = useRef(queue);
  const syncingRef = useRef(syncing);

  useEffect(() => {
    queueRef.current = queue;
  }, [queue]);

  useEffect(() => {
    syncingRef.current = syncing;
  }, [syncing]);

  // Auto-flush queued offline GPS points and records when connectivity returns.
  useEffect(() => {
    if (!session) return;
    const flushQueue = async () => {
      if (simulateOfflineRef.current || syncingRef.current || queueRef.current.length === 0) return;
      if (typeof navigator !== "undefined" && !navigator.onLine) return;
      const batch = [...queueRef.current];
      syncingRef.current = true;
      setSyncing(true);
      const res = await postSyncBatch(batch);
      syncingRef.current = false;
      setSyncing(false);
      if (res.ok) {
        const flushedIds = new Set(batch.map((item) => item.id));
        setQueue((prev) => prev.filter((item) => !flushedIds.has(item.id)));
      }
    };

    const handleOnline = () => {
      void flushQueue();
    };
    const handleVisibility = () => {
      if (document.visibilityState === "visible") {
        void flushQueue();
      }
    };
    window.addEventListener("online", handleOnline);
    document.addEventListener("visibilitychange", handleVisibility);
    const timer = setInterval(() => {
      void flushQueue();
    }, 20_000);
    return () => {
      window.removeEventListener("online", handleOnline);
      document.removeEventListener("visibilitychange", handleVisibility);
      clearInterval(timer);
    };
  }, [session]);

  const handleDutyToggle = async () => {
    if (!activeEmployee) return;
    const now = new Date().toISOString();

    if (!employeeOpenShift) {
      if (simulateOffline) {
        handleQueueOp({
          id: `q-${Date.now()}`,
          type: "check-in",
          label: `Start Duty (${activeEmployee.name})`,
          queuedAt: now,
          payload: { timestamp: now },
        });
        return;
      }
      const res = await postCheckIn(now);
      if (!res.ok) return showToast(res.message, "err");
      await loadData();
      showToast("Duty started.", "ok");
    } else {
      if (simulateOffline) {
        handleQueueOp({
          id: `q-${Date.now()}`,
          type: "check-out",
          label: `End Duty (${activeEmployee.name})`,
          queuedAt: now,
          payload: { timestamp: now },
        });
        return;
      }
      const res = await postCheckOut(now);
      if (!res.ok) return showToast(res.message, "err");
      await loadData();
      showToast("Duty ended.", "ok");
    }
  };

  const handleOrderReview = async (orderId: string, status: "Approved" | "Rejected") => {
    if (simulateOffline) {
      showToast("Disable offline mode to approve or reject orders.", "warn");
      return;
    }
    const res = await patchOrderStatus(orderId, status);
    if (!res.ok) return showToast(res.message, "err");
    await loadData();
    showToast(`${res.data.orderNumber} marked ${status}.`, "ok");
  };

  const handleAddTeamMember = async (e: React.FormEvent): Promise<boolean> => {
    e.preventDefault();
    setTeamError(null);
    if (newName.trim().length < 2) {
      setTeamError("Enter the team member's full name.");
      return false;
    }
    if (!newEmail.includes("@")) {
      setTeamError("Enter a valid email address.");
      return false;
    }
    if (newPassword && newPassword.length < 8) {
      setTeamError("Password must be at least 8 characters (or leave blank for OTP-only).");
      return false;
    }
    const trimmedCode = newEmployeeCode.trim();
    if (trimmedCode) {
      const duplicate = demoState?.users.find(
        (u) => (u.employeeCode ?? "").trim().toLowerCase() === trimmedCode.toLowerCase(),
      );
      if (duplicate) {
        setTeamError(`Employee ID "${trimmedCode}" is already assigned to ${duplicate.name}.`);
        return false;
      }
    }
    const res = await postTeamMember({
      name: newName.trim(),
      email: newEmail.trim(),
      role: newRole,
      territoryLabel: newTerritory.trim() || "Assigned Zone",
      ...(trimmedCode ? { employeeCode: trimmedCode } : {}),
      ...(newPhone.trim() ? { phone: newPhone.trim() } : {}),
      ...(newDistributor.trim() ? { assignedDistributor: newDistributor.trim() } : {}),
      ...(newPassword ? { password: newPassword } : {}),
    });
    if (!res.ok) {
      setTeamError(res.message);
      return false;
    }
    setNewName("");
    setNewEmployeeCode("");
    setNewEmail("");
    setNewPhone("");
    setNewDistributor("");
    setNewPassword("");
    setNewRole("employee");
    setNewTerritory("");
    await loadData();
    showToast(`Added ${res.data.name} (${res.data.role}).`, "ok");
    return true;
  };

  const handleToggleUserStatus = async (userId: string, current: "Active" | "Inactive") => {
    const next = current === "Active" ? "Inactive" : "Active";
    const res = await patchTeamMemberStatus(userId, next);
    if (!res.ok) return showToast(res.message, "err");
    await loadData();
    showToast(`${res.data.name} is now ${next}.`, "ok");
  };

  const handleChangeUserRole = async (userId: string, role: "employee" | "admin" | "manager") => {
    const res = await patchTeamMemberRole(userId, role);
    if (!res.ok) return showToast(res.message, "err");
    await loadData();
    showToast(`${res.data.name} role changed to ${role}.`, "ok");
  };

  const handleAddDistributor = async (payload: {
    name: string;
    code?: string;
    contactName?: string;
    coverage: string;
    phone: string;
    whatsappStatus: "Verified" | "Pending";
  }): Promise<{ ok: true } | { ok: false; message: string }> => {
    const res = await postDistributor(payload);
    if (!res.ok) return { ok: false, message: res.message };
    await loadData();
    showToast(`Added distributor ${res.data.name}.`, "ok");
    return { ok: true };
  };

  const handleToggleDistributorWhatsapp = async (
    distributorId: string,
    current: "Verified" | "Pending",
  ) => {
    const next = current === "Verified" ? "Pending" : "Verified";
    const res = await patchDistributorWhatsappStatus(distributorId, next);
    if (!res.ok) return showToast(res.message, "err");
    await loadData();
    showToast(`${res.data.name} WhatsApp marked ${next}.`, "ok");
  };

  const handleLogout = async () => {
    await logoutSession();
    setSession(null);
    setDemoState(null);
    setQueue([]);
  };

  if (!authReady) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background">
        <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />
      </div>
    );
  }

  if (!session) {
    return (
      <LoginScreen
        onAuthenticated={(newSession) => {
          setSession(newSession);
          void loadData();
        }}
      />
    );
  }

  const offlineBanner = (simulateOffline || queue.length > 0) && (
    <div className="border-b border-amber-200 bg-amber-50/90">
      <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-2 text-xs text-amber-900 sm:px-6">
        <div className="flex items-center gap-2">
          <WifiOff className="h-3.5 w-3.5 shrink-0 text-amber-700" />
          <span>
            {simulateOffline
              ? "Offline mode active. New actions queue locally until reconnected."
              : `${queue.length} record(s) queued offline and ready to sync.`}
          </span>
        </div>
        {queue.length > 0 && (
          <Button
            type="button"
            size="sm"
            variant="outline"
            disabled={simulateOffline || syncing}
            onClick={() => void handleSyncQueue()}
            className="h-7 border-amber-300 bg-white text-xs text-amber-900 hover:bg-amber-100"
          >
            <RefreshCw className={cn("h-3 w-3", syncing && "animate-spin")} />
            {syncing ? "Syncing..." : `Sync now (${queue.length})`}
          </Button>
        )}
      </div>
    </div>
  );

  const toastEl = toast && (
    <div className="fixed right-4 bottom-20 z-50 max-w-sm rounded-lg border bg-popover px-3.5 py-2.5 text-xs font-medium text-popover-foreground shadow-lg lg:bottom-6">
      <div className="flex items-center gap-2">
        <span
          className={cn(
            "h-2 w-2 shrink-0 rounded-full",
            toast.kind === "ok"
              ? "bg-emerald-500"
              : toast.kind === "warn"
                ? "bg-amber-500"
                : "bg-red-500",
          )}
        />
        <span>{toast.text}</span>
      </div>
    </div>
  );

  const headerActions = (
    <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
      {!isAdmin && (
        <ActiveGpsHeaderPill
          onOpen={() => {
            // Live tracking status is displayed on EmployeeApp Home.
          }}
        />
      )}
      <Button
        type="button"
        variant={simulateOffline ? "secondary" : "outline"}
        size="sm"
        aria-label={simulateOffline ? "Offline mode active" : "Online"}
        onClick={() => setSimulateOffline((prev) => !prev)}
        className={cn(
          "h-8 px-2 text-xs sm:px-3",
          simulateOffline && "border-amber-200 bg-amber-100 text-amber-900 hover:bg-amber-200",
        )}
      >
        {simulateOffline ? (
          <>
            <WifiOff className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Offline</span>
          </>
        ) : (
          <>
            <Wifi className="h-3.5 w-3.5 text-emerald-600" />
            <span className="hidden sm:inline">Online</span>
          </>
        )}
      </Button>

      <Button
        type="button"
        variant="ghost"
        size="sm"
        aria-label="Sign Out"
        onClick={() => void handleLogout()}
        className="h-8 px-2 text-xs text-muted-foreground hover:text-foreground sm:px-3"
      >
        <LogOut className="h-3.5 w-3.5" />
        <span className="hidden sm:inline">Sign Out</span>
      </Button>
    </div>
  );

  return (
    <GpsProvider onPointCaptured={handleLocationCaptured}>
      <div className="min-h-screen bg-background pb-[env(safe-area-inset-bottom)] text-foreground">
        {toastEl}

        {loading && !demoState ? (
          <div className="flex min-h-screen flex-col items-center justify-center gap-3 px-4 text-center">
            <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
            <p className="text-sm text-muted-foreground">Connecting to Brivet API...</p>
          </div>
        ) : error && !demoState ? (
          <div className="mx-auto max-w-xl space-y-4 px-4 py-12 pt-[max(3rem,env(safe-area-inset-top))]">
            <Card className="border-red-200">
              <CardHeader>
                <div className="mb-2">
                  <StatusBadge status="Offline" />
                </div>
                <CardTitle className="text-lg">Backend API is not reachable</CardTitle>
                <CardDescription>{error}</CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <p className="text-xs text-muted-foreground">
                  Expected URL:{" "}
                  <code className="rounded bg-muted px-1.5 py-0.5 font-mono text-foreground">
                    {publicEnv.apiBaseUrl}
                  </code>
                </p>
                <Button type="button" onClick={() => void loadData()}>
                  <RefreshCw /> Retry Connection
                </Button>
              </CardContent>
            </Card>
            <GpsTrackerCard />
          </div>
        ) : demoState && viewMode === "employee" && activeEmployee ? (
          /* ================= EMPLOYEE MOBILE / PWA VIEW (Figma Matched) ================= */
          <EmployeeApp
            demoState={demoState}
            activeEmployee={
              demoState.users.find((u) => u.id === activeEmployee.id) ?? {
                id: activeEmployee.id,
                name: activeEmployee.name,
                email: activeEmployee.email,
                role: activeEmployee.role,
                status: activeEmployee.status,
                territoryLabel: activeEmployee.territoryLabel,
              }
            }
            openShift={employeeOpenShift}
            simulateOffline={simulateOffline}
            offlineBanner={offlineBanner}
            queue={queue}
            onToggleOffline={() => setSimulateOffline((prev) => !prev)}
            onLogout={() => void handleLogout()}
            onStartDuty={() => handleDutyToggle()}
            onEndDuty={() => handleDutyToggle()}
            onQueueOffline={(ops) => {
              setQueue((prev) => [...prev, ...ops]);
              showToast(`Saved offline: ${ops.length} record(s) queued.`, "warn");
            }}
            onRefresh={async (message) => {
              await loadData();
              showToast(message, "ok");
            }}
            headerTrailingSlot={
              !isAdmin ? (
                <ActiveGpsHeaderPill
                  onOpen={() => {
                    // Tracking status shown directly inside EmployeeApp Home card.
                  }}
                />
              ) : undefined
            }
          />
        ) : demoState ? (
          /* ================= ADMIN VIEW (Figma Navy Sidebar Layout) ================= */
          <div className="flex min-h-screen w-full bg-[#F7F9FC]">
            {/* Desktop Sidebar */}
            <aside className="sticky top-0 hidden h-screen w-64 shrink-0 flex-col bg-[#142E43] text-white lg:flex">
              <div className="flex h-16 items-center gap-2.5 border-b border-white/10 px-4">
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-[10px] bg-[#F28C28] text-white shadow-sm">
                  <Command className="h-4 w-4" />
                </span>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-1.5">
                    <span className="font-[family-name:var(--font-manrope)] text-sm font-bold tracking-tight text-white">
                      BRIVET
                    </span>
                    <Badge className="h-4 rounded-full border-0 bg-white/15 px-1.5 text-[10px] font-medium capitalize text-white hover:bg-white/20">
                      {session.user.role}
                    </Badge>
                  </div>
                  <p className="truncate text-[11px] text-white/60">Field Operations</p>
                </div>
              </div>

              <div className="flex-1 overflow-y-auto px-3 py-4">
                <p className="mb-2 px-2.5 text-[10px] font-semibold tracking-wider text-white/45 uppercase">
                  Workspace
                </p>
                <nav className="space-y-1" aria-label="Admin sidebar">
                  {ADMIN_TABS.map(({ id, label, icon: Icon }) => {
                    const active = adminTab === id;
                    return (
                      <button
                        key={id}
                        type="button"
                        onClick={() => setAdminTab(id)}
                        className={cn(
                          "flex h-10 w-full items-center gap-2.5 rounded-[10px] px-3 text-sm font-medium transition-colors cursor-pointer",
                          active
                            ? "bg-white/12 text-white shadow-xs ring-1 ring-white/10"
                            : "text-white/70 hover:bg-white/6 hover:text-white",
                        )}
                      >
                        <Icon
                          className={cn("h-4 w-4", active ? "text-[#F28C28]" : "text-white/60")}
                          aria-hidden="true"
                        />
                        <span>{label}</span>
                        {active && (
                          <span className="ml-auto h-1.5 w-1.5 rounded-full bg-[#F28C28]" />
                        )}
                      </button>
                    );
                  })}
                </nav>
              </div>

              <div className="border-t border-white/10 p-3">
                <div className="flex items-center gap-2.5 rounded-[10px] bg-white/6 px-2.5 py-2">
                  <Avatar className="h-8 w-8">
                    <AvatarFallback className="bg-[#F28C28] text-xs font-semibold text-white">
                      {getInitials(session.user.name)}
                    </AvatarFallback>
                  </Avatar>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-xs font-medium text-white">{session.user.name}</p>
                    <p className="truncate text-[11px] text-white/60">{session.user.email}</p>
                  </div>
                </div>
              </div>
            </aside>

            {/* Mobile Drawer */}
            {drawerOpen && (
              <div className="fixed inset-0 z-40 flex lg:hidden">
                <div
                  className="fixed inset-0 bg-[#142E43]/50 backdrop-blur-[1px]"
                  onClick={() => setDrawerOpen(false)}
                />
                <aside className="relative z-50 flex w-64 flex-col bg-[#142E43] text-white shadow-xl">
                  <div className="flex h-14 items-center justify-between border-b border-white/10 px-4 pt-[env(safe-area-inset-top)]">
                    <div className="flex items-center gap-2 text-sm font-bold font-[family-name:var(--font-manrope)]">
                      <span className="flex h-7 w-7 items-center justify-center rounded-[10px] bg-[#F28C28] text-white">
                        <Command className="h-3.5 w-3.5" />
                      </span>
                      BRIVET Admin
                    </div>
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      aria-label="Close menu"
                      onClick={() => setDrawerOpen(false)}
                      className="text-white/80 hover:bg-white/10 hover:text-white"
                    >
                      <X />
                    </Button>
                  </div>
                  <nav className="flex-1 space-y-1 p-3">
                    {ADMIN_TABS.map(({ id, label, icon: Icon }) => {
                      const active = adminTab === id;
                      return (
                        <button
                          key={id}
                          type="button"
                          onClick={() => {
                            setAdminTab(id);
                            setDrawerOpen(false);
                          }}
                          className={cn(
                            "flex h-10 w-full items-center gap-2.5 rounded-[10px] px-3 text-sm font-medium transition-colors cursor-pointer",
                            active
                              ? "bg-white/12 text-white"
                              : "text-white/70 hover:bg-white/6 hover:text-white",
                          )}
                        >
                          <Icon
                            className={cn("h-4 w-4", active ? "text-[#F28C28]" : "text-white/60")}
                          />
                          <span>{label}</span>
                        </button>
                      );
                    })}
                  </nav>
                </aside>
              </div>
            )}

            {/* Main Content Column */}
            <div className="flex min-w-0 flex-1 flex-col">
              <header className="sticky top-0 z-30 border-b bg-background/95 pt-[env(safe-area-inset-top)] backdrop-blur supports-[backdrop-filter]:bg-background/80">
                <div className="flex min-h-14 items-center justify-between gap-2 px-3.5 py-2 sm:px-6">
                  <div className="flex min-w-0 items-center gap-2">
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      onClick={() => setDrawerOpen(true)}
                      aria-label="Open admin menu"
                      className="shrink-0 lg:hidden"
                    >
                      <Menu />
                    </Button>
                    <Separator orientation="vertical" className="hidden h-4 lg:block" />
                    <span className="truncate text-sm font-medium text-foreground">
                      {ADMIN_TITLES[adminTab].title}
                    </span>
                  </div>
                  {headerActions}
                </div>
                {offlineBanner}
              </header>

              <main className="w-full flex-1 space-y-6 p-4 sm:p-6 lg:p-8">
                {/* Page Header (Figma Anatomy) */}
                <div className="flex flex-wrap items-end justify-between gap-4">
                  <div className="space-y-1">
                    <p className="text-[11px] font-semibold tracking-wider text-[#53697D] uppercase">
                      {ADMIN_TITLES[adminTab].eyebrow}
                    </p>
                    <h1 className="font-[family-name:var(--font-manrope)] text-2xl font-bold tracking-tight text-[#142E43] sm:text-[28px]">
                      {ADMIN_TITLES[adminTab].title}
                    </h1>
                    <p className="text-sm text-[#53697D]">{ADMIN_TITLES[adminTab].description}</p>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="inline-flex h-9 items-center rounded-[10px] border border-[#DFE7EF] bg-white px-3 text-xs font-medium text-[#53697D] shadow-[0_1px_2px_rgba(20,46,67,0.03)]">
                      {new Date().toLocaleDateString("en-IN", {
                        weekday: "short",
                        day: "numeric",
                        month: "short",
                        year: "numeric",
                      })}
                    </span>
                    {adminTab === "dashboard" && (
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        className="h-9"
                        onClick={() => void loadData()}
                      >
                        <RefreshCw /> Refresh
                      </Button>
                    )}
                  </div>
                </div>

                {adminTab === "dashboard" && (
                  <AdminDashboardOverview
                    demoState={demoState}
                    onNavigate={setAdminTab}
                    onReviewOrder={handleOrderReview}
                  />
                )}

                {adminTab === "journey" && (
                  <AdminJourneyView
                    demoState={demoState}
                    onRefresh={loadData}
                    initialEmployeeId={journeyEmployeeId}
                  />
                )}

                {adminTab === "team" && (
                  <AdminTeamSection
                    demoState={demoState}
                    currentUserId={session.user.id}
                    newName={newName}
                    newEmployeeCode={newEmployeeCode}
                    newEmail={newEmail}
                    newPhone={newPhone}
                    newDistributor={newDistributor}
                    newPassword={newPassword}
                    newRole={newRole}
                    newTerritory={newTerritory}
                    teamError={teamError}
                    onNewNameChange={setNewName}
                    onNewEmployeeCodeChange={setNewEmployeeCode}
                    onNewEmailChange={setNewEmail}
                    onNewPhoneChange={setNewPhone}
                    onNewDistributorChange={setNewDistributor}
                    onNewPasswordChange={setNewPassword}
                    onNewRoleChange={setNewRole}
                    onNewTerritoryChange={setNewTerritory}
                    onAddTeamMember={handleAddTeamMember}
                    onChangeUserRole={handleChangeUserRole}
                    onToggleUserStatus={handleToggleUserStatus}
                    onViewLocation={(userId) => {
                      setJourneyEmployeeId(userId);
                      setAdminTab("journey");
                    }}
                  />
                )}

                {adminTab === "attendance" && <AdminAttendanceSection demoState={demoState} />}

                {adminTab === "visits" && <AdminVisitsSection demoState={demoState} />}

                {adminTab === "orders" && (
                  <AdminOrdersSection
                    demoState={demoState}
                    searchQuery={searchQuery}
                    onSearchQueryChange={setSearchQuery}
                    orderFilter={orderFilter}
                    onOrderFilterChange={setOrderFilter}
                    onReviewOrder={handleOrderReview}
                  />
                )}

                {adminTab === "reports" && (
                  <AdminReportsSection
                    demoState={demoState}
                    onDownload={(type) => {
                      void downloadReportCsv(type).then((res) => {
                        if (!res.ok) showToast(res.message, "err");
                      });
                    }}
                  />
                )}

                {adminTab === "distributors" && (
                  <AdminDistributorsSection
                    demoState={demoState}
                    onAddDistributor={handleAddDistributor}
                    onToggleWhatsappStatus={handleToggleDistributorWhatsapp}
                    onOpenOrders={() => setAdminTab("orders")}
                  />
                )}

                {adminTab === "settings" && <AdminSettingsSection demoState={demoState} />}
              </main>
            </div>
          </div>
        ) : null}
      </div>
    </GpsProvider>
  );
}
