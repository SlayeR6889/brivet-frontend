"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  BarChart3,
  Check,
  ClipboardList,
  Clock3,
  Download,
  Home,
  LayoutDashboard,
  LogOut,
  MapPinOff,
  Menu,
  Navigation,
  PackagePlus,
  Plus,
  RefreshCw,
  Route,
  Settings,
  ShieldCheck,
  ShoppingCart,
  Trash2,
  User,
  Users,
  Wifi,
  WifiOff,
  X,
} from "lucide-react";
import { AdminJourneyView } from "@/components/admin-journey-view";
import { BackendStatus } from "@/components/backend-status";
import { GpsProvider, useGpsTracker, type GpsSyncState } from "@/components/gps-provider";
import { GpsTrackerCard } from "@/components/gps-tracker-card";
import { LoginScreen } from "@/components/login-screen";
import { StatusBadge } from "@/components/status-badge";
import { getStoredSession, logoutSession, type AuthSession } from "@/lib/auth";
import {
  downloadReportCsv,
  fetchDemoBootstrap,
  patchOrderStatus,
  patchTeamMemberRole,
  patchTeamMemberStatus,
  postCheckIn,
  postCheckOut,
  postLocationPoint,
  postOrder,
  postSyncBatch,
  postTeamMember,
  postVisit,
  type DemoState,
  type QueuedOperation,
  type VisitOutcome,
} from "@/lib/demo-api";
import { publicEnv } from "@/lib/env";
import type { GpsSnapshot } from "@/lib/location";

type ViewMode = "employee" | "admin";
type EmployeeTab = "home" | "attendance" | "visits" | "orders" | "profile";
type AdminTab =
  "dashboard" | "journey" | "team" | "attendance" | "visits" | "orders" | "reports" | "settings";

const QUEUE_STORAGE_KEY = "brivet_starter_offline_queue_v1";

function formatTime(iso: string | null): string {
  if (!iso) return "—";
  try {
    return new Date(iso).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
  } catch {
    return iso;
  }
}

function formatDateTime(iso: string | null): string {
  if (!iso) return "—";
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

const EMPLOYEE_TABS: Array<{ id: EmployeeTab; label: string; icon: typeof Home }> = [
  { id: "home", label: "Home", icon: Home },
  { id: "attendance", label: "Attendance", icon: Clock3 },
  { id: "visits", label: "Visits", icon: ClipboardList },
  { id: "orders", label: "Orders", icon: ShoppingCart },
  { id: "profile", label: "Profile", icon: User },
];

const ADMIN_TABS: Array<{ id: AdminTab; label: string; icon: typeof LayoutDashboard }> = [
  { id: "dashboard", label: "Dashboard", icon: LayoutDashboard },
  { id: "journey", label: "Journey", icon: Route },
  { id: "team", label: "Team", icon: Users },
  { id: "attendance", label: "Attendance", icon: Clock3 },
  { id: "visits", label: "Visits", icon: ClipboardList },
  { id: "orders", label: "Orders", icon: ShoppingCart },
  { id: "reports", label: "Reports", icon: BarChart3 },
  { id: "settings", label: "Settings", icon: Settings },
];

function ActiveGpsHeaderPill({ onOpen }: { onOpen: () => void }) {
  const { watchId, bgWatcherId } = useGpsTracker();
  if (!watchId && !bgWatcherId) return null;

  return (
    <button
      type="button"
      onClick={onOpen}
      className="inline-flex min-h-[34px] items-center gap-1.5 rounded-lg bg-teal-500/20 px-2.5 text-xs font-semibold text-teal-200 ring-1 ring-teal-300/40 hover:bg-teal-500/30"
    >
      <span className="h-2 w-2 rounded-full bg-teal-300" />
      <Navigation className="h-3.5 w-3.5" aria-hidden="true" />
      <span>{bgWatcherId ? "BG GPS Live" : "GPS Live"}</span>
    </button>
  );
}

export function BrivetDemo() {
  const [authReady, setAuthReady] = useState(false);
  const [session, setSession] = useState<AuthSession | null>(null);
  const [viewMode, setViewMode] = useState<ViewMode>("employee");
  const [employeeTab, setEmployeeTab] = useState<EmployeeTab>("home");
  const [adminTab, setAdminTab] = useState<AdminTab>("dashboard");
  const [drawerOpen, setDrawerOpen] = useState(false);

  const [demoState, setDemoState] = useState<DemoState | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [simulateOffline, setSimulateOffline] = useState(false);
  const [queue, setQueue] = useState<QueuedOperation[]>([]);
  const [syncing, setSyncing] = useState(false);
  const [toast, setToast] = useState<{ kind: "ok" | "warn" | "err"; text: string } | null>(null);

  // Visit form state
  const [visitOutlet, setVisitOutlet] = useState("");
  const [visitContact, setVisitContact] = useState("");
  const [visitPhone, setVisitPhone] = useState("");
  const [visitOutcome, setVisitOutcome] = useState<VisitOutcome>("Order Discussed");
  const [visitNotes, setVisitNotes] = useState("");
  const [visitError, setVisitError] = useState<string | null>(null);

  // Order form state
  const [orderOutlet, setOrderOutlet] = useState("");
  const [orderNotes, setOrderNotes] = useState("");
  const [orderLines, setOrderLines] = useState<Array<{ productId: string; quantity: number }>>([
    { productId: "prd-1", quantity: 2 },
  ]);
  const [orderError, setOrderError] = useState<string | null>(null);

  // Admin Team form state
  const [newName, setNewName] = useState("");
  const [newEmail, setNewEmail] = useState("");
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
      setViewMode(stored.user.role === "admin" ? "admin" : "employee");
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
  const activeEmployee = useMemo(() => session?.user ?? null, [session]);

  const employeeOpenShift = useMemo(() => {
    if (!demoState || !activeEmployee) return null;
    return (
      demoState.attendance.find((a) => a.userId === activeEmployee.id && a.checkOutAt === null) ??
      null
    );
  }, [demoState, activeEmployee]);

  const employeeVisits = useMemo(
    () =>
      demoState && activeEmployee
        ? demoState.visits.filter((v) => v.userId === activeEmployee.id)
        : [],
    [demoState, activeEmployee],
  );

  const employeeOrders = useMemo(
    () =>
      demoState && activeEmployee
        ? demoState.orders.filter((o) => o.userId === activeEmployee.id)
        : [],
    [demoState, activeEmployee],
  );

  const orderDraftTotal = useMemo(() => {
    if (!demoState) return 0;
    return orderLines.reduce((sum, line) => {
      const p = demoState.products.find((item) => item.id === line.productId);
      return sum + (p ? p.unitPrice * Math.max(0, line.quantity) : 0);
    }, 0);
  }, [demoState, orderLines]);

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

  const handleCreateVisit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeEmployee) return;
    setVisitError(null);

    if (visitOutlet.trim().length < 2) {
      setVisitError("Please enter an outlet name (at least 2 characters).");
      return;
    }
    if (visitContact.trim().length < 2) {
      setVisitError("Please enter a contact person name.");
      return;
    }

    const payload = {
      outletName: visitOutlet.trim(),
      contactName: visitContact.trim(),
      phone: visitPhone.trim(),
      outcome: visitOutcome,
      notes: visitNotes.trim(),
    };

    if (simulateOffline) {
      handleQueueOp({
        id: `q-${Date.now()}`,
        type: "visit",
        label: `Visit: ${payload.outletName}`,
        queuedAt: new Date().toISOString(),
        payload: { ...payload, visitedAt: new Date().toISOString() },
      });
    } else {
      const res = await postVisit(payload);
      if (!res.ok) {
        setVisitError(res.message);
        return;
      }
      await loadData();
      showToast(`Visit logged for ${payload.outletName}.`, "ok");
    }

    setVisitOutlet("");
    setVisitContact("");
    setVisitPhone("");
    setVisitNotes("");
  };

  const handleCreateOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeEmployee) return;
    setOrderError(null);

    if (orderOutlet.trim().length < 2) {
      setOrderError("Please enter an outlet name for the order.");
      return;
    }

    const cleanLines = orderLines.filter((l) => l.productId && l.quantity > 0);
    if (cleanLines.length === 0) {
      setOrderError("Add at least one product line with quantity 1 or more.");
      return;
    }

    const payload = {
      outletName: orderOutlet.trim(),
      notes: orderNotes.trim(),
      lines: cleanLines,
    };

    if (simulateOffline) {
      handleQueueOp({
        id: `q-${Date.now()}`,
        type: "order",
        label: `Order: ${payload.outletName} (${formatInr(orderDraftTotal)})`,
        queuedAt: new Date().toISOString(),
        payload: { ...payload, createdAt: new Date().toISOString() },
      });
    } else {
      const res = await postOrder(payload);
      if (!res.ok) {
        setOrderError(res.message);
        return;
      }
      await loadData();
      showToast(`Order ${res.data.orderNumber} submitted.`, "ok");
    }

    setOrderOutlet("");
    setOrderNotes("");
    setOrderLines([{ productId: demoState?.products[0]?.id ?? "", quantity: 1 }]);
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

  const handleAddTeamMember = async (e: React.FormEvent) => {
    e.preventDefault();
    setTeamError(null);
    if (newName.trim().length < 2) {
      setTeamError("Enter the team member's full name.");
      return;
    }
    if (!newEmail.includes("@")) {
      setTeamError("Enter a valid email address.");
      return;
    }
    if (newPassword && newPassword.length < 8) {
      setTeamError("Password must be at least 8 characters (or leave blank for OTP-only).");
      return;
    }
    const res = await postTeamMember({
      name: newName.trim(),
      email: newEmail.trim(),
      role: newRole,
      territoryLabel: newTerritory.trim() || "Assigned Zone",
      ...(newPassword ? { password: newPassword } : {}),
    });
    if (!res.ok) {
      setTeamError(res.message);
      return;
    }
    setNewName("");
    setNewEmail("");
    setNewPassword("");
    setNewRole("employee");
    setNewTerritory("");
    await loadData();
    showToast(`Added ${res.data.name} (${res.data.role}).`, "ok");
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

  const handleLogout = async () => {
    await logoutSession();
    setSession(null);
    setDemoState(null);
    setQueue([]);
  };

  const filteredOrders = useMemo(() => {
    if (!demoState) return [];
    const q = searchQuery.trim().toLowerCase();
    return demoState.orders.filter((order) => {
      if (orderFilter !== "ALL" && order.status !== orderFilter) return false;
      if (!q) return true;
      return (
        order.orderNumber.toLowerCase().includes(q) ||
        order.outletName.toLowerCase().includes(q) ||
        order.userName.toLowerCase().includes(q)
      );
    });
  }, [demoState, orderFilter, searchQuery]);

  const kpis = useMemo(() => {
    if (!demoState)
      return { activeUsers: 0, onDuty: 0, visits: 0, orderValue: 0, pendingOrders: 0 };
    return {
      activeUsers: demoState.users.filter((u) => u.role === "employee" && u.status === "Active")
        .length,
      onDuty: demoState.attendance.filter((a) => a.checkOutAt === null).length,
      visits: demoState.visits.length,
      orderValue: demoState.orders.reduce((sum, o) => sum + o.totalAmount, 0),
      pendingOrders: demoState.orders.filter((o) => o.status === "Pending").length,
    };
  }, [demoState]);

  if (!authReady) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#0f1f38] text-white">
        <RefreshCw className="h-6 w-6 animate-spin text-[#2563eb]" />
      </div>
    );
  }

  if (!session) {
    return (
      <LoginScreen
        onAuthenticated={(newSession) => {
          setSession(newSession);
          setViewMode(newSession.user.role === "admin" ? "admin" : "employee");
          void loadData();
        }}
      />
    );
  }

  return (
    <GpsProvider onPointCaptured={handleLocationCaptured}>
      <div className="min-h-screen bg-[#f1f5f9] pb-[env(safe-area-inset-bottom)] text-[#1e293b]">
        {/* Sticky Navy Top Header */}
        <header className="sticky top-0 z-30 border-b border-white/10 bg-[#0f1f38] text-white shadow-sm">
          <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-2 px-4 pt-[max(0.75rem,env(safe-area-inset-top))] pb-3 sm:px-6">
            <div className="flex items-center gap-3">
              {isAdmin && viewMode === "admin" && (
                <button
                  type="button"
                  onClick={() => setDrawerOpen(true)}
                  aria-label="Open admin menu"
                  className="flex h-10 w-10 items-center justify-center rounded-lg bg-white/10 text-white hover:bg-white/20 lg:hidden"
                >
                  <Menu className="h-5 w-5" />
                </button>
              )}
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[#2563eb] text-base font-bold">
                B
              </span>
              <div>
                <div className="flex items-center gap-2">
                  <span className="text-base font-semibold leading-tight">Brivet</span>
                  <span className="rounded-full bg-blue-400/20 px-2 py-0.5 text-[11px] font-medium capitalize text-blue-200 ring-1 ring-blue-300/30">
                    {session.user.role}
                  </span>
                </div>
                <p className="text-xs text-slate-300">{session.user.email}</p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <ActiveGpsHeaderPill
                onOpen={() => {
                  setViewMode("employee");
                  setEmployeeTab("home");
                }}
              />
              <button
                type="button"
                onClick={() => setSimulateOffline((prev) => !prev)}
                className={`inline-flex min-h-[38px] items-center gap-1.5 rounded-lg px-3 text-xs font-medium transition ${
                  simulateOffline
                    ? "bg-amber-500 text-slate-950 hover:bg-amber-400"
                    : "bg-white/10 text-slate-100 hover:bg-white/20"
                }`}
              >
                {simulateOffline ? (
                  <>
                    <WifiOff className="h-3.5 w-3.5" /> Offline Mode
                  </>
                ) : (
                  <>
                    <Wifi className="h-3.5 w-3.5" /> Online
                  </>
                )}
              </button>

              {isAdmin && (
                <div className="inline-flex rounded-lg bg-white/10 p-0.5">
                  <button
                    type="button"
                    onClick={() => setViewMode("employee")}
                    className={`min-h-[34px] rounded-md px-3 text-xs font-semibold transition ${
                      viewMode === "employee"
                        ? "bg-[#2563eb] text-white"
                        : "text-slate-200 hover:text-white"
                    }`}
                  >
                    Employee
                  </button>
                  <button
                    type="button"
                    onClick={() => setViewMode("admin")}
                    className={`min-h-[34px] rounded-md px-3 text-xs font-semibold transition ${
                      viewMode === "admin"
                        ? "bg-[#2563eb] text-white"
                        : "text-slate-200 hover:text-white"
                    }`}
                  >
                    Admin
                  </button>
                </div>
              )}

              <button
                type="button"
                onClick={() => void handleLogout()}
                className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg bg-white/10 px-3 text-xs font-medium text-slate-100 hover:bg-red-500/30"
              >
                <LogOut className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">Sign Out</span>
              </button>
            </div>
          </div>
        </header>

        {/* Offline / Pending Sync Banner */}
        {(simulateOffline || queue.length > 0) && (
          <div className="border-b border-amber-200 bg-amber-50">
            <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-2 px-4 py-2.5 text-sm text-amber-900 sm:px-6">
              <div className="flex items-center gap-2">
                <WifiOff className="h-4 w-4 shrink-0 text-amber-700" />
                <span>
                  {simulateOffline
                    ? "Simulated offline mode active. New check-ins, visits, and orders queue locally."
                    : `${queue.length} record(s) queued offline and ready to sync to the backend.`}
                </span>
              </div>
              {queue.length > 0 && (
                <button
                  type="button"
                  disabled={simulateOffline || syncing}
                  onClick={handleSyncQueue}
                  className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg bg-amber-700 px-3 text-xs font-semibold text-white hover:bg-amber-800 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  <RefreshCw className={`h-3.5 w-3.5 ${syncing ? "animate-spin" : ""}`} />
                  {syncing ? "Syncing..." : `Sync now (${queue.length})`}
                </button>
              )}
            </div>
          </div>
        )}

        {/* Toast */}
        {toast && (
          <div className="fixed right-4 bottom-20 z-50 max-w-sm rounded-xl border px-4 py-3 text-sm font-medium shadow-lg lg:bottom-6 bg-white border-slate-200 text-[#0f1f38]">
            <div className="flex items-center gap-2">
              <span
                className={`h-2.5 w-2.5 rounded-full ${
                  toast.kind === "ok"
                    ? "bg-teal-500"
                    : toast.kind === "warn"
                      ? "bg-amber-500"
                      : "bg-red-500"
                }`}
              />
              <span>{toast.text}</span>
            </div>
          </div>
        )}

        {/* Loading / Error states */}
        {loading && !demoState ? (
          <div className="mx-auto max-w-3xl px-4 py-16 text-center">
            <RefreshCw className="mx-auto h-7 w-7 animate-spin text-[#2563eb]" />
            <p className="mt-3 text-sm text-slate-600">
              Connecting to Brivet API ({publicEnv.apiBaseUrl})...
            </p>
          </div>
        ) : error && !demoState ? (
          <div className="mx-auto max-w-xl space-y-4 px-4 py-8">
            <div className="rounded-xl border border-red-200 bg-white p-6 shadow-xs">
              <StatusBadge status="Offline" />
              <h2 className="mt-3 text-lg font-semibold text-[#0f1f38]">
                Backend API is not reachable
              </h2>
              <p className="mt-1 text-sm text-slate-600">{error}</p>
              <p className="mt-2 text-xs text-slate-500">
                Expected API URL:{" "}
                <code className="rounded bg-slate-100 px-1">{publicEnv.apiBaseUrl}</code>
              </p>
              <button
                type="button"
                onClick={() => void loadData()}
                className="mt-4 inline-flex min-h-[44px] items-center gap-2 rounded-lg bg-[#2563eb] px-4 text-sm font-semibold text-white hover:bg-[#1d4ed8]"
              >
                <RefreshCw className="h-4 w-4" /> Retry Connection
              </button>
            </div>
            <GpsTrackerCard />
          </div>
        ) : demoState && viewMode === "employee" ? (
          /* ================= EMPLOYEE VIEW ================= */
          <div className="mx-auto max-w-2xl px-4 pt-5 pb-[max(6rem,calc(4.5rem+env(safe-area-inset-bottom)))]">
            {/* Signed-in Employee Identity */}
            <div className="mb-4 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 bg-white px-4 py-3 shadow-xs">
              <div>
                <p className="text-xs font-medium text-slate-500">Signed in as</p>
                <p className="text-sm font-semibold text-[#0f1f38]">{activeEmployee?.name}</p>
              </div>
              <StatusBadge status="Active" />
            </div>

            {employeeTab === "home" && (
              <div className="space-y-4">
                {/* Duty Card */}
                <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <p className="text-xs font-medium text-slate-500">Today&apos;s Duty Status</p>
                      <h2 className="mt-1 text-xl font-bold text-[#0f1f38]">
                        {employeeOpenShift ? "You are On Duty" : "You are Off Duty"}
                      </h2>
                      <p className="mt-1 text-xs text-slate-500">
                        {employeeOpenShift
                          ? `Started at ${formatTime(employeeOpenShift.checkInAt)} · Manual timestamp`
                          : "Tap Start Duty to record a manual timestamp (no GPS)."}
                      </p>
                    </div>
                    <StatusBadge status={employeeOpenShift ? "On Duty" : "Draft"} />
                  </div>
                  <button
                    type="button"
                    onClick={() => void handleDutyToggle()}
                    className={`mt-4 inline-flex min-h-[46px] w-full items-center justify-center gap-2 rounded-lg text-sm font-semibold text-white transition ${
                      employeeOpenShift
                        ? "bg-[#dc2626] hover:bg-red-700"
                        : "bg-[#2563eb] hover:bg-[#1d4ed8]"
                    }`}
                  >
                    <Clock3 className="h-4 w-4" />
                    {employeeOpenShift ? "End Duty" : "Start Duty"}
                  </button>
                </div>

                {/* GPS Tracker (Capacitor + PWA preview) */}
                <GpsTrackerCard />

                {/* Starter Notice */}
                <div className="flex items-start gap-2.5 rounded-xl border border-slate-200 bg-white px-4 py-3 text-xs text-slate-600">
                  <MapPinOff className="mt-0.5 h-4 w-4 shrink-0 text-slate-500" />
                  <p>
                    <strong className="text-[#0f1f38]">Starter (Package 1) scope:</strong>{" "}
                    attendance and visits on the backend use manual timestamps. One-shot GPS above
                    is a device preview; background tracking with screen locked requires the Android
                    Foreground Service plugin in a built APK.
                  </p>
                </div>

                {/* KPI Grid */}
                <div className="grid grid-cols-3 gap-3">
                  <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
                    <p className="text-xs text-slate-500">My Visits</p>
                    <p className="mt-1 text-2xl font-bold text-[#0f1f38]">
                      {employeeVisits.length}
                    </p>
                  </div>
                  <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
                    <p className="text-xs text-slate-500">My Orders</p>
                    <p className="mt-1 text-2xl font-bold text-[#0f1f38]">
                      {employeeOrders.length}
                    </p>
                  </div>
                  <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
                    <p className="text-xs text-slate-500">Pending Sync</p>
                    <p className="mt-1 text-2xl font-bold text-amber-700">{queue.length}</p>
                  </div>
                </div>

                {/* Quick Actions */}
                <div className="grid grid-cols-2 gap-3">
                  <button
                    type="button"
                    onClick={() => setEmployeeTab("visits")}
                    className="flex min-h-[48px] items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-4 text-sm font-semibold text-[#0f1f38] hover:border-[#2563eb] hover:text-[#2563eb]"
                  >
                    <Plus className="h-4 w-4" /> Log Visit
                  </button>
                  <button
                    type="button"
                    onClick={() => setEmployeeTab("orders")}
                    className="flex min-h-[48px] items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-4 text-sm font-semibold text-[#0f1f38] hover:border-[#2563eb] hover:text-[#2563eb]"
                  >
                    <PackagePlus className="h-4 w-4" /> New Order
                  </button>
                </div>
              </div>
            )}

            {employeeTab === "attendance" && (
              <div className="space-y-4">
                <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
                  <div className="flex items-center justify-between">
                    <h2 className="text-lg font-bold text-[#0f1f38]">Attendance</h2>
                    <StatusBadge status={employeeOpenShift ? "On Duty" : "Draft"} />
                  </div>
                  <p className="mt-1 text-xs text-slate-500">
                    Records manual Start/End Duty timestamps. GPS verification is{" "}
                    <strong>Starter gated</strong>.
                  </p>
                  <button
                    type="button"
                    onClick={() => void handleDutyToggle()}
                    className={`mt-4 inline-flex min-h-[46px] w-full items-center justify-center gap-2 rounded-lg text-sm font-semibold text-white ${
                      employeeOpenShift ? "bg-[#dc2626]" : "bg-[#2563eb]"
                    }`}
                  >
                    {employeeOpenShift ? "End Duty Now" : "Start Duty Now"}
                  </button>
                </div>

                <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
                  <h3 className="text-sm font-semibold text-[#0f1f38]">Shift History</h3>
                  <div className="mt-3 space-y-2.5">
                    {demoState.attendance
                      .filter((a) => a.userId === activeEmployee?.id)
                      .map((row) => (
                        <div
                          key={row.id}
                          className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-100 bg-slate-50 px-3 py-2.5"
                        >
                          <div>
                            <p className="text-sm font-medium text-[#0f1f38]">{row.date}</p>
                            <p className="text-xs text-slate-500">
                              In: {formatTime(row.checkInAt)} · Out:{" "}
                              {row.checkOutAt ? formatTime(row.checkOutAt) : "Active"}
                            </p>
                          </div>
                          <div className="flex items-center gap-1.5">
                            <StatusBadge status={row.checkOutAt ? "Completed" : "On Duty"} />
                            <StatusBadge status={row.syncStatus} />
                          </div>
                        </div>
                      ))}
                  </div>
                </div>
              </div>
            )}

            {employeeTab === "visits" && (
              <div className="space-y-4">
                <form
                  onSubmit={(e) => void handleCreateVisit(e)}
                  className="space-y-3 rounded-xl border border-slate-200 bg-white p-5 shadow-xs"
                >
                  <div className="flex items-center justify-between">
                    <h2 className="text-lg font-bold text-[#0f1f38]">Log Manual Visit</h2>
                    <StatusBadge status="Starter gated" />
                  </div>
                  <p className="text-xs text-slate-500">
                    No GPS stamp or visit photo required in Package 1.
                  </p>

                  {visitError && (
                    <p className="rounded-lg bg-red-50 px-3 py-2 text-xs font-medium text-red-700 ring-1 ring-red-200">
                      {visitError}
                    </p>
                  )}

                  <div>
                    <label className="mb-1 block text-xs font-medium text-slate-700">
                      Outlet Name <span className="text-red-600">*</span>
                    </label>
                    <input
                      value={visitOutlet}
                      onChange={(e) => setVisitOutlet(e.target.value)}
                      placeholder="e.g., GreenLeaf Wellness Clinic"
                      className="min-h-[44px] w-full rounded-lg border border-slate-300 px-3 text-sm"
                    />
                  </div>

                  <div className="grid gap-3 sm:grid-cols-2">
                    <div>
                      <label className="mb-1 block text-xs font-medium text-slate-700">
                        Contact Person <span className="text-red-600">*</span>
                      </label>
                      <input
                        value={visitContact}
                        onChange={(e) => setVisitContact(e.target.value)}
                        placeholder="Full name"
                        className="min-h-[44px] w-full rounded-lg border border-slate-300 px-3 text-sm"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-medium text-slate-700">Phone</label>
                      <input
                        value={visitPhone}
                        onChange={(e) => setVisitPhone(e.target.value)}
                        placeholder="Optional"
                        className="min-h-[44px] w-full rounded-lg border border-slate-300 px-3 text-sm"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="mb-1 block text-xs font-medium text-slate-700">Outcome</label>
                    <select
                      value={visitOutcome}
                      onChange={(e) => setVisitOutcome(e.target.value as VisitOutcome)}
                      className="min-h-[44px] w-full rounded-lg border border-slate-300 bg-white px-3 text-sm"
                    >
                      <option value="Order Discussed">Order Discussed</option>
                      <option value="Follow-up Scheduled">Follow-up Scheduled</option>
                      <option value="Product Demo">Product Demo</option>
                      <option value="General Check-in">General Check-in</option>
                    </select>
                  </div>

                  <div>
                    <label className="mb-1 block text-xs font-medium text-slate-700">Notes</label>
                    <textarea
                      rows={2}
                      value={visitNotes}
                      onChange={(e) => setVisitNotes(e.target.value)}
                      placeholder="Summary of discussion..."
                      className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                    />
                  </div>

                  <button
                    type="submit"
                    className="inline-flex min-h-[46px] w-full items-center justify-center gap-2 rounded-lg bg-[#2563eb] text-sm font-semibold text-white hover:bg-[#1d4ed8]"
                  >
                    <Plus className="h-4 w-4" />
                    {simulateOffline ? "Queue Visit Offline" : "Save Visit"}
                  </button>
                </form>

                <div className="space-y-2.5">
                  {employeeVisits.map((visit) => (
                    <div
                      key={visit.id}
                      className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs"
                    >
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div>
                          <p className="text-sm font-semibold text-[#0f1f38]">{visit.outletName}</p>
                          <p className="text-xs text-slate-500">
                            {visit.contactName} · {formatDateTime(visit.visitedAt)}
                          </p>
                        </div>
                        <StatusBadge status={visit.syncStatus} />
                      </div>
                      <p className="mt-2 text-xs text-slate-600">
                        <span className="font-medium text-[#0f1f38]">{visit.outcome}:</span>{" "}
                        {visit.notes || "No notes added."}
                      </p>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {employeeTab === "orders" && (
              <div className="space-y-4">
                <form
                  onSubmit={(e) => void handleCreateOrder(e)}
                  className="space-y-3 rounded-xl border border-slate-200 bg-white p-5 shadow-xs"
                >
                  <h2 className="text-lg font-bold text-[#0f1f38]">Create Order</h2>

                  {orderError && (
                    <p className="rounded-lg bg-red-50 px-3 py-2 text-xs font-medium text-red-700 ring-1 ring-red-200">
                      {orderError}
                    </p>
                  )}

                  <div>
                    <label className="mb-1 block text-xs font-medium text-slate-700">
                      Outlet Name <span className="text-red-600">*</span>
                    </label>
                    <input
                      value={orderOutlet}
                      onChange={(e) => setOrderOutlet(e.target.value)}
                      placeholder="e.g., Sunrise Mart"
                      className="min-h-[44px] w-full rounded-lg border border-slate-300 px-3 text-sm"
                    />
                  </div>

                  <div className="space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-medium text-slate-700">Products *</span>
                      <button
                        type="button"
                        onClick={() =>
                          setOrderLines((prev) => [
                            ...prev,
                            { productId: demoState.products[0]?.id ?? "prd-1", quantity: 1 },
                          ])
                        }
                        className="text-xs font-semibold text-[#2563eb] hover:underline"
                      >
                        + Add line
                      </button>
                    </div>

                    {orderLines.map((line, index) => (
                      <div key={index} className="flex items-center gap-2">
                        <select
                          value={line.productId}
                          onChange={(e) =>
                            setOrderLines((prev) =>
                              prev.map((l, i) =>
                                i === index ? { ...l, productId: e.target.value } : l,
                              ),
                            )
                          }
                          className="min-h-[42px] flex-1 rounded-lg border border-slate-300 bg-white px-2 text-sm"
                        >
                          {demoState.products.map((p) => (
                            <option key={p.id} value={p.id}>
                              {p.name} ({formatInr(p.unitPrice)})
                            </option>
                          ))}
                        </select>
                        <input
                          type="number"
                          min={1}
                          max={999}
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
                          className="min-h-[42px] w-20 rounded-lg border border-slate-300 px-2 text-center text-sm"
                        />
                        {orderLines.length > 1 && (
                          <button
                            type="button"
                            aria-label="Remove product line"
                            onClick={() =>
                              setOrderLines((prev) => prev.filter((_, i) => i !== index))
                            }
                            className="flex h-10 w-10 items-center justify-center rounded-lg text-slate-500 hover:bg-red-50 hover:text-red-600"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        )}
                      </div>
                    ))}
                  </div>

                  <div className="flex items-center justify-between rounded-lg bg-slate-50 px-3 py-2.5 text-sm">
                    <span className="text-slate-600">Estimated Total</span>
                    <span className="text-base font-bold text-[#0f1f38]">
                      {formatInr(orderDraftTotal)}
                    </span>
                  </div>

                  <button
                    type="submit"
                    className="inline-flex min-h-[46px] w-full items-center justify-center gap-2 rounded-lg bg-[#2563eb] text-sm font-semibold text-white hover:bg-[#1d4ed8]"
                  >
                    <ShoppingCart className="h-4 w-4" />
                    {simulateOffline ? "Queue Order Offline" : "Submit Order"}
                  </button>
                </form>

                <div className="space-y-2.5">
                  {employeeOrders.map((order) => (
                    <div
                      key={order.id}
                      className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs"
                    >
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div>
                          <p className="text-sm font-semibold text-[#0f1f38]">
                            {order.orderNumber} · {order.outletName}
                          </p>
                          <p className="text-xs text-slate-500">
                            {order.lines.length} item(s) · {formatDateTime(order.createdAt)}
                          </p>
                        </div>
                        <StatusBadge status={order.status} />
                      </div>
                      <p className="mt-2 text-sm font-bold text-[#0f1f38]">
                        {formatInr(order.totalAmount)}
                      </p>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {employeeTab === "profile" && (
              <div className="space-y-4">
                <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
                  <h2 className="text-lg font-bold text-[#0f1f38]">{activeEmployee?.name}</h2>
                  <p className="text-sm text-slate-600">{activeEmployee?.email}</p>
                  <p className="mt-1 text-xs text-slate-500">{activeEmployee?.territoryLabel}</p>
                  <div className="mt-3">
                    <StatusBadge status={activeEmployee?.status ?? "Active"} />
                  </div>
                </div>

                <BackendStatus />
              </div>
            )}

            {/* 5-Tab Bottom Navigation */}
            <nav
              aria-label="Employee navigation"
              className="fixed right-0 bottom-0 left-0 z-30 border-t border-slate-200 bg-white pb-[env(safe-area-inset-bottom)]"
            >
              <div className="mx-auto grid max-w-2xl grid-cols-5">
                {EMPLOYEE_TABS.map(({ id, label, icon: Icon }) => {
                  const active = employeeTab === id;
                  return (
                    <button
                      key={id}
                      type="button"
                      onClick={() => setEmployeeTab(id)}
                      className={`flex min-h-[58px] flex-col items-center justify-center gap-0.5 text-[11px] font-medium transition ${
                        active ? "text-[#2563eb]" : "text-slate-500 hover:text-[#0f1f38]"
                      }`}
                    >
                      <Icon className="h-5 w-5" aria-hidden="true" />
                      <span>{label}</span>
                    </button>
                  );
                })}
              </div>
            </nav>
          </div>
        ) : demoState ? (
          /* ================= ADMIN VIEW ================= */
          <div className="mx-auto flex max-w-7xl">
            {/* Desktop Sidebar */}
            <aside className="hidden w-60 shrink-0 border-r border-slate-200 bg-[#0f1f38] text-slate-200 lg:block min-h-[calc(100vh-64px)]">
              <nav className="space-y-1 p-3" aria-label="Admin sidebar">
                {ADMIN_TABS.map(({ id, label, icon: Icon }) => {
                  const active = adminTab === id;
                  return (
                    <button
                      key={id}
                      type="button"
                      onClick={() => setAdminTab(id)}
                      className={`flex min-h-[42px] w-full items-center gap-3 rounded-lg px-3 text-sm font-medium transition ${
                        active
                          ? "bg-[#2563eb] text-white"
                          : "text-slate-200 hover:bg-white/10 hover:text-white"
                      }`}
                    >
                      <Icon className="h-4 w-4" aria-hidden="true" />
                      <span>{label}</span>
                    </button>
                  );
                })}
              </nav>
            </aside>

            {/* Mobile Drawer */}
            {drawerOpen && (
              <div className="fixed inset-0 z-40 flex lg:hidden">
                <div
                  className="fixed inset-0 bg-slate-900/50"
                  onClick={() => setDrawerOpen(false)}
                />
                <aside className="relative z-50 w-64 bg-[#0f1f38] p-4 text-white">
                  <div className="mb-4 flex items-center justify-between">
                    <span className="font-semibold">Admin Menu</span>
                    <button
                      type="button"
                      aria-label="Close menu"
                      onClick={() => setDrawerOpen(false)}
                      className="rounded p-1 hover:bg-white/10"
                    >
                      <X className="h-5 w-5" />
                    </button>
                  </div>
                  <nav className="space-y-1">
                    {ADMIN_TABS.map(({ id, label, icon: Icon }) => (
                      <button
                        key={id}
                        type="button"
                        onClick={() => {
                          setAdminTab(id);
                          setDrawerOpen(false);
                        }}
                        className={`flex min-h-[42px] w-full items-center gap-3 rounded-lg px-3 text-sm font-medium ${
                          adminTab === id ? "bg-[#2563eb] text-white" : "hover:bg-white/10"
                        }`}
                      >
                        <Icon className="h-4 w-4" />
                        <span>{label}</span>
                      </button>
                    ))}
                  </nav>
                </aside>
              </div>
            )}

            {/* Main Admin Content */}
            <main className="min-w-0 flex-1 space-y-6 p-4 sm:p-6">
              {adminTab === "dashboard" && (
                <div className="space-y-6">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <h1 className="text-2xl font-bold text-[#0f1f38]">Admin Dashboard</h1>
                      <p className="text-sm text-slate-600">
                        Live sample data from{" "}
                        <code className="rounded bg-slate-200 px-1 text-xs">brivet-backend</code>
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => void loadData()}
                      className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 text-xs font-semibold text-[#0f1f38] hover:bg-slate-50"
                    >
                      <RefreshCw className="h-3.5 w-3.5" /> Refresh
                    </button>
                  </div>

                  <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
                    <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
                      <p className="text-xs font-medium text-slate-500">Active Field Users</p>
                      <p className="mt-1 text-2xl font-bold text-[#0f1f38]">{kpis.activeUsers}</p>
                    </div>
                    <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
                      <p className="text-xs font-medium text-slate-500">On Duty Right Now</p>
                      <p className="mt-1 text-2xl font-bold text-teal-700">{kpis.onDuty}</p>
                    </div>
                    <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
                      <p className="text-xs font-medium text-slate-500">Manual Visits Logged</p>
                      <p className="mt-1 text-2xl font-bold text-[#0f1f38]">{kpis.visits}</p>
                    </div>
                    <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
                      <p className="text-xs font-medium text-slate-500">Total Order Value</p>
                      <p className="mt-1 text-2xl font-bold text-[#0f1f38]">
                        {formatInr(kpis.orderValue)}
                      </p>
                      <p className="mt-0.5 text-xs text-amber-700">
                        {kpis.pendingOrders} pending review
                      </p>
                    </div>
                  </div>

                  <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div className="flex items-center gap-2.5">
                        <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-blue-50 text-[#2563eb]">
                          <Route className="h-5 w-5" />
                        </span>
                        <div>
                          <h2 className="text-sm font-semibold text-[#0f1f38]">
                            End-to-End Employee Journey
                          </h2>
                          <p className="text-xs text-slate-500">
                            {demoState.locations.length} GPS point(s) synced across{" "}
                            {new Set(demoState.locations.map((l) => l.userId)).size} employee(s)
                          </p>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => setAdminTab("journey")}
                        className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg bg-[#2563eb] px-3 text-xs font-semibold text-white hover:bg-[#1d4ed8]"
                      >
                        <Route className="h-3.5 w-3.5" /> Open Full Journey
                      </button>
                    </div>
                  </div>

                  <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
                    <h2 className="text-sm font-semibold text-[#0f1f38]">Recent Audit Activity</h2>
                    <div className="mt-3 divide-y divide-slate-100">
                      {demoState.auditLogs.slice(0, 8).map((log) => (
                        <div
                          key={log.id}
                          className="flex flex-wrap items-center justify-between gap-2 py-2.5 text-sm"
                        >
                          <div>
                            <span className="font-medium text-[#0f1f38]">{log.actorName}</span>{" "}
                            <span className="text-slate-600">{log.action.toLowerCase()}</span>{" "}
                            <span className="font-medium text-slate-700">{log.target}</span>
                          </div>
                          <span className="text-xs text-slate-500">
                            {formatDateTime(log.createdAt)}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              )}

              {adminTab === "journey" && (
                <AdminJourneyView demoState={demoState} onRefresh={loadData} />
              )}

              {adminTab === "team" && (
                <div className="space-y-5">
                  <h1 className="text-2xl font-bold text-[#0f1f38]">Team Management</h1>
                  <form
                    onSubmit={(e) => void handleAddTeamMember(e)}
                    className="grid gap-3 rounded-xl border border-slate-200 bg-white p-5 shadow-xs sm:grid-cols-3"
                  >
                    <input
                      value={newName}
                      onChange={(e) => setNewName(e.target.value)}
                      placeholder="Full name *"
                      className="min-h-[42px] rounded-lg border border-slate-300 px-3 text-sm"
                    />
                    <input
                      type="email"
                      value={newEmail}
                      onChange={(e) => setNewEmail(e.target.value)}
                      placeholder="Email address *"
                      className="min-h-[42px] rounded-lg border border-slate-300 px-3 text-sm"
                    />
                    <select
                      aria-label="User role"
                      value={newRole}
                      onChange={(e) =>
                        setNewRole(e.target.value as "employee" | "admin" | "manager")
                      }
                      className="min-h-[42px] rounded-lg border border-slate-300 bg-white px-3 text-sm"
                    >
                      <option value="employee">Employee</option>
                      <option value="admin">Admin</option>
                      <option value="manager">Manager (reserved)</option>
                    </select>
                    <input
                      type="password"
                      value={newPassword}
                      onChange={(e) => setNewPassword(e.target.value)}
                      placeholder="Initial password (optional)"
                      className="min-h-[42px] rounded-lg border border-slate-300 px-3 text-sm"
                    />
                    <input
                      value={newTerritory}
                      onChange={(e) => setNewTerritory(e.target.value)}
                      placeholder="Zone label (optional)"
                      className="min-h-[42px] rounded-lg border border-slate-300 px-3 text-sm"
                    />
                    <button
                      type="submit"
                      className="inline-flex min-h-[42px] items-center justify-center gap-1.5 rounded-lg bg-[#2563eb] px-4 text-sm font-semibold text-white hover:bg-[#1d4ed8]"
                    >
                      <Plus className="h-4 w-4" /> Add Member
                    </button>
                    {teamError && (
                      <p className="text-xs font-medium text-red-700 sm:col-span-3">{teamError}</p>
                    )}
                  </form>

                  <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white shadow-xs">
                    <table className="w-full text-left text-sm">
                      <thead className="border-b border-slate-200 bg-slate-50 text-xs text-slate-600">
                        <tr>
                          <th className="px-4 py-3">Name</th>
                          <th className="px-4 py-3">Email</th>
                          <th className="px-4 py-3">Role</th>
                          <th className="px-4 py-3">Status</th>
                          <th className="px-4 py-3 text-right">Action</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {demoState.users.map((u) => (
                          <tr key={u.id}>
                            <td className="px-4 py-3 font-medium text-[#0f1f38]">{u.name}</td>
                            <td className="px-4 py-3 text-slate-600">{u.email}</td>
                            <td className="px-4 py-3">
                              {u.id === session.user.id ? (
                                <span className="capitalize text-slate-600">{u.role}</span>
                              ) : (
                                <select
                                  aria-label={`Change role for ${u.name}`}
                                  value={u.role}
                                  onChange={(e) =>
                                    void handleChangeUserRole(
                                      u.id,
                                      e.target.value as "employee" | "admin" | "manager",
                                    )
                                  }
                                  className="rounded-md border border-slate-300 bg-white px-2 py-1 text-xs capitalize"
                                >
                                  <option value="employee">employee</option>
                                  <option value="admin">admin</option>
                                  <option value="manager">manager</option>
                                </select>
                              )}
                            </td>
                            <td className="px-4 py-3">
                              <StatusBadge status={u.status} />
                            </td>
                            <td className="px-4 py-3 text-right">
                              {u.id !== session.user.id && (
                                <button
                                  type="button"
                                  onClick={() => void handleToggleUserStatus(u.id, u.status)}
                                  className="rounded-lg border border-slate-300 px-2.5 py-1 text-xs font-medium text-[#0f1f38] hover:bg-slate-50"
                                >
                                  {u.status === "Active" ? "Deactivate" : "Activate"}
                                </button>
                              )}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}

              {adminTab === "attendance" && (
                <div className="space-y-4">
                  <h1 className="text-2xl font-bold text-[#0f1f38]">Team Attendance</h1>
                  <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white shadow-xs">
                    <table className="w-full text-left text-sm">
                      <thead className="border-b border-slate-200 bg-slate-50 text-xs text-slate-600">
                        <tr>
                          <th className="px-4 py-3">Date</th>
                          <th className="px-4 py-3">Employee</th>
                          <th className="px-4 py-3">Check In</th>
                          <th className="px-4 py-3">Check Out</th>
                          <th className="px-4 py-3">Location</th>
                          <th className="px-4 py-3">Status</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {demoState.attendance.map((a) => (
                          <tr key={a.id}>
                            <td className="px-4 py-3">{a.date}</td>
                            <td className="px-4 py-3 font-medium text-[#0f1f38]">{a.userName}</td>
                            <td className="px-4 py-3">{formatTime(a.checkInAt)}</td>
                            <td className="px-4 py-3">
                              {a.checkOutAt ? formatTime(a.checkOutAt) : "—"}
                            </td>
                            <td className="px-4 py-3">
                              <StatusBadge status="Starter gated" />
                            </td>
                            <td className="px-4 py-3">
                              <StatusBadge status={a.checkOutAt ? "Completed" : "On Duty"} />
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}

              {adminTab === "visits" && (
                <div className="space-y-4">
                  <h1 className="text-2xl font-bold text-[#0f1f38]">Manual Visits</h1>
                  <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white shadow-xs">
                    <table className="w-full text-left text-sm">
                      <thead className="border-b border-slate-200 bg-slate-50 text-xs text-slate-600">
                        <tr>
                          <th className="px-4 py-3">When</th>
                          <th className="px-4 py-3">Employee</th>
                          <th className="px-4 py-3">Outlet</th>
                          <th className="px-4 py-3">Contact</th>
                          <th className="px-4 py-3">Outcome</th>
                          <th className="px-4 py-3">Sync</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {demoState.visits.map((v) => (
                          <tr key={v.id}>
                            <td className="px-4 py-3 text-slate-600">
                              {formatDateTime(v.visitedAt)}
                            </td>
                            <td className="px-4 py-3 font-medium text-[#0f1f38]">{v.userName}</td>
                            <td className="px-4 py-3 font-medium">{v.outletName}</td>
                            <td className="px-4 py-3 text-slate-600">{v.contactName}</td>
                            <td className="px-4 py-3 text-slate-600">{v.outcome}</td>
                            <td className="px-4 py-3">
                              <StatusBadge status={v.syncStatus} />
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}

              {adminTab === "orders" && (
                <div className="space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <h1 className="text-2xl font-bold text-[#0f1f38]">Orders</h1>
                    <div className="flex flex-wrap items-center gap-2">
                      <input
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        placeholder="Search outlet, employee, or ID..."
                        className="min-h-[40px] rounded-lg border border-slate-300 bg-white px-3 text-sm"
                      />
                      <select
                        value={orderFilter}
                        onChange={(e) =>
                          setOrderFilter(
                            e.target.value as "ALL" | "Pending" | "Approved" | "Rejected",
                          )
                        }
                        className="min-h-[40px] rounded-lg border border-slate-300 bg-white px-3 text-sm"
                      >
                        <option value="ALL">All Statuses</option>
                        <option value="Pending">Pending</option>
                        <option value="Approved">Approved</option>
                        <option value="Rejected">Rejected</option>
                      </select>
                    </div>
                  </div>

                  <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white shadow-xs">
                    <table className="w-full text-left text-sm">
                      <thead className="border-b border-slate-200 bg-slate-50 text-xs text-slate-600">
                        <tr>
                          <th className="px-4 py-3">Order</th>
                          <th className="px-4 py-3">Employee</th>
                          <th className="px-4 py-3">Outlet</th>
                          <th className="px-4 py-3">Total</th>
                          <th className="px-4 py-3">Status</th>
                          <th className="px-4 py-3 text-right">Review</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {filteredOrders.map((o) => (
                          <tr key={o.id}>
                            <td className="px-4 py-3 font-semibold text-[#0f1f38]">
                              {o.orderNumber}
                            </td>
                            <td className="px-4 py-3 text-slate-600">{o.userName}</td>
                            <td className="px-4 py-3">{o.outletName}</td>
                            <td className="px-4 py-3 font-semibold">{formatInr(o.totalAmount)}</td>
                            <td className="px-4 py-3">
                              <StatusBadge status={o.status} />
                            </td>
                            <td className="px-4 py-3 text-right">
                              <div className="inline-flex gap-1.5">
                                <button
                                  type="button"
                                  onClick={() => void handleOrderReview(o.id, "Approved")}
                                  className="inline-flex min-h-[32px] items-center gap-1 rounded-lg bg-teal-600 px-2.5 text-xs font-semibold text-white hover:bg-teal-700"
                                >
                                  <Check className="h-3.5 w-3.5" /> Approve
                                </button>
                                <button
                                  type="button"
                                  onClick={() => void handleOrderReview(o.id, "Rejected")}
                                  className="inline-flex min-h-[32px] items-center gap-1 rounded-lg border border-red-200 bg-red-50 px-2.5 text-xs font-semibold text-red-700 hover:bg-red-100"
                                >
                                  <X className="h-3.5 w-3.5" /> Reject
                                </button>
                              </div>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}

              {adminTab === "reports" && (
                <div className="space-y-4">
                  <h1 className="text-2xl font-bold text-[#0f1f38]">CSV Reports</h1>
                  <p className="text-sm text-slate-600">
                    Generated live by the backend with spreadsheet formula-injection protection.
                  </p>
                  <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                    {(["attendance", "visits", "orders", "locations"] as const).map((type) => (
                      <button
                        key={type}
                        type="button"
                        onClick={() => {
                          void downloadReportCsv(type).then((res) => {
                            if (!res.ok) showToast(res.message, "err");
                          });
                        }}
                        className="flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-5 text-left shadow-xs transition hover:border-[#2563eb]"
                      >
                        <div>
                          <h2 className="text-base font-semibold capitalize text-[#0f1f38]">
                            {type} Report
                          </h2>
                          <p className="mt-1 text-xs text-slate-500">Authenticated CSV export</p>
                        </div>
                        <span className="mt-4 inline-flex items-center gap-1.5 text-sm font-semibold text-[#2563eb]">
                          <Download className="h-4 w-4" /> Download .csv
                        </span>
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {adminTab === "settings" && (
                <div className="space-y-5">
                  <h1 className="text-2xl font-bold text-[#0f1f38]">Settings &amp; Security</h1>

                  <BackendStatus />

                  <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
                    <div className="flex items-center gap-2">
                      <ShieldCheck className="h-5 w-5 text-[#2563eb]" />
                      <h2 className="text-sm font-semibold text-[#0f1f38]">
                        Database &amp; Auth Status
                      </h2>
                    </div>
                    <p className="mt-2 text-sm text-slate-600">
                      Connected to <strong>MongoDB</strong> with <strong>JWT access tokens</strong>,
                      rotating refresh tokens, and server-side RBAC (<code>admin</code>,{" "}
                      <code>employee</code>, and <code>manager</code> ready). Only email &amp;
                      password / email OTP login methods are enabled.
                    </p>
                  </div>
                </div>
              )}
            </main>
          </div>
        ) : null}
      </div>
    </GpsProvider>
  );
}
